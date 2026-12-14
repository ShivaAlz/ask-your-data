// Local stand-in for API Gateway + Lambda, so the Ask page can be tried before deploying:
//   npm run serve            (in lambda/)
//   VITE_ASK_URL=http://localhost:8787/ask npm run dev   (in web/)
// Uses your own AWS credentials and skips the daily limit.

import { createServer } from "node:http";
import { answerQuestion, MAX_QUESTION_LENGTH, toResponseBody } from "./ask.js";

const PORT = 8787;

createServer(async (request, response) => {
  response.setHeader("access-control-allow-origin", "*");
  response.setHeader("access-control-allow-headers", "content-type");
  if (request.method === "OPTIONS") return void response.writeHead(204).end();

  const send = (status: number, body: unknown) =>
    response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));

  let text = "";
  for await (const chunk of request) text += chunk;
  const question = (JSON.parse(text || "{}") as { question?: unknown }).question;
  if (typeof question !== "string" || !question.trim() || question.length > MAX_QUESTION_LENGTH) {
    return send(400, { error: "Send a JSON body like {\"question\": \"...\"}." });
  }
  try {
    const answer = await answerQuestion(question.trim());
    console.log(`${question} -> ${answer.status}, ${answer.steps.length} steps, ${answer.usage.ms} ms`);
    send(200, toResponseBody(answer, 50));
  } catch (error) {
    console.error(error);
    send(422, { error: error instanceof Error ? error.message : "Something went wrong." });
  }
}).listen(PORT, () => console.log(`Ask dev server on http://localhost:${PORT}/ask`));
