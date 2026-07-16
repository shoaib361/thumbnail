import { describe, expect, it } from "vitest";
import { chooseFont, planHeadlinePlacement } from "./index.js";

describe("textEngine.chooseFont", () => {
  it("selects the style-specific font when one is defined", () => {
    expect(chooseFont("MrBeast")).toBe("Anton");
    expect(chooseFont("Tech")).toBe("Montserrat");
  });

  it("falls back to Bebas Neue for a style with no explicit mapping", () => {
    expect(chooseFont("Realistic")).toBe("Bebas Neue");
  });
});

describe("textEngine.planHeadlinePlacement", () => {
  it("places the headline on the opposite side from the subject", () => {
    const rightSubject = planHeadlinePlacement({ canvasWidth: 1280, canvasHeight: 720, headlineLength: 20, subjectSide: "right" });
    expect(rightSubject.anchor).toBe("left");
    expect(rightSubject.x).toBeLessThan(1280 / 2);

    const leftSubject = planHeadlinePlacement({ canvasWidth: 1280, canvasHeight: 720, headlineLength: 20, subjectSide: "left" });
    expect(leftSubject.x).toBeGreaterThan(1280 / 2);
  });

  it("shrinks font size for longer headlines so text stays legible", () => {
    const short = planHeadlinePlacement({ canvasWidth: 1280, canvasHeight: 720, headlineLength: 10, subjectSide: "left" });
    const long = planHeadlinePlacement({ canvasWidth: 1280, canvasHeight: 720, headlineLength: 40, subjectSide: "left" });
    expect(long.fontSize).toBeLessThan(short.fontSize);
  });

  it("centers text when there is no clear subject side", () => {
    const centered = planHeadlinePlacement({ canvasWidth: 1280, canvasHeight: 720, headlineLength: 10, subjectSide: "center" });
    expect(centered.anchor).toBe("middle");
    expect(centered.x).toBe(640);
  });
});
