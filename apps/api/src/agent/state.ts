import { Annotation } from "@langchain/langgraph";
import type {
  ConceptBrief,
  ExportedFiles,
  GeneratedThumbnail,
  PipelineInput,
  PipelineProgressEvent,
  RankedThumbnail,
  RequirementAnalysis,
  ScoreBreakdown,
} from "@thumbnail-ai/shared";
import type { ScoredEntry } from "../modules/selector/index.js";

export interface QualityScoredEntry {
  thumbnail: GeneratedThumbnail;
  concept: ConceptBrief;
  scores: ScoreBreakdown;
}

/** Shared state threaded through every LangGraph node in the design pipeline. */
export const PipelineState = Annotation.Root({
  input: Annotation<PipelineInput>({
    reducer: (_prev, next) => next,
    default: () => ({}) as PipelineInput,
  }),
  runDir: Annotation<string>({
    reducer: (_prev, next) => next,
    default: () => "",
  }),
  conceptCount: Annotation<number>({
    reducer: (_prev, next) => next,
    default: () => 6,
  }),

  analysis: Annotation<RequirementAnalysis | undefined>({
    reducer: (_prev, next) => next,
    default: () => undefined,
  }),
  concepts: Annotation<ConceptBrief[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  thumbnails: Annotation<GeneratedThumbnail[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  qualityScores: Annotation<QualityScoredEntry[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  scored: Annotation<ScoredEntry[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  ranked: Annotation<RankedThumbnail[]>({
    reducer: (_prev, next) => next,
    default: () => [],
  }),
  best: Annotation<RankedThumbnail | undefined>({
    reducer: (_prev, next) => next,
    default: () => undefined,
  }),
  exported: Annotation<ExportedFiles | undefined>({
    reducer: (_prev, next) => next,
    default: () => undefined,
  }),

  // Not part of serialized graph state semantics, just threaded through for
  // progress reporting to the API layer (SSE). Always overwritten wholesale.
  onProgress: Annotation<(e: PipelineProgressEvent) => void>({
    reducer: (_prev, next) => next,
    default: () => () => {},
  }),
});

export type PipelineStateType = typeof PipelineState.State;
