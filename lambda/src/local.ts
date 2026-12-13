// Try a question from the terminal with your own AWS credentials:
//   npm run ask -- "Which countries have the most studies?"

import { answerQuestion } from "./ask.js";

const question = process.argv.slice(2).join(" ") || "Which countries have the most studies?";
const started = Date.now();
const answer = await answerQuestion(question);

if (answer.status === "not_answerable") {
  console.log("Not answerable:", answer.explanation);
} else {
  console.log(answer.sql, "\n");
  console.log(answer.plan.chart, "\n", answer.plan.explanation, "\n");
  console.table(answer.result.rows.slice(0, 15));
  console.log(`${answer.result.rows.length} rows, ${(answer.result.scannedBytes / 1024).toFixed(1)} KB scanned`);
}
console.log(`${((Date.now() - started) / 1000).toFixed(1)} s`);
