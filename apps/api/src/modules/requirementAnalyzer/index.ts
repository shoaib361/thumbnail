import type { PipelineInput, RequirementAnalysis } from "@thumbnail-ai/shared";
import { hasLLM } from "../../config/env.js";
import { generateJSON } from "../../llm/client.js";
import { detectNicheFromText } from "./nicheKeywords.js";

/**
 * Requirement Analyzer: the first stage of the pipeline. Understands what the
 * client actually needs before anything is generated. Extracts topic, main
 * object, emotion, audience, goal, thumbnail style, content type, competition
 * style, and clickability signals. Auto-detects the niche when not supplied.
 */
export async function analyzeRequirements(input: PipelineInput): Promise<RequirementAnalysis> {
  if (hasLLM()) {
    return analyzeWithLLM(input);
  }
  return analyzeWithHeuristics(input);
}

async function analyzeWithLLM(input: PipelineInput): Promise<RequirementAnalysis> {
  const system = `You are a senior YouTube thumbnail strategist. You analyze a video's
title/description and extract a structured creative brief. You always respond
with ONLY a single JSON object, no prose, matching exactly this shape:
{
  "mainObject": string,       // the single most important visual subject (a person, product, chart, etc.)
  "emotion": string,          // dominant emotion to evoke (e.g. urgency, curiosity, excitement, trust)
  "audience": string,         // who this video is for
  "goal": string,             // what the thumbnail must communicate in under 2 seconds
  "contentType": string,      // e.g. tutorial, review, story, reaction, listicle
  "competitionStyle": string, // how top creators in this niche typically design thumbnails
  "detectedNiche": string,    // exactly one of: Gaming, Tech, Finance, Business, Education, Vlog, Documentary, AI, Crypto, Motivation, Podcast, Health, Real Estate
  "clickabilitySignals": string[] // 3-6 concrete elements that would make this thumbnail clickable
}`;
  const user = `Title: ${input.title}
Description: ${input.description ?? "(none provided)"}
User-specified niche: ${input.niche ?? "(not specified, please detect it)"}
Requested style: ${input.style}`;

  const parsed = await generateJSON<Omit<RequirementAnalysis, "title" | "thumbnailStyle" | "usedLLM">>({
    system,
    user,
    maxTokens: 700,
    temperature: 0.4,
  });

  return {
    title: input.title,
    thumbnailStyle: input.style,
    usedLLM: true,
    mainObject: parsed.mainObject,
    emotion: parsed.emotion,
    audience: parsed.audience,
    goal: parsed.goal,
    contentType: parsed.contentType,
    competitionStyle: parsed.competitionStyle,
    detectedNiche: (input.niche as RequirementAnalysis["detectedNiche"]) ?? parsed.detectedNiche as RequirementAnalysis["detectedNiche"],
    clickabilitySignals: parsed.clickabilitySignals,
  };
}

/** Deterministic, rule-based analysis used when no LLM API key is configured. */
function analyzeWithHeuristics(input: PipelineInput): RequirementAnalysis {
  const combinedText = `${input.title} ${input.description ?? ""}`;
  const detectedNiche = input.niche ?? detectNicheFromText(combinedText);

  const emotionByNiche: Record<string, string> = {
    Gaming: "excitement",
    Tech: "curiosity",
    Finance: "urgency",
    Business: "trust",
    Education: "curiosity",
    Vlog: "curiosity",
    Documentary: "intrigue",
    AI: "curiosity",
    Crypto: "urgency",
    Motivation: "inspiration",
    Podcast: "trust",
    Health: "trust",
    "Real Estate": "aspiration",
  };

  const hasNumber = /\d/.test(input.title);
  const hasQuestion = input.title.includes("?");
  const hasSuperlative = /\b(best|worst|biggest|first|only|never|always|insane|crazy)\b/i.test(
    input.title,
  );

  const clickabilitySignals: string[] = [];
  if (hasNumber) clickabilitySignals.push("Number/stat called out in the title");
  if (hasQuestion) clickabilitySignals.push("Open question that creates curiosity gap");
  if (hasSuperlative) clickabilitySignals.push("Superlative/extreme claim");
  clickabilitySignals.push("Expressive human face with exaggerated emotion");
  clickabilitySignals.push("High contrast subject vs. background");
  if (clickabilitySignals.length < 3) clickabilitySignals.push("Bold short headline (3-5 words)");

  return {
    title: input.title,
    thumbnailStyle: input.style,
    usedLLM: false,
    mainObject: input.assets?.faceImagePath ? "Presenter's face" : guessMainObject(input.title),
    emotion: emotionByNiche[detectedNiche] ?? "curiosity",
    audience: `Viewers interested in ${detectedNiche}`,
    goal: "Communicate the video's core hook in under 2 seconds",
    contentType: hasQuestion ? "explainer" : hasNumber ? "listicle" : "story/reaction",
    competitionStyle: `Typical ${detectedNiche} thumbnails: bold text, saturated colors, expressive faces`,
    detectedNiche,
    clickabilitySignals,
  };
}

function guessMainObject(title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes("money") || lower.includes("$")) return "Cash / money visual";
  if (lower.includes("phone")) return "Smartphone";
  if (lower.includes("laptop") || lower.includes("computer")) return "Laptop";
  if (lower.includes("car")) return "Car";
  if (lower.includes("house") || lower.includes("home")) return "House";
  return "Central subject implied by the title";
}
