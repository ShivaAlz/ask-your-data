// The agent loop: Claude can run SQL, look at the result or the error, and try again before it answers.
// It stops after MAX_SQL_RUNS queries or when the time budget is used up, because API Gateway cuts off at 30 s.

import type { MessageParam, Tool, ToolResultBlockParam, ToolUseBlock } from "@anthropic-ai/sdk/resources/messages";
import { z } from "zod";
import { client, MODEL_ID, CHART_TYPES, NoPlanError } from "./claude.js";
import { SYSTEM_PROMPT } from "./prompt.js";
import { checkSql, UnsafeSqlError } from "./sqlGuard.js";
import { runQuery, QueryFailedError, type QueryResult } from "./athena.js";

const MAX_SQL_RUNS = 4;
const MAX_TURNS = MAX_SQL_RUNS + 2;
const TIME_BUDGET_MS = 22_000;
const ROWS_SHOWN_TO_MODEL = 20;

const ChartSchema = z.object({
  type: z.enum(CHART_TYPES),
  x: z.string().nullable(),
  y: z.string().nullable(),
  title: z.string(),
});

const AnswerInput = z.object({ sql: z.string(), chart: ChartSchema, explanation: z.string() });
const CannotAnswerInput = z.object({ explanation: z.string() });
const RunSqlInput = z.object({ sql: z.string() });

export type Chart = z.infer<typeof ChartSchema>;

export type Step =
  | { kind: "sql"; sql: string; ok: true; rows: number }
  | { kind: "sql"; sql: string; ok: false; error: string };

export type Usage = { modelCalls: number; inputTokens: number; outputTokens: number; ms: number };

export type AgentAnswer =
  | { status: "answered"; sql: string; chart: Chart; explanation: string; result: QueryResult; steps: Step[]; usage: Usage }
  | { status: "not_answerable"; explanation: string; steps: Step[]; usage: Usage };

const TOOLS: Tool[] = [
  {
    name: "run_sql",
    description:
      "Run one read-only SELECT on the view and see the columns and the first rows, or the error. Use it to check values or to test your query before answering.",
    input_schema: { type: "object", properties: { sql: { type: "string" } }, required: ["sql"] },
  },
  {
    name: "answer",
    description:
      "Give the final answer: the SQL whose result answers the question, the chart for it and a short explanation. Call this once, at the end.",
    input_schema: {
      type: "object",
      properties: {
        sql: { type: "string" },
        chart: {
          type: "object",
          properties: {
            type: { type: "string", enum: [...CHART_TYPES] },
            x: { type: ["string", "null"] },
            y: { type: ["string", "null"] },
            title: { type: "string" },
          },
          required: ["type", "x", "y", "title"],
        },
        explanation: { type: "string" },
      },
      required: ["sql", "chart", "explanation"],
    },
  },
  {
    name: "cannot_answer",
    description: "Use when the data cannot answer the question. Explain briefly what the data can answer instead.",
    input_schema: { type: "object", properties: { explanation: { type: "string" } }, required: ["explanation"] },
  },
];

const AGENT_NOTES = `

## How you work
You have three tools: run_sql, answer and cannot_answer.
- Use run_sql to test your query, or to look up values you are not sure about (for example SELECT DISTINCT country).
- If run_sql returns an error or an empty result, read it, fix the query and try again.
- You can run at most ${MAX_SQL_RUNS} queries, so do not explore more than you need. A simple question needs one test run.
- Always reply with a tool call, never with plain text. Finish with exactly one call to answer (with the final SQL) or cannot_answer.`;

const describeResult = (result: QueryResult): string => {
  const shown = result.rows.slice(0, ROWS_SHOWN_TO_MODEL);
  const more = result.rows.length > shown.length ? `\n(${result.rows.length - shown.length} more rows not shown)` : "";
  return `${result.rows.length} rows. Columns: ${result.columns.join(", ")}\n${JSON.stringify(shown)}${more}`;
};

const errorMessage = (error: unknown): string => {
  if (error instanceof UnsafeSqlError || error instanceof QueryFailedError) return error.message;
  throw error;
};

export const runAgent = async (question: string): Promise<AgentAnswer> => {
  const started = Date.now();
  const steps: Step[] = [];
  const results = new Map<string, QueryResult>();
  const usage: Usage = { modelCalls: 0, inputTokens: 0, outputTokens: 0, ms: 0 };
  const messages: MessageParam[] = [{ role: "user", content: question }];

  type Outcome =
    | { status: "answered"; sql: string; chart: Chart; explanation: string; result: QueryResult }
    | { status: "not_answerable"; explanation: string };
  const finish = (outcome: Outcome): AgentAnswer => ({ ...outcome, steps, usage: { ...usage, ms: Date.now() - started } });

  const execute = async (rawSql: string): Promise<QueryResult> => {
    const sql = checkSql(rawSql);
    const cached = results.get(sql);
    if (cached) return cached;
    const result = await runQuery(sql);
    results.set(sql, result);
    return result;
  };

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const outOfRuns = steps.length >= MAX_SQL_RUNS;
    const outOfTime = Date.now() - started > TIME_BUDGET_MS;

    const response = await client.messages.create({
      model: MODEL_ID,
      max_tokens: 8000,
      thinking: { type: "adaptive" },
      system: [{ type: "text", text: SYSTEM_PROMPT + AGENT_NOTES, cache_control: { type: "ephemeral" } }],
      tools: outOfRuns || outOfTime ? TOOLS.filter((t) => t.name !== "run_sql") : TOOLS,
      messages,
      output_config: { effort: "medium" },
    });
    usage.modelCalls += 1;
    usage.inputTokens += response.usage.input_tokens;
    usage.outputTokens += response.usage.output_tokens;

    if (response.stop_reason === "refusal") throw new NoPlanError("The model declined this question.");
    const calls = response.content.filter((block): block is ToolUseBlock => block.type === "tool_use");
    if (calls.length === 0) throw new NoPlanError("The model did not return a usable answer.");

    messages.push({ role: "assistant", content: response.content });
    const toolResults: ToolResultBlockParam[] = [];
    for (const call of calls) {
      if (call.name === "cannot_answer") {
        return finish({ status: "not_answerable", explanation: CannotAnswerInput.parse(call.input).explanation });
      }
      const final = call.name === "answer" ? AnswerInput.parse(call.input) : null;
      const input = final ?? RunSqlInput.parse(call.input);
      try {
        const result = await execute(input.sql);
        if (final) {
          return finish({ status: "answered", sql: checkSql(final.sql), chart: final.chart, explanation: final.explanation, result });
        }
        steps.push({ kind: "sql", sql: input.sql, ok: true, rows: result.rows.length });
        toolResults.push({ type: "tool_result", tool_use_id: call.id, content: describeResult(result) });
      } catch (error) {
        // A failed query goes back to Claude as an error, so it can fix the SQL on the next turn.
        const message = errorMessage(error);
        steps.push({ kind: "sql", sql: input.sql, ok: false, error: message });
        toolResults.push({ type: "tool_result", tool_use_id: call.id, content: message, is_error: true });
      }
    }
    messages.push({ role: "user", content: toolResults });
  }

  throw new NoPlanError("The model did not finish within the allowed number of steps.");
};
