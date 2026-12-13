// One question in, one answer out: Claude plans the SQL, the guard checks it, Athena runs it.

import { planQuery, type QueryPlan } from "./claude.js";
import { checkSql } from "./sqlGuard.js";
import { runQuery, type QueryResult } from "./athena.js";

export const MAX_QUESTION_LENGTH = 300;

export type Answer =
  | { status: "answered"; question: string; plan: QueryPlan; sql: string; result: QueryResult }
  | { status: "not_answerable"; question: string; explanation: string };

export const answerQuestion = async (question: string): Promise<Answer> => {
  const plan = await planQuery(question);
  if (!plan.answerable || !plan.sql.trim()) {
    return { status: "not_answerable", question, explanation: plan.explanation };
  }
  const sql = checkSql(plan.sql);
  const result = await runQuery(sql);
  return { status: "answered", question, plan, sql, result };
};
