import type { FontName, Style } from "@thumbnail-ai/shared";

/**
 * Smart Text Engine (headline generation lives in the Prompt Optimizer via the
 * LLM/heuristics; this module owns font selection and text placement rules,
 * which are deterministic regardless of whether an LLM is configured).
 */

const FONT_BY_STYLE: Partial<Record<Style, FontName>> = {
  MrBeast: "Anton",
  Clickbait: "Impact",
  Gaming: "Anton",
  Tech: "Montserrat",
  Luxury: "League Spartan",
  Minimal: "Montserrat",
  Corporate: "Montserrat",
  Educational: "League Spartan",
  Podcast: "Montserrat",
  Documentary: "Bebas Neue",
  Cinematic: "Bebas Neue",
  Neon: "Anton",
  Dark: "Bebas Neue",
  Flat: "League Spartan",
  "3D": "Anton",
  Realistic: "Bebas Neue",
  Modern: "Bebas Neue",
  "Ali Abdaal": "Montserrat",
};

/** Auto-selects the best font for a given style, per the Style Engine convention. */
export function chooseFont(style: Style): FontName {
  return FONT_BY_STYLE[style] ?? "Bebas Neue";
}

export interface TextPlacement {
  x: number; // top-left, in px relative to a 1280x720 canvas
  y: number;
  maxWidth: number;
  fontSize: number;
  anchor: "left" | "middle" | "right";
}

/**
 * Positions the headline so it never covers the main subject. Without a real
 * object-detection pass (deferred module), we use the safe convention used by
 * most professional thumbnails: keep the primary face/subject on one side and
 * place text in the opposite "safe zone", biased to the lower two-thirds.
 */
export function planHeadlinePlacement(params: {
  canvasWidth: number;
  canvasHeight: number;
  headlineLength: number;
  subjectSide: "left" | "right" | "center";
}): TextPlacement {
  const { canvasWidth, canvasHeight, headlineLength, subjectSide } = params;
  const fontSize = headlineLength > 24 ? 64 : headlineLength > 14 ? 84 : 104;
  const safeSide = subjectSide === "left" ? "right" : subjectSide === "right" ? "left" : "center";
  const margin = canvasWidth * 0.06;

  if (safeSide === "right") {
    return {
      x: canvasWidth * 0.52,
      y: canvasHeight * 0.62,
      maxWidth: canvasWidth * 0.44,
      fontSize,
      anchor: "left",
    };
  }
  if (safeSide === "left") {
    return {
      x: margin,
      y: canvasHeight * 0.62,
      maxWidth: canvasWidth * 0.44,
      fontSize,
      anchor: "left",
    };
  }
  return {
    x: canvasWidth / 2,
    y: canvasHeight * 0.78,
    maxWidth: canvasWidth * 0.8,
    fontSize,
    anchor: "middle",
  };
}
