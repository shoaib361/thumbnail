import sharp from "sharp";

export interface RawImage {
  data: Buffer; // RGB, 3 channels, no alpha
  width: number;
  height: number;
}

export async function loadRawRGB(filePath: string, targetWidth = 160): Promise<RawImage> {
  const img = sharp(filePath).removeAlpha();
  const meta = await img.metadata();
  const scale = meta.width ? targetWidth / meta.width : 1;
  const targetHeight = meta.height ? Math.round(meta.height * scale) : Math.round(targetWidth * 0.5625);
  const { data, info } = await img
    .resize(targetWidth, targetHeight, { fit: "fill" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

export function toLuminance(img: RawImage): Float32Array {
  const out = new Float32Array(img.width * img.height);
  for (let i = 0; i < out.length; i++) {
    const r = img.data[i * 3];
    const g = img.data[i * 3 + 1];
    const b = img.data[i * 3 + 2];
    // Rec. 601 luma
    out[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }
  return out;
}

export function mean(values: Float32Array | number[]): number {
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

export function stdev(values: Float32Array | number[]): number {
  const m = mean(values);
  let sumSq = 0;
  for (const v of values) sumSq += (v - m) ** 2;
  return Math.sqrt(sumSq / values.length);
}

/** Simple Sobel-magnitude edge map, used as an "object/energy" proxy across several metrics. */
export function edgeMap(lum: Float32Array, width: number, height: number): Float32Array {
  const out = new Float32Array(width * height);
  const at = (x: number, y: number) => lum[Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const gx =
        -at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1) +
        at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1);
      const gy =
        -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) +
        at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
      out[y * width + x] = Math.sqrt(gx * gx + gy * gy);
    }
  }
  return out;
}

export function quadrantMass(map: Float32Array, width: number, height: number) {
  const halfW = width / 2;
  const halfH = height / 2;
  let tl = 0, tr = 0, bl = 0, br = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const v = map[y * width + x];
      if (x < halfW && y < halfH) tl += v;
      else if (x >= halfW && y < halfH) tr += v;
      else if (x < halfW && y >= halfH) bl += v;
      else br += v;
    }
  }
  return { tl, tr, bl, br };
}

/** Centroid of "mass" in an energy map, normalized to 0..1 of width/height. */
export function centroid(map: Float32Array, width: number, height: number): { x: number; y: number } {
  let sum = 0, sx = 0, sy = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const v = map[y * width + x];
      sum += v;
      sx += v * x;
      sy += v * y;
    }
  }
  if (sum === 0) return { x: width / 2 / width, y: height / 2 / height };
  return { x: sx / sum / width, y: sy / sum / height };
}

/** Fraction of blocks whose local variance is below a "flat" threshold. */
export function emptySpaceFraction(lum: Float32Array, width: number, height: number, block = 16): number {
  let flat = 0;
  let total = 0;
  for (let by = 0; by < height; by += block) {
    for (let bx = 0; bx < width; bx += block) {
      const vals: number[] = [];
      for (let y = by; y < Math.min(by + block, height); y++) {
        for (let x = bx; x < Math.min(bx + block, width); x++) {
          vals.push(lum[y * width + x]);
        }
      }
      if (vals.length === 0) continue;
      total++;
      if (stdev(vals) < 8) flat++;
    }
  }
  return total === 0 ? 0 : flat / total;
}

export interface RGB { r: number; g: number; b: number }

export function rgbToHsv({ r, g, b }: RGB): { h: number; s: number; v: number } {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

/** Basic k-means over downsampled RGB pixels to find dominant colors. */
export function dominantColors(img: RawImage, k = 5, iterations = 8): RGB[] {
  const pixels: RGB[] = [];
  const step = Math.max(1, Math.floor((img.width * img.height) / 2000));
  for (let i = 0; i < img.width * img.height; i += step) {
    pixels.push({ r: img.data[i * 3], g: img.data[i * 3 + 1], b: img.data[i * 3 + 2] });
  }
  if (pixels.length === 0) return [];
  let centers: RGB[] = Array.from({ length: k }, (_, i) => pixels[Math.floor((i * pixels.length) / k)]);

  for (let iter = 0; iter < iterations; iter++) {
    const groups: RGB[][] = Array.from({ length: k }, () => []);
    for (const p of pixels) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let c = 0; c < k; c++) {
        const d = dist2(p, centers[c]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = c;
        }
      }
      groups[bestIdx].push(p);
    }
    centers = groups.map((g, i) => (g.length > 0 ? avgRgb(g) : centers[i]));
  }
  return centers;
}

function dist2(a: RGB, b: RGB): number {
  return (a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2;
}
function avgRgb(list: RGB[]): RGB {
  const s = list.reduce((acc, p) => ({ r: acc.r + p.r, g: acc.g + p.g, b: acc.b + p.b }), { r: 0, g: 0, b: 0 });
  return { r: s.r / list.length, g: s.g / list.length, b: s.b / list.length };
}

/** WCAG-style relative luminance, used for text/background contrast ratio. */
export function relativeLuminance({ r, g, b }: RGB): number {
  const lin = (c: number) => {
    const cs = c / 255;
    return cs <= 0.03928 ? cs / 12.92 : ((cs + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(a: RGB, b: RGB): number {
  const l1 = relativeLuminance(a) + 0.05;
  const l2 = relativeLuminance(b) + 0.05;
  return l1 > l2 ? l1 / l2 : l2 / l1;
}

export function averageColorInRegion(img: RawImage, x0: number, y0: number, x1: number, y1: number): RGB {
  let r = 0, g = 0, b = 0, n = 0;
  const xs = Math.max(0, Math.floor(x0));
  const xe = Math.min(img.width, Math.ceil(x1));
  const ys = Math.max(0, Math.floor(y0));
  const ye = Math.min(img.height, Math.ceil(y1));
  for (let y = ys; y < ye; y++) {
    for (let x = xs; x < xe; x++) {
      const idx = (y * img.width + x) * 3;
      r += img.data[idx];
      g += img.data[idx + 1];
      b += img.data[idx + 2];
      n++;
    }
  }
  if (n === 0) return { r: 0, g: 0, b: 0 };
  return { r: r / n, g: g / n, b: b / n };
}
