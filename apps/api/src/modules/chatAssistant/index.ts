import type { ChatMessage, ChatResponse, Niche, PipelineInput, Style } from "@thumbnail-ai/shared";
import { NICHES, STYLES } from "@thumbnail-ai/shared";
import { generateJSON } from "../../llm/client.js";
import { hasLLM } from "../../config/env.js";

const SYSTEM_PROMPT = `You are a friendly, expert YouTube thumbnail designer's assistant. Your job is to
have a short natural conversation with the client to collect exactly what's needed to
generate great thumbnails: title (required), niche (one of: ${NICHES.join(", ")}),
style (one of: ${STYLES.join(", ")}), and an optional short description.

Ask ONE clear follow-up question at a time for whatever is still missing. Once you have
at least a title, set readyToGenerate to true (niche/style can be auto-detected/defaulted
if the user doesn't care). Always respond with strict JSON matching this shape:
{"message": string, "readyToGenerate": boolean, "collected": {"title"?: string, "niche"?: string, "style"?: string, "description"?: string}}`;

function deterministicReply(history: ChatMessage[]): ChatResponse {
  const collected: Partial<PipelineInput> = {};
  for (const msg of history) {
    if (msg.role !== "user") continue;
    if (!collected.title) collected.title = msg.content.trim();
  }

  const lastUser = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
  const nicheMatch = NICHES.find((n) => lastUser.toLowerCase().includes(n.toLowerCase()));
  const styleMatch = STYLES.find((s) => lastUser.toLowerCase().includes(s.toLowerCase()));
  if (nicheMatch) collected.niche = nicheMatch as Niche;
  if (styleMatch) collected.style = styleMatch as Style;

  if (!collected.title) {
    return { message: "What's the video title you'd like a thumbnail for?", readyToGenerate: false, collected };
  }
  if (!collected.niche) {
    return {
      message: `Got it — "${collected.title}". What niche is this for? (e.g. ${NICHES.slice(0, 5).join(", ")}...) Or say "auto" and I'll detect it.`,
      readyToGenerate: false,
      collected,
    };
  }
  if (!collected.style) {
    return {
      message: `Great, ${collected.niche}. Any preferred style? (e.g. ${STYLES.slice(0, 5).join(", ")}...) Or say "auto" for Modern.`,
      readyToGenerate: false,
      collected,
    };
  }
  return {
    message: `Perfect — I have everything I need: "${collected.title}" (${collected.niche}, ${collected.style}). Generating now!`,
    readyToGenerate: true,
    collected,
  };
}

export async function chatTurn(history: ChatMessage[]): Promise<ChatResponse> {
  if (!hasLLM()) return deterministicReply(history);

  const transcript = history.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join("\n");
  try {
    return await generateJSON<ChatResponse>({
      system: SYSTEM_PROMPT,
      user: `Conversation so far:\n${transcript}\n\nRespond with the next assistant turn as JSON.`,
      maxTokens: 400,
      temperature: 0.6,
    });
  } catch {
    return deterministicReply(history);
  }
}
