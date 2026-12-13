import { AnthropicBedrock } from "@anthropic-ai/bedrock-sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { SYSTEM_PROMPT } from "./prompt.js";

// Opus 4.6 through the EU inference profile: the newest Claude model open to this AWS account.
const MODEL_ID = process.env.MODEL_ID ?? "eu.anthropic.claude-opus-4-6-v1";

const client = new AnthropicBedrock({ awsRegion: process.env.AWS_REGION ?? "eu-central-1" });

export const CHART_TYPES = ["bar", "line", "scatter", "number", "table"] as const;

const PlanSchema = z.object({
  answerable: z.boolean(),
  sql: z.string(),
  chart: z.object({
    type: z.enum(CHART_TYPES),
    x: z.string().nullable(),
    y: z.string().nullable(),
    title: z.string(),
  }),
  explanation: z.string(),
});

export type QueryPlan = z.infer<typeof PlanSchema>;

export class NoPlanError extends Error {}

export const planQuery = async (question: string): Promise<QueryPlan> => {
  const response = await client.messages.parse({
    model: MODEL_ID,
    max_tokens: 8000,
    thinking: { type: "adaptive" },
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: question }],
    // Medium effort: these are short SQL tasks, so it keeps answers quick and cheap.
    output_config: { effort: "medium", format: zodOutputFormat(PlanSchema) },
  });

  if (response.stop_reason === "refusal") throw new NoPlanError("The model declined this question.");
  if (!response.parsed_output) throw new NoPlanError("The model did not return a usable answer.");
  return response.parsed_output;
};
