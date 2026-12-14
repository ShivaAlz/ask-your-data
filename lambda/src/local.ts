// Try a question from the terminal with your own AWS credentials:
//   npm run ask -- "Which countries have the most studies?"

import { answerQuestion } from "./ask.js";

// Plain write, so "%" in SQL (LIKE '%dsm%') is not read as a console.log format code.
const print = (text: string) => process.stdout.write(`${text}\n`);

const question = process.argv.slice(2).join(" ") || "Which countries have the most studies?";
const answer = await answerQuestion(question);

for (const [i, step] of answer.steps.entries()) {
  if (step.kind === "search") {
    print(`step ${i + 1}: search "${step.query}", ${step.hits} studies\n`);
    continue;
  }
  const outcome = step.ok ? `${step.rows} rows` : `error: ${step.error}`;
  print(`step ${i + 1}: ${outcome}\n${step.sql}\n`);
}

if (answer.status === "not_answerable") {
  print(`Not answerable: ${answer.explanation}`);
} else {
  print(`final:\n${answer.sql}\n`);
  print(`${JSON.stringify(answer.chart)}\n${answer.explanation}\n`);
  for (const source of answer.sources) print(`source: ${source.author} (${source.year_published}) ${source.title}`);
  console.table(answer.result.rows.slice(0, 15));
  print(`${answer.result.rows.length} rows, ${(answer.result.scannedBytes / 1024).toFixed(1)} KB scanned`);
}

const { ms, modelCalls, inputTokens, outputTokens } = answer.usage;
print(`${(ms / 1000).toFixed(1)} s, ${modelCalls} model calls, ${inputTokens} in / ${outputTokens} out tokens`);
