import { describe, expect, it } from "vitest";
import { contrastRatio, mean, relativeLuminance, rgbToHsv, stdev } from "./vision.js";

describe("vision math helpers", () => {
  it("computes mean and standard deviation correctly", () => {
    expect(mean([1, 2, 3, 4, 5])).toBe(3);
    expect(stdev([5, 5, 5, 5])).toBe(0);
    expect(stdev([1, 2, 3])).toBeCloseTo(0.8165, 3);
  });

  it("converts pure red/green/blue to the expected HSV hues", () => {
    expect(rgbToHsv({ r: 255, g: 0, b: 0 }).h).toBeCloseTo(0, 0);
    expect(rgbToHsv({ r: 0, g: 255, b: 0 }).h).toBeCloseTo(120, 0);
    expect(rgbToHsv({ r: 0, g: 0, b: 255 }).h).toBeCloseTo(240, 0);
  });

  it("gives grayscale colors zero saturation", () => {
    expect(rgbToHsv({ r: 128, g: 128, b: 128 }).s).toBe(0);
  });

  it("computes WCAG contrast ratio of 21:1 for pure black on white", () => {
    const ratio = contrastRatio({ r: 255, g: 255, b: 255 }, { r: 0, g: 0, b: 0 });
    expect(ratio).toBeCloseTo(21, 0);
  });

  it("gives identical colors a contrast ratio of 1", () => {
    const ratio = contrastRatio({ r: 100, g: 150, b: 200 }, { r: 100, g: 150, b: 200 });
    expect(ratio).toBeCloseTo(1, 5);
  });

  it("white has higher relative luminance than black", () => {
    expect(relativeLuminance({ r: 255, g: 255, b: 255 })).toBeGreaterThan(relativeLuminance({ r: 0, g: 0, b: 0 }));
  });
});
