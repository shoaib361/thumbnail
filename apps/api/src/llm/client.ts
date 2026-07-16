import Anthropic from "@anthropic-ai/sdk";
import { env, hasLLM } from "../config/env.js";

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) {
    client = new Anthropic({ apiKey: env.anthropicApiKey });
  }
  return client;
}

export interface LLMTextOptions {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
}

/**
 * Thin wrapper around the Anthropic Messages API used by every text-reasoning
 * module (Requirement Analyzer, Prompt Optimizer, CTR explanations).
 *
 * Every module that calls this MUST check `hasLLM()` first and fall back to
 * its own deterministic implementation when no API key is configured, so the
 * whole pipeline still runs end-to-end with zero external configuration.
 */
export async function generateText(opts: LLMTextOptions): Promise<string> {
  if (!hasLLM()) {
    throw new Error(
      "generateText() called without ANTHROPIC_API_KEY configured. " +
        "Callers must check hasLLM() and use a deterministic fallback instead.",
    );
  }
  const anthropic = getClient();
  const response = await anthropic.messages.create({
    model: env.anthropicModel,
    max_tokens: opts.maxTokens ?? 1024,
    temperature: opts.temperature ?? 0.7,
    system: opts.system,
    messages: [{ role: "user", content: opts.user }],
  });
  const textBlock = response.content.find((block: { type: string }) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("LLM response contained no text block");
  }
  return textBlock.text;
}

/** Extracts the first JSON object/array from a string, tolerating ```json fences or prose around it. */
export function extractJSON<T>(raw: string): T {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw;
  const start = candidate.search(/[[{]/);
  if (start === -1) {
    throw new Error(`No JSON found in LLM output: ${raw.slice(0, 200)}`);
  }
  // Walk from the first brace/bracket and find the matching close by
  // tracking depth, so trailing prose after the JSON doesn't break parsing.
  const opening = candidate[start];
  const closing = opening === "{" ? "}" : "]";
  let depth = 0;
  let end = -1;
  for (let i = start; i < candidate.length; i++) {
    if (candidate[i] === opening) depth++;
    else if (candidate[i] === closing) {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  const jsonStr = end === -1 ? candidate.slice(start) : candidate.slice(start, end + 1);
  return JSON.parse(jsonStr) as T;
}

/** Calls the LLM and parses its response as JSON, throwing a descriptive error on malformed output. */
export async function generateJSON<T>(opts: LLMTextOptions): Promise<T> {
  const raw = await generateText(opts);
  try {
    return extractJSON<T>(raw);
  } catch (err) {
    throw new Error(
      `Failed to parse LLM JSON output: ${(err as Error).message}\nRaw output: ${raw.slice(0, 500)}`,
    );
  }
}
