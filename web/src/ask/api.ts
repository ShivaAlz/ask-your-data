// Client for the Ask backend (Lambda behind API Gateway, see lambda/ and infra/deploy.sh).

const ASK_URL = import.meta.env.VITE_ASK_URL ?? "https://s4wk7y91il.execute-api.eu-central-1.amazonaws.com/ask";

export type ChartType = "bar" | "line" | "scatter" | "number" | "table";
export type Cell = string | number | null;
export type AnswerRow = Record<string, Cell>;

export type ChartSpec = { type: ChartType; x: string | null; y: string | null; title: string };

// What the agent did before answering: SQL test runs and searches over the study abstracts.
export type Step =
  | { kind: "sql"; sql: string; ok: true; rows: number }
  | { kind: "sql"; sql: string; ok: false; error: string }
  | { kind: "search"; query: string; hits: number };

export type Source = { author: string; year_published: number; title: string; pmid: string | null };

export type Answer =
  | {
      status: "answered";
      question: string;
      sql: string;
      chart: ChartSpec;
      explanation: string;
      columns: string[];
      rows: AnswerRow[];
      sources?: Source[];
      steps?: Step[];
      remaining: number;
    }
  | { status: "not_answerable"; question: string; explanation: string; steps?: Step[]; remaining: number };

export class AskError extends Error {}

export const ask = async (question: string, signal?: AbortSignal): Promise<Answer> => {
  let response: Response;
  try {
    response = await fetch(ASK_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question }),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new AskError("Could not reach the server. Please check your connection and try again.");
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof body === "object" && body !== null && "error" in body ? String(body.error) : null;
    if (response.status === 429) throw new AskError(message ?? "Too many questions right now. Please wait a moment.");
    throw new AskError(message ?? "Something went wrong. Please try again.");
  }
  return body as Answer;
};
