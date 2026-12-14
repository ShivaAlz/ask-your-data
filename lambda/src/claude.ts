import { AnthropicBedrock } from "@anthropic-ai/bedrock-sdk";

// Opus 4.6 through the EU inference profile: the newest Claude model open to this AWS account.
export const MODEL_ID = process.env.MODEL_ID ?? "eu.anthropic.claude-opus-4-6-v1";

export const client = new AnthropicBedrock({ awsRegion: process.env.AWS_REGION ?? "eu-central-1" });

export const CHART_TYPES = ["bar", "line", "scatter", "number", "table"] as const;

export class NoPlanError extends Error {}
