import type { Niche, Style } from "@thumbnail-ai/shared";

/**
 * Color Engine: applies professional color-psychology associations to derive
 * a complementary palette automatically, unless the user supplied brand colors.
 *
 * Each entry is [dominant, accent, background] as hex values, chosen for
 * strong contrast against a typical YouTube dark/light theme.
 */
const PSYCHOLOGY_BY_EMOTION: Record<string, string[]> = {
  urgency: ["#E11D2E", "#FFFFFF", "#161616"],
  money: ["#1FA855", "#F5C518", "#0E1B12"],
  trust: ["#1D6FE0", "#FFFFFF", "#0B1220"],
  attention: ["#F5C518", "#161616", "#1A1A1A"],
  luxury: ["#8B5CF6", "#D4AF37", "#0D0714"],
  excitement: ["#FF7A1A", "#161616", "#1A0E05"],
  calm: ["#2AA9A0", "#FFFFFF", "#0A1615"],
  fear: ["#7A1FE0", "#F5C518", "#0B0410"],
  curiosity: ["#00B4D8", "#161616", "#031014"],
};

/** Fallback keyword -> emotion mapping used when the analyzer doesn't hand us an exact key. */
const NICHE_DEFAULT_EMOTION: Record<Niche, keyof typeof PSYCHOLOGY_BY_EMOTION> = {
  Gaming: "excitement",
  Tech: "trust",
  Finance: "money",
  Business: "trust",
  Education: "curiosity",
  Vlog: "curiosity",
  Documentary: "calm",
  AI: "curiosity",
  Crypto: "money",
  Motivation: "urgency",
  Podcast: "calm",
  Health: "trust",
  "Real Estate": "luxury",
};

const STYLE_ADJUSTMENT: Partial<Record<Style, string[]>> = {
  Dark: ["#F5C518", "#E11D2E", "#0A0A0A"],
  Neon: ["#39FF14", "#FF00E5", "#050014"],
  Luxury: ["#D4AF37", "#8B5CF6", "#0D0714"],
  Minimal: ["#161616", "#1D6FE0", "#FFFFFF"],
  Flat: ["#FF7A1A", "#1D6FE0", "#FFFFFF"],
};

export interface ColorPaletteResult {
  palette: string[]; // [dominant, accent, background]
  rationale: string;
}

export function generatePalette(params: {
  niche: Niche;
  style: Style;
  emotion?: string;
  brandColors?: string[];
}): ColorPaletteResult {
  if (params.brandColors && params.brandColors.length > 0) {
    const palette = params.brandColors.slice(0, 3);
    while (palette.length < 3) palette.push(palette[palette.length - 1]);
    return {
      palette,
      rationale: "Using user-supplied brand colors instead of auto-generated psychology palette.",
    };
  }

  if (STYLE_ADJUSTMENT[params.style]) {
    return {
      palette: STYLE_ADJUSTMENT[params.style]!,
      rationale: `Style "${params.style}" has a fixed palette convention that overrides niche/emotion defaults.`,
    };
  }

  const emotionKey =
    (params.emotion?.toLowerCase() as keyof typeof PSYCHOLOGY_BY_EMOTION) &&
    PSYCHOLOGY_BY_EMOTION[params.emotion?.toLowerCase() ?? ""]
      ? (params.emotion!.toLowerCase() as keyof typeof PSYCHOLOGY_BY_EMOTION)
      : NICHE_DEFAULT_EMOTION[params.niche];

  const palette = PSYCHOLOGY_BY_EMOTION[emotionKey] ?? PSYCHOLOGY_BY_EMOTION.trust;
  return {
    palette,
    rationale: `Derived from color psychology for emotion "${emotionKey}" (niche: ${params.niche}).`,
  };
}
