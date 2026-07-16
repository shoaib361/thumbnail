import { randomUUID } from "node:crypto";
import type { ConceptBrief, PipelineInput, RequirementAnalysis } from "@thumbnail-ai/shared";
import { hasLLM } from "../../config/env.js";
import { generateJSON } from "../../llm/client.js";
import { generatePalette } from "../colorEngine/index.js";
import { chooseFont } from "../textEngine/index.js";
import { styleGuideFor } from "./styleGuides.js";

/**
 * Prompt Optimizer: rewrites the user's raw request into `count` diverse,
 * high-quality image-generation prompts. The raw user title/description is
 * NEVER passed directly to the image generator — it always goes through this
 * rewriting step first.
 */
export async function optimizePrompts(
  input: PipelineInput,
  analysis: RequirementAnalysis,
  count: number,
): Promise<ConceptBrief[]> {
  const styleGuide = styleGuideFor(input.style);
  const { palette, rationale } = generatePalette({
    niche: analysis.detectedNiche,
    style: input.style,
    emotion: analysis.emotion,
    brandColors: input.assets?.brandColors,
  });
  const font = chooseFont(input.style);

  if (hasLLM()) {
    return optimizeWithLLM(input, analysis, count, styleGuide, palette, rationale, font);
  }
  return optimizeWithHeuristics(input, analysis, count, styleGuide, palette, rationale, font);
}

async function optimizeWithLLM(
  input: PipelineInput,
  analysis: RequirementAnalysis,
  count: number,
  styleGuide: string,
  palette: string[],
  rationale: string,
  font: string,
): Promise<ConceptBrief[]> {
  const system = `You are an expert YouTube thumbnail prompt engineer writing prompts for an
AI image generator (Flux / Stable Diffusion XL). You never copy the user's
raw title verbatim into the visual prompt — you translate intent into a
concrete, richly detailed visual scene description optimized for a striking,
professional 1280x720 thumbnail. Respond with ONLY a JSON array of exactly
${count} objects, each shaped like:
{
  "headline": string,       // punchy 2-5 word headline text to overlay
  "subheadline": string|null, // optional short supporting text, or null
  "visualDescription": string, // the scene/subject/composition in plain English
  "styleNotes": string,     // lighting, color, composition notes specific to this concept
  "optimizedPrompt": string // final detailed prompt for the image model, 40-80 words
}
Make the ${count} concepts meaningfully different from each other (different
angles, framing, or emotional beat) while staying consistent with the style
guide and color palette given.`;

  const user = `Video title: ${analysis.title}
Detected niche: ${analysis.detectedNiche}
Requested style: ${input.style} (${styleGuide})
Main object/subject: ${analysis.mainObject}
Target emotion: ${analysis.emotion}
Audience: ${analysis.audience}
Goal: ${analysis.goal}
Clickability signals to incorporate: ${analysis.clickabilitySignals.join(", ")}
Color palette to reference (dominant, accent, background): ${palette.join(", ")} (${rationale})
Recommended font for headline: ${font}
Has user face image: ${Boolean(input.assets?.faceImagePath)}
Has logo: ${Boolean(input.assets?.logoImagePath)}`;

  const raw = await generateJSON<
    Array<{ headline: string; subheadline: string | null; visualDescription: string; styleNotes: string; optimizedPrompt: string }>
  >({ system, user, maxTokens: 1800, temperature: 0.9 });

  return raw.slice(0, count).map((c) => ({
    id: randomUUID(),
    headline: c.headline,
    subheadline: c.subheadline ?? undefined,
    recommendedFont: font as ConceptBrief["recommendedFont"],
    visualDescription: c.visualDescription,
    styleNotes: c.styleNotes,
    colorPalette: palette,
    optimizedPrompt: c.optimizedPrompt,
  }));
}

const HEADLINE_TEMPLATES = [
  (a: RequirementAnalysis) => shorten(a.title, 5),
  (a: RequirementAnalysis) => `THE TRUTH ABOUT ${keyword(a.title)}`.toUpperCase(),
  (a: RequirementAnalysis) => `${keyword(a.title)} EXPLAINED`.toUpperCase(),
  (a: RequirementAnalysis) => `I TRIED ${keyword(a.title)}`.toUpperCase(),
  (a: RequirementAnalysis) => `${keyword(a.title)}?!`.toUpperCase(),
  (a: RequirementAnalysis) => `THIS CHANGES EVERYTHING`.toUpperCase(),
  (a: RequirementAnalysis) => `${keyword(a.title)} IN 2026`.toUpperCase(),
  (a: RequirementAnalysis) => `WHY ${keyword(a.title)} WINS`.toUpperCase(),
];

const VISUAL_ANGLES = [
  "close-up dramatic shot of the main subject with intense expression",
  "wide establishing shot showing the subject within its environment",
  "split-composition contrasting before/after or two extremes",
  "subject centered with a bold graphical background element",
  "over-the-shoulder or point-of-view framing for immersion",
  "product/object hero shot with dramatic rim lighting",
  "reaction-style close-up on a face with exaggerated emotion",
  "top-down or unconventional angle for visual novelty",
];

function optimizeWithHeuristics(
  input: PipelineInput,
  analysis: RequirementAnalysis,
  count: number,
  styleGuide: string,
  palette: string[],
  _rationale: string,
  font: string,
): ConceptBrief[] {
  const concepts: ConceptBrief[] = [];
  for (let i = 0; i < count; i++) {
    const headline = HEADLINE_TEMPLATES[i % HEADLINE_TEMPLATES.length](analysis);
    const angle = VISUAL_ANGLES[i % VISUAL_ANGLES.length];
    const visualDescription = `${analysis.mainObject}, ${angle}, evoking ${analysis.emotion}`;
    const optimizedPrompt = [
      `Professional YouTube thumbnail, ${input.style} style (${styleGuide}).`,
      `Subject: ${analysis.mainObject}. Composition: ${angle}.`,
      `Emotion: ${analysis.emotion}. Niche: ${analysis.detectedNiche}.`,
      `Color palette: dominant ${palette[0]}, accent ${palette[1]}, background ${palette[2]}.`,
      `Ultra sharp, high contrast, clean focal subject, no watermarks, no text baked into image.`,
    ].join(" ");

    concepts.push({
      id: randomUUID(),
      headline,
      subheadline: i % 2 === 0 ? undefined : shorten(analysis.goal, 6),
      recommendedFont: font as ConceptBrief["recommendedFont"],
      visualDescription,
      styleNotes: `${styleGuide}; palette ${palette.join("/")}`,
      colorPalette: palette,
      optimizedPrompt,
    });
  }
  return concepts;
}

function keyword(title: string): string {
  const stop = new Set(["the", "a", "an", "of", "to", "in", "on", "for", "and", "is", "how", "i", "my"]);
  const words = title
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w && !stop.has(w.toLowerCase()));
  return words.slice(0, 2).join(" ") || title;
}

function shorten(text: string, maxWords: number): string {
  const words = text.split(/\s+/).filter(Boolean);
  return words.slice(0, maxWords).join(" ");
}
