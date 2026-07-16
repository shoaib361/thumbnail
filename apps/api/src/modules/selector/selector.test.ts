import { describe, expect, it } from "vitest";
import type { ConceptBrief, GeneratedThumbnail, ScoreBreakdown } from "@thumbnail-ai/shared";
import { rankThumbnails, type ScoredEntry } from "./index.js";

function makeEntry(id: string, ctrScore: number, overall: number): ScoredEntry {
  const concept: ConceptBrief = {
    id,
    headline: `Headline ${id}`,
    recommendedFont: "Anton",
    visualDescription: "",
    styleNotes: "",
    colorPalette: [],
    optimizedPrompt: "",
  };
  const thumbnail: GeneratedThumbnail = {
    id: `thumb-${id}`,
    conceptId: id,
    filePath: `/tmp/${id}.png`,
    width: 1280,
    height: 720,
    providerUsed: "mock",
    prompt: "",
  };
  const scores = { overall } as ScoreBreakdown;
  return { thumbnail, concept, scores, ctr: { score: ctrScore, isEstimate: true, strengths: [], weaknesses: [], suggestions: [] } };
}

describe("selector.rankThumbnails", () => {
  it("ranks by CTR score descending, assigning rank 1 to the highest", () => {
    const entries = [makeEntry("a", 60, 70), makeEntry("b", 85, 50), makeEntry("c", 72, 90)];
    const ranked = rankThumbnails(entries);
    expect(ranked.map((r) => r.concept.id)).toEqual(["b", "c", "a"]);
    expect(ranked[0].rank).toBe(1);
    expect(ranked[2].rank).toBe(3);
  });

  it("breaks CTR ties using the overall quality score", () => {
    const entries = [makeEntry("a", 80, 60), makeEntry("b", 80, 95)];
    const ranked = rankThumbnails(entries);
    expect(ranked[0].concept.id).toBe("b");
    expect(ranked[1].concept.id).toBe("a");
  });

  it("does not mutate the input array", () => {
    const entries = [makeEntry("a", 10, 10), makeEntry("b", 90, 90)];
    const copy = [...entries];
    rankThumbnails(entries);
    expect(entries).toEqual(copy);
  });
});
