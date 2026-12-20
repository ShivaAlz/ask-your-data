// Runs the Ask agent's real keyword search (BM25) for each question and prints the ranked PubMed IDs as JSON,
// so rag/compare_search.py scores exactly what the live site does.
// Usage (from the repo root): node lambda/node_modules/tsx/dist/cli.mjs rag/keyword_search_dump.mts evals/retrieval_questions.json

import { readFileSync } from "node:fs";
import { searchStudies } from "../lambda/src/studySearch.ts";

const questions: string[] = JSON.parse(readFileSync(process.argv[2], "utf8")).map((q: { question: string }) => q.question);
const ranked = questions.map((q) => searchStudies(q, 30).map((hit) => hit.pmid));
console.log(JSON.stringify(ranked));
