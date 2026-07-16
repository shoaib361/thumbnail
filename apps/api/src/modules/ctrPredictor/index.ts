import type { CTRPrediction, ConceptBrief, RequirementAnalysis, ScoreBreakdown } from "@thumbnail-ai/shared";
import { hasLLM } from "../../config/env.js";
import { generateJSON } from "../../llm/client.js";

const DIMENSION_LABELS: Record<keyof Omit<ScoreBreakdown, "overall" | "notes">, string> = {
  composition: "composition",
  colorHarmony: "color harmony",
  subjectVisibility: "subject visibility",
  facialExpression: "facial expression",
  textReadability: "text readability",
  balance: "visual balance",
  emptySpace: "use of empty space",
  emotionalImpact: "emotional impact",
  contrast: "contrast",
  objectPlacement: "object placement",
};

const IMPROVEMENT_TIPS: Record<keyof typeof DIMENSION_LABELS, string> = {
  composition: "Reframe the subject toward a rule-of-thirds intersection instead of dead center.",
  colorHarmony: "Simplify the palette to 2-3 colors with a clear complementary or analogous relationship.",
  subjectVisibility: "Increase separation between subject and background (rim light, blur, or a solid backdrop).",
  facialExpression: "Use a more exaggerated, clearly readable emotion on the subject's face.",
  textReadability: "Add a stronger outline/drop-shadow behind the headline or move it over a flatter background region.",
  balance: "Redistribute visual weight — avoid stacking all high-contrast elements on one side.",
  emptySpace: "Either fill excess dead space with a supporting element, or declutter an overcrowded frame.",
  emotionalImpact: "Push saturation and contrast further to make the key emotion read instantly at small size.",
  contrast: "Widen the tonal range between subject and background so it pops at thumbnail size.",
  objectPlacement: "Move the key object slightly off-center so it doesn't compete with the headline text.",
};

/**
 * Estimated CTR Predictor: combines the Quality Scorer's breakdown with a
 * few clickability heuristics into a single estimated click-through score,
 * plus a plain-English explanation of strengths, weaknesses, and concrete
 * improvement suggestions.
 *
 * IMPORTANT: this is always an ESTIMATE derived from visual heuristics, never
 * a guarantee of real-world performance — every prediction carries
 * `isEstimate: true` and callers must present it as such.
 */
export async function predictCTR(
  concept: ConceptBrief,
  scores: ScoreBreakdown,
  analysis: RequirementAnalysis,
): Promise<CTRPrediction> {
  const { strengths, weaknesses } = classifyDimensions(scores);
  const suggestions = weaknesses.slice(0, 4).map((d) => IMPROVEMENT_TIPS[d]);
  const baseScore = computeBaseScore(scores, analysis);

  if (hasLLM()) {
    try {
      return await predictWithLLM(concept, scores, analysis, baseScore, strengths, weaknesses, suggestions);
    } catch {
      // Fall through to the deterministic version if the LLM call fails for any reason.
    }
  }

  return {
    score: Math.round(baseScore),
    isEstimate: true,
    strengths: strengths.map((d) => `Strong ${DIMENSION_LABELS[d]} (${scores[d]}/100)`),
    weaknesses: weaknesses.map((d) => `Weak ${DIMENSION_LABELS[d]} (${scores[d]}/100)`),
    suggestions: suggestions.length > 0 ? suggestions : ["No major weaknesses detected — consider A/B testing minor variants."],
  };
}

function computeBaseScore(scores: ScoreBreakdown, analysis: RequirementAnalysis): number {
  let score = scores.overall;
  // Small heuristic nudge from clickability signal count identified upstream.
  score += Math.min(analysis.clickabilitySignals.length, 5) * 1.5;
  return Math.max(0, Math.min(100, score));
}

function classifyDimensions(scores: ScoreBreakdown) {
  const keys = Object.keys(DIMENSION_LABELS) as Array<keyof typeof DIMENSION_LABELS>;
  const strengths = keys.filter((k) => scores[k] >= 75).sort((a, b) => scores[b] - scores[a]);
  const weaknesses = keys.filter((k) => scores[k] < 55).sort((a, b) => scores[a] - scores[b]);
  return { strengths, weaknesses };
}

async function predictWithLLM(
  concept: ConceptBrief,
  scores: ScoreBreakdown,
  analysis: RequirementAnalysis,
  baseScore: number,
  strengths: Array<keyof typeof DIMENSION_LABELS>,
  weaknesses: Array<keyof typeof DIMENSION_LABELS>,
  fallbackSuggestions: string[],
): Promise<CTRPrediction> {
  const system = `You are a YouTube thumbnail performance analyst. Given quantitative visual
scores (0-100) for a thumbnail, produce a short honest assessment. Respond
with ONLY JSON: { "strengths": string[], "weaknesses": string[], "suggestions": string[] }.
Keep each array to at most 4 concise, concrete bullet points grounded in the
numeric scores provided — do not invent scores that weren't given.`;
  const user = `Headline: "${concept.headline}"
Niche: ${analysis.detectedNiche} | Target emotion: ${analysis.emotion}
Scores: ${JSON.stringify(scores)}
Statistically strong dimensions: ${strengths.join(", ") || "none"}
Statistically weak dimensions: ${weaknesses.join(", ") || "none"}`;

  const parsed = await generateJSON<{ strengths: string[]; weaknesses: string[]; suggestions: string[] }>({
    system,
    user,
    maxTokens: 500,
    temperature: 0.5,
  });

  return {
    score: Math.round(baseScore),
    isEstimate: true,
    strengths: parsed.strengths.length > 0 ? parsed.strengths : strengths.map((d) => `Strong ${DIMENSION_LABELS[d]}`),
    weaknesses: parsed.weaknesses.length > 0 ? parsed.weaknesses : weaknesses.map((d) => `Weak ${DIMENSION_LABELS[d]}`),
    suggestions: parsed.suggestions.length > 0 ? parsed.suggestions : fallbackSuggestions,
  };
}
