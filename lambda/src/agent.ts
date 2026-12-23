// The agent loop: Claude can run SQL, search the study abstracts, look at what comes back (or the error),
// and try again before it answers. It stops after a few tool calls or when the time budget is used up,
// because API Gateway cuts off at 30 s.

import type { MessageParam, Tool, ToolResultBlockParam, ToolUseBlock } from "@anthropic-ai/sdk/resources/messages";
import { z } from "zod";
import { client, MODEL_ID, CHART_TYPES, NoPlanError } from "./claude.js";
import { SYSTEM_PROMPT } from "./prompt.js";
import { checkSql, UnsafeSqlError } from "./sqlGuard.js";
import { runQuery, QueryFailedError, type QueryResult } from "./athena.js";
import { searchStudies, type StudyHit } from "./studySearch.js";

const MAX_SQL_RUNS = 4;
const MAX_SEARCHES = 2;
const MAX_TURNS = MAX_SQL_RUNS + MAX_SEARCHES + 1;
const TIME_BUDGET_MS = 22_000;
const ROWS_SHOWN_TO_MODEL = 20;

const ChartSchema = z.object({
  type: z.enum(CHART_TYPES),
  x: z.string().nullable(),
  y: z.string().nullable(),
  title: z.string(),
});

const SourceSchema = z.object({ author: z.string(), year_published: z.number() });
const AnswerInput = z.object({
  sql: z.string(),
  chart: ChartSchema,
  explanation: z.string(),
  sources: z.array(SourceSchema).optional(),
});
const CannotAnswerInput = z.object({ explanation: z.string() });
const RunSqlInput = z.object({ sql: z.string() });
const SearchInput = z.object({ query: z.string() });

export type Chart = z.infer<typeof ChartSchema>;

export type Step =
  | { kind: "sql"; sql: string; ok: true; rows: number }
  | { kind: "sql"; sql: string; ok: false; error: string }
  | { kind: "search"; query: string; hits: number };

export type Source = { author: string; year_published: number; title: string; pmid: string | null };

export type Usage = { modelCalls: number; inputTokens: number; outputTokens: number; ms: number };

export type AgentAnswer =
  | {
      status: "answered";
      sql: string;
      chart: Chart;
      explanation: string;
      sources: Source[];
      result: QueryResult;
      steps: Step[];
      usage: Usage;
    }
  | { status: "not_answerable"; explanation: string; steps: Step[]; usage: Usage };

const TOOLS: Tool[] = [
  {
    name: "run_sql",
    description:
      "Run one read-only SELECT on the view and see the columns and the first rows, or the error. Use it to check values or to test your query before answering.",
    input_schema: { type: "object", properties: { sql: { type: "string" } }, required: ["sql"] },
  },
  {
    name: "search_studies",
    description:
      "Keyword search over the titles and abstracts of the studies. Returns the 5 best matches with author, year, country, title and the most relevant sentences. Use it for questions about methods, reasons or context that the table columns do not hold.",
    input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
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
        sources: {
          type: "array",
          description: "Studies from search_studies that the explanation relies on. Leave empty if you did not search.",
          items: {
            type: "object",
            properties: { author: { type: "string" }, year_published: { type: "integer" } },
            required: ["author", "year_published"],
          },
        },
      },
      required: ["sql", "chart", "explanation"],
    },
  },
  {
    name: "cannot_answer",
    description:
      "Use only when neither the table nor the study abstracts address any part of the question. Explain briefly what the data can answer instead.",
    input_schema: { type: "object", properties: { explanation: { type: "string" } }, required: ["explanation"] },
  },
];

const AGENT_NOTES = `

## How you work
You have four tools: run_sql, search_studies, answer and cannot_answer.
- Use run_sql to test your query, or to look up values you are not sure about (for example SELECT DISTINCT country).
- If run_sql returns an error or an empty result, read it, fix the query and try again.
- Use search_studies when the question asks why, how, or about methods and context that the columns do not hold. Search with a few specific keywords, not a whole sentence. The search matches exact words, so give the singular, the plural and the terms a paper would use ("vaccine vaccines MMR thimerosal"). Base what you say about reasons only on what the excerpts say, name the studies (author and year) in the explanation, and list them in sources.
- If the excerpts answer the question but no column holds the answer (for example, how studies recruited their participants), that still counts as answerable: answer from the excerpts and pair it with the closest supporting query from the table.
- Every answer still needs a SQL query and a chart: pick the query that best supports the explanation (for "why did prevalence rise", the trend over time).
- When the query lists the studies you name, match author and year_published together. Many authors have several studies here, so the author alone brings in the wrong ones.
- You can run at most ${MAX_SQL_RUNS} queries and ${MAX_SEARCHES} searches, so do not explore more than you need. A simple question needs one test run and no search.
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
  const seen = new Map<string, StudyHit>();
  const sqlRuns = () => steps.filter((step) => step.kind === "sql").length;
  const searches = () => steps.filter((step) => step.kind === "search").length;
  const usage: Usage = { modelCalls: 0, inputTokens: 0, outputTokens: 0, ms: 0 };
  const messages: MessageParam[] = [{ role: "user", content: question }];

  type Outcome =
    | { status: "answered"; sql: string; chart: Chart; explanation: string; sources: Source[]; result: QueryResult }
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
    const outOfTime = Date.now() - started > TIME_BUDGET_MS;
    const tools = TOOLS.filter((tool) => {
      if (tool.name === "run_sql") return !outOfTime && sqlRuns() < MAX_SQL_RUNS;
      if (tool.name === "search_studies") return !outOfTime && searches() < MAX_SEARCHES;
      return true;
    });

    const response = await client.messages.create({
      model: MODEL_ID,
      max_tokens: 8000,
      thinking: { type: "adaptive" },
      system: [{ type: "text", text: SYSTEM_PROMPT + AGENT_NOTES, cache_control: { type: "ephemeral" } }],
      tools,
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
      if (call.name === "search_studies") {
        const { query } = SearchInput.parse(call.input);
        const hits = searchStudies(query);
        for (const hit of hits) seen.set(`${hit.author}|${hit.year_published}`, hit);
        steps.push({ kind: "search", query, hits: hits.length });
        const forModel = hits.map(({ author, year_published, country, title, excerpt }) => ({ author, year_published, country, title, excerpt }));
        const content = hits.length ? JSON.stringify(forModel) : "No study matched these keywords. Try other words.";
        toolResults.push({ type: "tool_result", tool_use_id: call.id, content });
        continue;
      }
      const final = call.name === "answer" ? AnswerInput.parse(call.input) : null;
      const input = final ?? RunSqlInput.parse(call.input);
      try {
        const result = await execute(input.sql);
        if (final) {
          // Keep only sources the search actually returned, so a made-up citation never reaches the page.
          const sources = (final.sources ?? []).flatMap((source) => {
            const hit = seen.get(`${source.author}|${source.year_published}`);
            return hit ? [{ author: hit.author, year_published: hit.year_published, title: hit.title, pmid: hit.pmid }] : [];
          });
          return finish({
            status: "answered",
            sql: checkSql(final.sql),
            chart: final.chart,
            explanation: final.explanation,
            sources,
            result,
          });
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
