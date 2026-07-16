import type { Style } from "@thumbnail-ai/shared";

/** Style Engine: descriptive visual language for each supported thumbnail style. */
export const STYLE_GUIDES: Record<Style, string> = {
  Modern: "clean gradients, bold sans-serif text, soft drop shadows, high production value",
  MrBeast: "extreme exaggerated facial expressions, arrows and circles, saturated primary colors, huge bold text, high chaos energy",
  "Ali Abdaal": "calm minimal aesthetic, soft pastel accents, friendly approachable face, tidy composition",
  Tech: "dark background, glowing neon accents, product hero shot, sharp reflections, futuristic UI overlays",
  Gaming: "in-game action shot, dramatic lighting, bold outlined text, character close-up, energetic composition",
  Luxury: "black and gold palette, elegant serif or refined sans text, premium materials, soft cinematic lighting",
  Dark: "moody low-key lighting, high contrast, desaturated background with one vivid accent color",
  Minimal: "large empty space, single focal subject, restrained palette, generous negative space, small precise text",
  Podcast: "two-person or single host portrait, microphone visible, warm studio lighting, subtitle-style text bar",
  Educational: "clear iconography, diagrams or charts, friendly instructor expression, organized layout",
  Corporate: "professional attire, clean blue/white palette, subtle gradients, trustworthy composition",
  Documentary: "cinematic realism, muted natural tones, environmental context, serious/intrigued expression",
  Clickbait: "shocked/exaggerated expression, red circles or arrows, ALL CAPS bold text, high saturation",
  Cinematic: "widescreen framing, dramatic rim lighting, filmic color grade, shallow depth of field",
  Neon: "dark background with vivid neon glow accents, cyberpunk palette, glowing text outlines",
  Flat: "flat vector illustration style, bold solid colors, simple geometric shapes, no gradients",
  "3D": "rendered 3D subject, soft studio lighting, realistic materials, subtle depth of field",
  Realistic: "photorealistic lighting and textures, natural color grading, authentic environment",
};

export function styleGuideFor(style: Style): string {
  return STYLE_GUIDES[style] ?? STYLE_GUIDES.Modern;
}
