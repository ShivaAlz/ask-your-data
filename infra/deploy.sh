#!/usr/bin/env bash
# Builds and deploys the Ask backend: DynamoDB counter, Athena workgroup, Lambda role, Lambda, HTTP API.
# Safe to run again: existing resources are kept and the Lambda code and settings are updated.
#
# Usage (from the repo root, Git Bash):  bash infra/deploy.sh
# Needs the AWS CLI with the dev user and infra/iam-dev-user-deploy-policy.json attached.

set -euo pipefail

REGION=eu-central-1
ACCOUNT=401229503584
BUCKET=ask-your-data-shiva-2026
TABLE=ask-your-data-daily-limit
WORKGROUP=ask-your-data
ROLE=ask-your-data-lambda
FUNCTION=ask-your-data-ask
API_NAME=ask-your-data-api
ALLOWED_ORIGINS='["https://shivaalz.github.io","http://localhost:5180"]'
DAILY_LIMIT=50
SCAN_LIMIT_BYTES=$((100 * 1024 * 1024))   # 100 MB per query; the whole table is under 100 KB

cd "$(dirname "$0")/.."
export MSYS_NO_PATHCONV=1   # Git Bash: keep /aws/lambda/... as is
aws() { command aws --region "$REGION" "$@"; }

echo "== DynamoDB table for the daily limit"
if ! aws dynamodb describe-table --table-name "$TABLE" >/dev/null 2>&1; then
  aws dynamodb create-table --table-name "$TABLE" \
    --attribute-definitions AttributeName=day,AttributeType=S \
    --key-schema AttributeName=day,KeyType=HASH \
    --billing-mode PAY_PER_REQUEST >/dev/null
  aws dynamodb wait table-exists --table-name "$TABLE"
  aws dynamodb update-time-to-live --table-name "$TABLE" \
    --time-to-live-specification Enabled=true,AttributeName=expiresAt >/dev/null
fi

echo "== Athena workgroup with a per-query scan limit"
WG_CONFIG="ResultConfiguration={OutputLocation=s3://$BUCKET/athena-results/ask/},EnforceWorkGroupConfiguration=true,BytesScannedCutoffPerQuery=$SCAN_LIMIT_BYTES,PublishCloudWatchMetricsEnabled=false"
if ! aws athena get-work-group --work-group "$WORKGROUP" >/dev/null 2>&1; then
  aws athena create-work-group --name "$WORKGROUP" --configuration "$WG_CONFIG" \
    --description "Ask page queries, read-only, scan limit per query" >/dev/null
fi

echo "== Lambda role"
if ! aws iam get-role --role-name "$ROLE" >/dev/null 2>&1; then
  aws iam create-role --role-name "$ROLE" \
    --assume-role-policy-document file://infra/lambda-trust-policy.json >/dev/null
  echo "   waiting for the new role to spread..."
  sleep 10
fi
aws iam put-role-policy --role-name "$ROLE" --policy-name ask-your-data-lambda \
  --policy-document file://infra/lambda-role-policy.json

echo "== Build the Lambda bundle"
(cd lambda && npm run --silent build)
(cd lambda/dist && rm -f function.zip && powershell.exe -NoProfile -Command "Compress-Archive -Path index.mjs -DestinationPath function.zip -Force")

ENV="Variables={ATHENA_WORKGROUP=$WORKGROUP,ATHENA_OUTPUT=s3://$BUCKET/athena-results/ask/,LIMIT_TABLE=$TABLE,DAILY_LIMIT=$DAILY_LIMIT}"

echo "== Lambda function"
if ! aws lambda get-function --function-name "$FUNCTION" >/dev/null 2>&1; then
  aws lambda create-function --function-name "$FUNCTION" \
    --runtime nodejs22.x --architectures arm64 \
    --handler index.handler --zip-file fileb://lambda/dist/function.zip \
    --role "arn:aws:iam::$ACCOUNT:role/$ROLE" \
    --timeout 29 --memory-size 512 --environment "$ENV" >/dev/null
  aws lambda wait function-active-v2 --function-name "$FUNCTION"
else
  aws lambda update-function-code --function-name "$FUNCTION" --zip-file fileb://lambda/dist/function.zip >/dev/null
  aws lambda wait function-updated-v2 --function-name "$FUNCTION"
  aws lambda update-function-configuration --function-name "$FUNCTION" \
    --timeout 29 --memory-size 512 --environment "$ENV" >/dev/null
  aws lambda wait function-updated-v2 --function-name "$FUNCTION"
fi
aws logs create-log-group --log-group-name "/aws/lambda/$FUNCTION" >/dev/null 2>&1 || true
aws logs put-retention-policy --log-group-name "/aws/lambda/$FUNCTION" --retention-in-days 14

echo "== HTTP API"
API_ID=$(aws apigatewayv2 get-apis --query "Items[?Name=='$API_NAME'].ApiId | [0]" --output text)
CORS="AllowOrigins=$ALLOWED_ORIGINS,AllowMethods=[POST,OPTIONS],AllowHeaders=[content-type],MaxAge=3600"
if [ "$API_ID" = "None" ]; then
  API_ID=$(aws apigatewayv2 create-api --name "$API_NAME" --protocol-type HTTP \
    --target "arn:aws:lambda:$REGION:$ACCOUNT:function:$FUNCTION" \
    --route-key "POST /ask" --cors-configuration "$CORS" --query ApiId --output text)
  aws lambda add-permission --function-name "$FUNCTION" --statement-id apigateway-invoke \
    --action lambda:InvokeFunction --principal apigateway.amazonaws.com \
    --source-arn "arn:aws:execute-api:$REGION:$ACCOUNT:$API_ID/*/*/ask" >/dev/null
else
  aws apigatewayv2 update-api --api-id "$API_ID" --cors-configuration "$CORS" >/dev/null
fi
# A low rate limit on top of the daily counter: about one question per second, bursts of 5.
aws apigatewayv2 update-stage --api-id "$API_ID" --stage-name '$default' \
  --default-route-settings ThrottlingBurstLimit=5,ThrottlingRateLimit=1 >/dev/null

echo
echo "Done. API: https://$API_ID.execute-api.$REGION.amazonaws.com/ask"
