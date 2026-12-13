// A shared counter per UTC day in DynamoDB. Each question takes one slot; when the day is full, the API says so.

import { DynamoDBClient, UpdateItemCommand, ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";

const TABLE = process.env.LIMIT_TABLE ?? "";
const DAILY_LIMIT = Number(process.env.DAILY_LIMIT ?? "50");

const dynamo = new DynamoDBClient({ region: process.env.AWS_REGION ?? "eu-central-1" });

export type Slot = { allowed: boolean; used: number; limit: number };

export const takeSlot = async (): Promise<Slot> => {
  if (!TABLE) return { allowed: true, used: 0, limit: DAILY_LIMIT }; // local runs

  const day = new Date().toISOString().slice(0, 10);
  const expiresAt = Math.floor(Date.now() / 1000) + 3 * 24 * 3600;
  try {
    const { Attributes } = await dynamo.send(
      new UpdateItemCommand({
        TableName: TABLE,
        Key: { day: { S: day } },
        UpdateExpression: "ADD questions :one SET expiresAt = :exp",
        ConditionExpression: "attribute_not_exists(questions) OR questions < :limit",
        ExpressionAttributeValues: {
          ":one": { N: "1" },
          ":limit": { N: String(DAILY_LIMIT) },
          ":exp": { N: String(expiresAt) },
        },
        ReturnValues: "UPDATED_NEW",
      }),
    );
    return { allowed: true, used: Number(Attributes?.questions?.N ?? 1), limit: DAILY_LIMIT };
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) return { allowed: false, used: DAILY_LIMIT, limit: DAILY_LIMIT };
    throw error;
  }
};
