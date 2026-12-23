// Runs the eval set in evals/questions.json through the agent and scores the answers.
//   npm run eval                          all questions
//   npm run eval -- why-increase causes   only these ids
// Each run calls Bedrock and Athena with your own AWS credentials (29 questions, about 1.40 USD).
// Writes evals/results/<timestamp>.json and prints a summary.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { answerQuestion, type Answer } from "./ask.js";
import type { ResultRow } from "./athena.js";

type Expect = { number?: number; tolerance?: number; top?: string; minSources?: number; citesAny?: string[]; refuse?: boolean };
type EvalQuestion = { id: string; kind: "data" | "search" | "refuse"; question: string; expect: Expect };
type EvalResult = {
  id: string;
  kind: EvalQuestion["kind"];
  passed: boolean;
  failure: string | null;
  steps: number;
  modelCalls: number;
  inputTokens: number;
  outputTokens: number;
  ms: number;
  cost: number;
};

// Claude Opus 4.6 on Bedrock, USD per million tokens. Check the Bedrock pricing page if the model changes.
const PRICE_IN = 5;
const PRICE_OUT = 25;

const EVALS_DIR = new URL("../../evals/", import.meta.url);

const hasNumber = (rows: ResultRow[], target: number, tolerance: number) =>
  rows.some((row) => Object.values(row).some((cell) => typeof cell === "number" && Math.abs(cell - target) <= tolerance));

const firstRowHas = (rows: ResultRow[], text: string) =>
  Object.values(rows[0] ?? {}).some((cell) => String(cell).toLowerCase().includes(text.toLowerCase()));

// Returns why the answer failed, or null when it passed.
const check = (answer: Answer, expect: Expect): string | null => {
  if (expect.refuse) return answer.status === "not_answerable" ? null : "answered a question it should refuse";
  if (answer.status !== "answered") return "refused a question it should answer";
  const rows = answer.result.rows;
  if (expect.number !== undefined && !hasNumber(rows, expect.number, expect.tolerance ?? 0)) {
    return `expected ${expect.number} in the result`;
  }
  if (expect.top && !firstRowHas(rows, expect.top)) return `expected "${expect.top}" in the first row`;
  if (expect.minSources && answer.sources.length < expect.minSources) return "cited no study";
  if (expect.citesAny && !answer.sources.some((s) => expect.citesAny?.some((name) => s.author.includes(name)))) {
    return `expected a source by ${expect.citesAny.join(" or ")}`;
  }
  return null;
};

const runOne = async (q: EvalQuestion): Promise<EvalResult> => {
  try {
    const answer = await answerQuestion(q.question);
    const failure = check(answer, q.expect);
    const { ms, modelCalls, inputTokens, outputTokens } = answer.usage;
    const cost = (inputTokens * PRICE_IN + outputTokens * PRICE_OUT) / 1e6;
    return { id: q.id, kind: q.kind, passed: failure === null, failure, steps: answer.steps.length, modelCalls, inputTokens, outputTokens, ms, cost };
  } catch (error) {
    const failure = `error: ${error instanceof Error ? error.message : String(error)}`;
    return { id: q.id, kind: q.kind, passed: false, failure, steps: 0, modelCalls: 0, inputTokens: 0, outputTokens: 0, ms: 0, cost: 0 };
  }
};

const all: EvalQuestion[] = JSON.parse(readFileSync(new URL("questions.json", EVALS_DIR), "utf8"));
const only = process.argv.slice(2);
const questions = only.length ? all.filter((q) => only.includes(q.id)) : all;

const results: EvalResult[] = [];
for (const q of questions) {
  const r = await runOne(q);
  results.push(r);
  const line = `${r.passed ? "pass" : "FAIL"}  ${r.id.padEnd(16)} ${(r.ms / 1000).toFixed(1).padStart(5)} s  $${r.cost.toFixed(3)}  ${r.failure ?? ""}`;
  process.stdout.write(`${line}\n`);
}

const total = (pick: (r: EvalResult) => number) => results.reduce((sum, r) => sum + pick(r), 0);
const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;
const byKind = Object.fromEntries(
  (["data", "search", "refuse"] as const).map((kind) => {
    const group = results.filter((r) => r.kind === kind);
    return [kind, `${group.filter((r) => r.passed).length}/${group.length}`];
  }),
);
const times = results.filter((r) => r.ms > 0).map((r) => r.ms).sort((a, b) => a - b);
const summary = {
  passed: `${results.filter((r) => r.passed).length}/${results.length}`,
  byKind,
  medianSeconds: times.length ? round(times[Math.floor(times.length / 2)] / 1000, 1) : null,
  slowestSeconds: times.length ? round(times[times.length - 1] / 1000, 1) : null,
  avgModelCalls: round(total((r) => r.modelCalls) / results.length, 1),
  avgCostUsd: round(total((r) => r.cost) / results.length, 3),
  totalCostUsd: round(total((r) => r.cost), 2),
};

process.stdout.write(`\n${JSON.stringify(summary, null, 2)}\n`);
const outDir = new URL("results/", EVALS_DIR);
mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
writeFileSync(new URL(`${stamp}.json`, outDir), JSON.stringify({ summary, results }, null, 2));
