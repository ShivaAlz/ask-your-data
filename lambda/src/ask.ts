// One question in, one answer out. The agent in agent.ts may run a few queries before it answers.

import { runAgent, type AgentAnswer } from "./agent.js";

export const MAX_QUESTION_LENGTH = 300;

export type Answer = AgentAnswer & { question: string };

export const answerQuestion = async (question: string): Promise<Answer> => ({ question, ...(await runAgent(question)) });

// The JSON the Ask page receives, shared by the Lambda handler and the local dev server.
export const toResponseBody = (answer: Answer, remaining: number) =>
  answer.status === "not_answerable"
    ? { status: answer.status, question: answer.question, explanation: answer.explanation, steps: answer.steps, remaining }
    : {
        status: answer.status,
        question: answer.question,
        sql: answer.sql,
        chart: answer.chart,
        explanation: answer.explanation,
        columns: answer.result.columns,
        rows: answer.result.rows,
        sources: answer.sources,
        steps: answer.steps,
        remaining,
      };
