import type { CTRPrediction, ConceptBrief, GeneratedThumbnail, RankedThumbnail, ScoreBreakdown } from "@thumbnail-ai/shared";

export interface ScoredEntry {
  thumbnail: GeneratedThumbnail;
  concept: ConceptBrief;
  scores: ScoreBreakdown;
  ctr: CTRPrediction;
}

/**
 * Thumbnail Comparison / Selector: ranks every generated+scored thumbnail by
 * estimated CTR (tie-broken by the overall quality score) and returns them in
 * ranked order, with `rank: 1` being the selected best.
 */
export function rankThumbnails(entries: ScoredEntry[]): RankedThumbnail[] {
  const sorted = [...entries].sort((a, b) => {
    if (b.ctr.score !== a.ctr.score) return b.ctr.score - a.ctr.score;
    return b.scores.overall - a.scores.overall;
  });
  return sorted.map((entry, index) => ({
    thumbnail: entry.thumbnail,
    concept: entry.concept,
    scores: entry.scores,
    ctr: entry.ctr,
    rank: index + 1,
  }));
}
