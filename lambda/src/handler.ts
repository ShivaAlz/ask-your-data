// Lambda entry point behind an API Gateway HTTP API: POST /ask with {"question": "..."}.
// CORS is set on the API itself, so the handler only deals with the body.

import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { answerQuestion, MAX_QUESTION_LENGTH } from "./ask.js";
import { takeSlot } from "./dailyLimit.js";
import { UnsafeSqlError } from "./sqlGuard.js";
import { QueryFailedError } from "./athena.js";
import { NoPlanError } from "./claude.js";

const reply = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

const readQuestion = (event: APIGatewayProxyEventV2): string | null => {
  if (!event.body) return null;
  const text = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || !("question" in parsed)) return null;
    const question = parsed.question;
    return typeof question === "string" ? question.trim() : null;
  } catch {
    return null;
  }
};

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const question = readQuestion(event);
  if (!question) return reply(400, { error: "Send a JSON body like {\"question\": \"...\"}." });
  if (question.length > MAX_QUESTION_LENGTH) {
    return reply(400, { error: `Please keep the question under ${MAX_QUESTION_LENGTH} characters.` });
  }

  const slot = await takeSlot();
  if (!slot.allowed) {
    return reply(429, { error: "The demo has used up today's questions. Please try again tomorrow (UTC)." });
  }
  const remaining = slot.limit - slot.used;

  try {
    const answer = await answerQuestion(question);
    if (answer.status === "not_answerable") {
      return reply(200, { status: answer.status, question, explanation: answer.explanation, remaining });
    }
    return reply(200, {
      status: answer.status,
      question,
      sql: answer.sql,
      chart: answer.plan.chart,
      explanation: answer.plan.explanation,
      columns: answer.result.columns,
      rows: answer.result.rows,
      remaining,
    });
  } catch (error) {
    if (error instanceof UnsafeSqlError || error instanceof QueryFailedError || error instanceof NoPlanError) {
      return reply(422, { error: error.message, remaining });
    }
    console.error(error);
    return reply(500, { error: "Something went wrong. Please try again.", remaining });
  }
};
