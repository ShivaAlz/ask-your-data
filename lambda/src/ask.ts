// One question in, one answer out. The agent in agent.ts may run a few queries before it answers.

import { runAgent, type AgentAnswer } from "./agent.js";

export const MAX_QUESTION_LENGTH = 300;

export type Answer = AgentAnswer & { question: string };

export const answerQuestion = async (question: string): Promise<Answer> => ({ question, ...(await runAgent(question)) });
