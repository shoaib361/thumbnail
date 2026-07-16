import sharp from "sharp";
import { hashString } from "../../../utils/hash.js";
import type { ImageGenerationRequest, ImageProvider } from "../types.js";

/**
 * MockProvider: procedurally composes a placeholder thumbnail (gradient
 * background + subject silhouette + rendered headline/subheadline) so the
 * ENTIRE pipeline (scoring, ranking, export) runs end-to-end without any
 * image-generation API key. Swap IMAGE_PROVIDER to "replicate-flux" or
 * "stability-sdxl" once credentials are available — no other pipeline code
 * needs to change, since everything downstream only depends on the
 * ImageProvider interface producing a PNG buffer.
 */
export class MockImageProvider implements ImageProvider {
  name = "mock";

  async generate(req: ImageGenerationRequest): Promise<Buffer> {
    const { concept, width, height } = req;
    const [dominant, accent, background] = concept.colorPalette;
    const seed = hashString(concept.id);
    const angle = 20 + (seed % 60);
    const subjectSide = seed % 2 === 0 ? "left" : "right";
    const subjectCx = subjectSide === "left" ? width * 0.28 : width * 0.72;
    const subjectCy = height * 0.48;
    const subjectR = Math.min(width, height) * 0.3;

    const headline = escapeXml(concept.headline.toUpperCase());
    const subheadline = concept.subheadline ? escapeXml(concept.subheadline) : "";
    const textX = subjectSide === "left" ? width * 0.55 : width * 0.06;
    const textAnchor = "start";
    const fontFamily = mapFontFamily(concept.recommendedFont);

    const svg = `
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%" gradientTransform="rotate(${angle} 0.5 0.5)">
      <stop offset="0%" stop-color="${background}"/>
      <stop offset="100%" stop-color="${shade(background, dominant)}"/>
    </linearGradient>
    <radialGradient id="subject" cx="40%" cy="35%" r="65%">
      <stop offset="0%" stop-color="${dominant}"/>
      <stop offset="100%" stop-color="${accent}"/>
    </radialGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#000000" flood-opacity="0.55"/>
    </filter>
  </defs>

  <rect width="${width}" height="${height}" fill="url(#bg)"/>

  <!-- subject silhouette placeholder (stands in for the generated subject) -->
  <circle cx="${subjectCx}" cy="${subjectCy}" r="${subjectR}" fill="url(#subject)" opacity="0.92"/>
  <circle cx="${subjectCx}" cy="${subjectCy - subjectR * 0.35}" r="${subjectR * 0.32}" fill="${background}" opacity="0.18"/>

  <!-- decorative accent shapes -->
  <circle cx="${width * 0.9}" cy="${height * 0.15}" r="26" fill="${accent}" opacity="0.85"/>
  <rect x="${width * 0.02}" y="${height * 0.88}" width="${width * 0.2}" height="10" rx="5" fill="${accent}" opacity="0.7"/>

  <!-- headline -->
  <text x="${textX}" y="${height * 0.68}" font-family="${fontFamily}" font-size="${headlineFontSize(headline, width)}"
        font-weight="900" fill="#FFFFFF" text-anchor="${textAnchor}" filter="url(#shadow)"
        letter-spacing="1">${headline}</text>
  ${
    subheadline
      ? `<text x="${textX}" y="${height * 0.68 + 46}" font-family="${fontFamily}" font-size="32"
        font-weight="600" fill="${accent}" text-anchor="${textAnchor}" filter="url(#shadow)">${subheadline}</text>`
      : ""
  }

  <!-- mock watermark: this is a procedural placeholder, not a real AI image-gen output -->
  <rect x="${width - 132}" y="${height - 34}" width="120" height="24" rx="4" fill="#000000" opacity="0.55"/>
  <text x="${width - 122}" y="${height - 16}" font-family="sans-serif" font-size="14" fill="#FFFFFF" opacity="0.9">MOCK PREVIEW</text>
</svg>`.trim();

    return sharp(Buffer.from(svg)).png().toBuffer();
  }
}

function headlineFontSize(headline: string, width: number): number {
  if (headline.length > 22) return Math.round(width * 0.055);
  if (headline.length > 14) return Math.round(width * 0.07);
  return Math.round(width * 0.085);
}

function mapFontFamily(font: string): string {
  // These families aren't bundled in the container; librsvg substitutes a
  // reasonable sans-serif fallback. Real font files can be added later (see
  // README) for pixel-accurate rendering matching the Style Engine's fonts.
  const map: Record<string, string> = {
    "Bebas Neue": "'Bebas Neue', Impact, sans-serif",
    Anton: "Anton, Impact, sans-serif",
    Montserrat: "Montserrat, Arial, sans-serif",
    Impact: "Impact, sans-serif",
    "League Spartan": "'League Spartan', Arial, sans-serif",
  };
  return map[font] ?? "sans-serif";
}

function shade(hexA: string, hexB: string): string {
  // Blends two hex colors 70/30 to create a subtle gradient endpoint.
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const mix = (x: number, y: number) => Math.round(x * 0.7 + y * 0.3);
  return rgbToHex(mix(a.r, b.r), mix(a.g, b.g), mix(a.b, b.b));
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "");
  const bigint = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
  return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
