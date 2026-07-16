import type { ConceptBrief, GeneratedThumbnail, ScoreBreakdown } from "@thumbnail-ai/shared";
import { hashString } from "../../utils/hash.js";
import { planHeadlinePlacement } from "../textEngine/index.js";
import { hasCVService } from "../../config/env.js";
import { detectObjects } from "../cvService/client.js";
import {
  averageColorInRegion,
  centroid,
  contrastRatio,
  dominantColors,
  edgeMap,
  emptySpaceFraction,
  loadRawRGB,
  mean,
  quadrantMass,
  rgbToHsv,
  stdev,
  toLuminance,
  type RGB,
} from "./vision.js";

function clamp(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, v));
}

/** Triangular scoring: peaks at `target`, falls off linearly toward 0 at the edges of [min,max]. */
function triangularScore(value: number, min: number, target: number, max: number): number {
  if (value <= min || value >= max) return 20;
  if (value === target) return 100;
  if (value < target) return 20 + (80 * (value - min)) / (target - min);
  return 20 + (80 * (max - value)) / (max - target);
}

const HUE_HARMONY_ANGLES = [0, 30, 60, 90, 120, 150, 180];

function colorHarmonyScore(colors: RGB[]): number {
  const vivid = colors
    .map((c) => ({ ...rgbToHsv(c), rgb: c }))
    .filter((c) => c.s > 0.15 && c.v > 0.15);
  if (vivid.length < 2) return 55; // near-monochrome/neutral palette: acceptable but unremarkable

  let bestDeviationSum = 0;
  let pairs = 0;
  for (let i = 0; i < vivid.length; i++) {
    for (let j = i + 1; j < vivid.length; j++) {
      const diff = Math.abs(vivid[i].h - vivid[j].h);
      const circDiff = Math.min(diff, 360 - diff);
      const closest = HUE_HARMONY_ANGLES.reduce((best, angle) =>
        Math.abs(circDiff - angle) < Math.abs(circDiff - best) ? angle : best,
      );
      bestDeviationSum += Math.abs(circDiff - closest);
      pairs++;
    }
  }
  const avgDeviation = pairs > 0 ? bestDeviationSum / pairs : 30;
  return clamp(100 - avgDeviation * 2.2);
}

export interface ScoringContext {
  concept: ConceptBrief;
  thumbnail: GeneratedThumbnail;
}

/**
 * Quality Scorer: real, algorithmic image-based metrics computed from the
 * actual rendered thumbnail (contrast, color harmony, composition, balance,
 * empty space, text-region readability, objectPlacement proxy).
 *
 * Two metrics — facialExpression and subjectVisibility — genuinely require a
 * face/object detection model. No CV service is wired up in this pass (per
 * the agreed MVP scope), so they are heuristic proxies clearly flagged in
 * `notes`, ready to be replaced by the future Python CV service without
 * changing this module's interface.
 */
export async function scoreThumbnail(ctx: ScoringContext): Promise<ScoreBreakdown> {
  const { concept, thumbnail } = ctx;
  const notes: string[] = [];

  const img = await loadRawRGB(thumbnail.filePath, 160);
  const lum = toLuminance(img);
  const edges = edgeMap(lum, img.width, img.height);

  // --- contrast: stdev of luminance across the whole frame ---
  const lumStdev = stdev(lum);
  const contrast = clamp((lumStdev / 70) * 100);

  // --- color harmony: dominant color hue-relationship analysis ---
  const colors = dominantColors(img, 5);
  const colorHarmony = colorHarmonyScore(colors);

  // --- balance: left/right and top/bottom symmetry of visual "weight" (edge energy) ---
  const { tl, tr, bl, br } = quadrantMass(edges, img.width, img.height);
  const total = tl + tr + bl + br || 1;
  const lrImbalance = Math.abs((tl + bl) - (tr + br)) / total;
  const tbImbalance = Math.abs((tl + tr) - (bl + br)) / total;
  const balance = clamp(100 - (lrImbalance + tbImbalance) * 130);

  // --- empty space: fraction of near-flat (low local variance) blocks; healthy range ~15-40% ---
  const flatFraction = emptySpaceFraction(lum, img.width, img.height);
  const emptySpace = clamp(triangularScore(flatFraction, 0, 0.27, 0.6));

  // --- composition: rule-of-thirds — edge energy concentrated near third-lines/intersections ---
  const thirdsScore = ruleOfThirdsScore(edges, img.width, img.height);
  const composition = clamp(thirdsScore);

  // --- objectPlacement: how far the "mass" centroid sits from dead-center (favors off-center subjects) ---
  const c = centroid(edges, img.width, img.height);
  const offsetFromCenter = Math.hypot(c.x - 0.5, c.y - 0.5);
  const objectPlacement = clamp(triangularScore(offsetFromCenter, 0, 0.22, 0.5));

  // --- emotionalImpact: blends saturation of dominant colors with overall contrast ---
  const avgSaturation = mean(colors.map((col) => rgbToHsv(col).s * 100));
  const emotionalImpact = clamp(avgSaturation * 0.5 + contrast * 0.5);

  // --- textReadability: contrast ratio between rendered headline (white) and the region behind it ---
  const seed = hashString(concept.id);
  const subjectSide: "left" | "right" = seed % 2 === 0 ? "left" : "right";
  const placement = planHeadlinePlacement({
    canvasWidth: thumbnail.width,
    canvasHeight: thumbnail.height,
    headlineLength: concept.headline.length,
    subjectSide,
  });
  const fullResImg = await loadRawRGB(thumbnail.filePath, thumbnail.width);
  const bandColor = averageColorInRegion(
    fullResImg,
    placement.x,
    placement.y - placement.fontSize,
    placement.x + placement.maxWidth,
    placement.y + 20,
  );
  const ratio = contrastRatio({ r: 255, g: 255, b: 255 }, bandColor);
  // WCAG AA-ish scale: ratio 1 -> 0, ratio 7+ -> 100
  const textReadability = clamp(((ratio - 1) / 6) * 100);

  // --- subjectVisibility / facialExpression: real detection via the Python CV
  // service when configured (CV_SERVICE_URL), heuristic proxy otherwise ---
  const subjectAndFace = await computeSubjectAndFace(thumbnail.filePath, edges, img.width, img.height);
  const { subjectVisibility, facialExpression } = subjectAndFace;
  notes.push(subjectAndFace.note);

  const overall = clamp(
    composition * 0.13 +
      colorHarmony * 0.1 +
      subjectVisibility * 0.1 +
      facialExpression * 0.08 +
      textReadability * 0.15 +
      balance * 0.1 +
      emptySpace * 0.08 +
      emotionalImpact * 0.12 +
      contrast * 0.09 +
      objectPlacement * 0.05,
  );

  return {
    composition: round1(composition),
    colorHarmony: round1(colorHarmony),
    subjectVisibility: round1(subjectVisibility),
    facialExpression: round1(facialExpression),
    textReadability: round1(textReadability),
    balance: round1(balance),
    emptySpace: round1(emptySpace),
    emotionalImpact: round1(emotionalImpact),
    contrast: round1(contrast),
    objectPlacement: round1(objectPlacement),
    overall: round1(overall),
    notes,
  };
}

interface SubjectAndFaceScores {
  subjectVisibility: number;
  facialExpression: number;
  note: string;
}

async function computeSubjectAndFace(
  filePath: string,
  edges: Float32Array,
  width: number,
  height: number,
): Promise<SubjectAndFaceScores> {
  if (hasCVService()) {
    try {
      const detection = await detectObjects(filePath);
      const face = detection.detections.find((d) => d.label === "face");
      const salient = detection.detections.find((d) => d.label === "salient_object");
      const primary = face ?? salient;

      const subjectVisibility = primary
        ? clamp(triangularScore(primary.bbox.width * primary.bbox.height, 0, 0.18, 0.55))
        : 30;
      // A real face was located (not just a salient region) — expression itself still
      // isn't classified (needs a dedicated emotion model), so this rewards detected,
      // reasonably-sized, on-frame faces over the old fixed placeholder.
      const facialExpression = face ? clamp(60 + face.bbox.width * face.bbox.height * 120) : 45;

      return {
        subjectVisibility,
        facialExpression,
        note: face
          ? "subjectVisibility computed from real face detection; facialExpression rewards a detected, well-framed face but does not yet classify the expression itself (needs a dedicated emotion model)."
          : "subjectVisibility computed from real saliency-based object detection (no face found); facialExpression falls back to a neutral default.",
      };
    } catch {
      // CV service configured but the call failed (service down, model unavailable) — fall through to heuristic.
    }
  }

  return {
    subjectVisibility: clamp(centerEnergyRatio(edges, width, height) * 100),
    facialExpression: 60,
    note: "subjectVisibility is a heuristic proxy (center-region edge energy vs. average) and facialExpression is a fixed placeholder — set CV_SERVICE_URL to compute these from real detection.",
  };
}

function ruleOfThirdsScore(edges: Float32Array, width: number, height: number): number {
  const lines = [1 / 3, 2 / 3];
  const bandFrac = 0.08;
  let onLines = 0;
  let total = 0;
  for (let y = 0; y < height; y++) {
    const yn = y / height;
    const nearHLine = lines.some((l) => Math.abs(yn - l) < bandFrac);
    for (let x = 0; x < width; x++) {
      const xn = x / width;
      const nearVLine = lines.some((l) => Math.abs(xn - l) < bandFrac);
      const v = edges[y * width + x];
      total += v;
      if (nearHLine || nearVLine) onLines += v;
    }
  }
  if (total === 0) return 50;
  // Random energy would put ~30% of pixels within the third-line bands; reward exceeding that.
  const ratio = onLines / total;
  return clamp(50 + (ratio - 0.3) * 160);
}

function centerEnergyRatio(edges: Float32Array, width: number, height: number): number {
  const cx0 = width * 0.25, cx1 = width * 0.75;
  const cy0 = height * 0.2, cy1 = height * 0.8;
  let centerSum = 0, centerN = 0, totalSum = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const v = edges[y * width + x];
      totalSum += v;
      if (x >= cx0 && x <= cx1 && y >= cy0 && y <= cy1) {
        centerSum += v;
        centerN++;
      }
    }
  }
  const totalN = width * height;
  if (totalSum === 0 || centerN === 0) return 0.5;
  const centerDensity = centerSum / centerN;
  const overallDensity = totalSum / totalN;
  return clamp(centerDensity / (overallDensity || 1) / 2, 0, 1);
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}
