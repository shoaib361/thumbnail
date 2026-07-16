import { describe, expect, it } from "vitest";
import { generatePalette } from "./index.js";

describe("colorEngine.generatePalette", () => {
  it("uses user-supplied brand colors verbatim when provided", () => {
    const result = generatePalette({ niche: "Finance", style: "Modern", brandColors: ["#111827", "#F5C518"] });
    expect(result.palette[0]).toBe("#111827");
    expect(result.palette[1]).toBe("#F5C518");
    expect(result.palette).toHaveLength(3);
  });

  it("applies a fixed style convention for Dark style regardless of niche", () => {
    const result = generatePalette({ niche: "Finance", style: "Dark" });
    expect(result.palette).toEqual(["#F5C518", "#E11D2E", "#0A0A0A"]);
  });

  it("falls back to the niche's default emotion palette when no brand colors or style override apply", () => {
    const result = generatePalette({ niche: "Finance", style: "Modern" });
    // Finance -> "money" emotion per NICHE_DEFAULT_EMOTION
    expect(result.palette).toEqual(["#1FA855", "#F5C518", "#0E1B12"]);
  });

  it("prefers an explicit emotion over the niche default when both are known", () => {
    const result = generatePalette({ niche: "Finance", style: "Modern", emotion: "luxury" });
    expect(result.palette).toEqual(["#8B5CF6", "#D4AF37", "#0D0714"]);
  });
});
