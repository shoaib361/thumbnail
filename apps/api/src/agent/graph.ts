import { END, START, StateGraph } from "@langchain/langgraph";
import type { ConceptBrief } from "@thumbnail-ai/shared";
import { analyzeRequirements } from "../modules/requirementAnalyzer/index.js";
import { optimizePrompts } from "../modules/promptOptimizer/index.js";
import { generateThumbnails } from "../modules/imageGenerator/index.js";
import { enhanceThumbnails } from "../modules/faceEnhancement/index.js";
import { applyBackgroundEngine } from "../modules/backgroundEngine/index.js";
import { scoreThumbnail } from "../modules/qualityScorer/index.js";
import { predictCTR } from "../modules/ctrPredictor/index.js";
import { rankThumbnails, type ScoredEntry } from "../modules/selector/index.js";
import { exportBest } from "../modules/exporter/index.js";
import { PipelineState, type PipelineStateType, type QualityScoredEntry } from "./state.js";

/**
 * LangGraph orchestration of the full design pipeline:
 *
 *   Requirement Analyzer -> Prompt Optimizer -> Image Generator ->
 *   Face Enhancement -> Background Engine -> Quality Scorer ->
 *   CTR Predictor -> Selector -> Export
 *
 * Face Enhancement and Background Engine are real CV operations when
 * CV_SERVICE_URL is configured (see modules/faceEnhancement, modules/backgroundEngine)
 * and no-ops otherwise, so the pipeline behaves identically to phase 1 with
 * zero Python setup. Each stage is its own node reading/writing the shared
 * PipelineState, so further modules can be inserted as additional nodes or
 * conditional edges without rewriting the stages around them.
 *
 * Node callback parameters and return values are explicitly typed against
 * PipelineStateType throughout (rather than relying on inference) so this
 * compiles the same way regardless of exactly how a given @langchain/langgraph
 * version infers generics for StateGraph.addNode.
 */
const graph = new StateGraph(PipelineState)
  .addNode("requirement_analysis", async (state: PipelineStateType): Promise<Partial<PipelineStateType>> => {
    state.onProgress({ stage: "requirement_analysis", message: "Analyzing requirements…", progress: 0.05 });
    const analysis = await analyzeRequirements(state.input);
    state.onProgress({
      stage: "requirement_analysis",
      message: `Detected niche: ${analysis.detectedNiche} (${analysis.usedLLM ? "LLM" : "heuristic"})`,
      progress: 0.15,
      data: analysis,
    });
    return { analysis };
  })
  .addNode("prompt_optimization", async (state: PipelineStateType): Promise<Partial<PipelineStateType>> => {
    if (!state.analysis) throw new Error("Missing analysis before prompt optimization");
    state.onProgress({ stage: "prompt_optimization", message: "Writing optimized concepts…", progress: 0.2 });
    const concepts = await optimizePrompts(state.input, state.analysis, state.conceptCount);
    state.onProgress({
      stage: "prompt_optimization",
      message: `Generated ${concepts.length} concept briefs`,
      progress: 0.3,
      data: concepts,
    });
    return { concepts };
  })
  .addNode("image_generation", async (state: PipelineStateType): Promise<Partial<PipelineStateType>> => {
    state.onProgress({ stage: "image_generation", message: "Generating thumbnail images…", progress: 0.35 });
    const thumbnails = await generateThumbnails(state.concepts, state.runDir);
    state.onProgress({
      stage: "image_generation",
      message: `Rendered ${thumbnails.length} thumbnails`,
      progress: 0.55,
      data: thumbnails,
    });
    return { thumbnails };
  })
  .addNode("face_enhancement", async (state: PipelineStateType): Promise<Partial<PipelineStateType>> => {
    state.onProgress({ stage: "image_generation", message: "Enhancing faces (upscale, sharpen, lighting)…", progress: 0.58 });
    const { notes } = await enhanceThumbnails(state.thumbnails);
    if (notes.length > 0) state.onProgress({ stage: "image_generation", message: notes[0], progress: 0.58 });
    return {};
  })
  .addNode("background_engine", async (state: PipelineStateType): Promise<Partial<PipelineStateType>> => {
    state.onProgress({ stage: "image_generation", message: "Cleaning up backgrounds…", progress: 0.59 });
    const { notes } = await applyBackgroundEngine(state.thumbnails);
    if (notes.length > 0) state.onProgress({ stage: "image_generation", message: notes[0], progress: 0.59 });
    return {};
  })
  .addNode("quality_scoring", async (state: PipelineStateType): Promise<Partial<PipelineStateType>> => {
    state.onProgress({ stage: "quality_scoring", message: "Scoring composition, contrast, readability…", progress: 0.6 });
    const conceptById = new Map<string, ConceptBrief>(state.concepts.map((c: ConceptBrief) => [c.id, c]));
    const qualityScores: QualityScoredEntry[] = [];
    for (const thumbnail of state.thumbnails) {
      const concept = conceptById.get(thumbnail.conceptId);
      if (!concept) continue;
      const scores = await scoreThumbnail({ concept, thumbnail });
      qualityScores.push({ thumbnail, concept, scores });
    }
    state.onProgress({ stage: "quality_scoring", message: "Scoring complete", progress: 0.75, data: qualityScores });
    return { qualityScores };
  })
  .addNode("ctr_prediction", async (state: PipelineStateType): Promise<Partial<PipelineStateType>> => {
    if (!state.analysis) throw new Error("Missing analysis before CTR prediction");
    state.onProgress({ stage: "ctr_prediction", message: "Estimating click-through likelihood…", progress: 0.8 });
    const scored: ScoredEntry[] = [];
    for (const entry of state.qualityScores) {
      const ctr = await predictCTR(entry.concept, entry.scores, state.analysis);
      scored.push({ ...entry, ctr });
    }
    return { scored };
  })
  .addNode("selection", async (state: PipelineStateType): Promise<Partial<PipelineStateType>> => {
    state.onProgress({ stage: "selection", message: "Ranking all concepts…", progress: 0.88 });
    const ranked = rankThumbnails(state.scored);
    const best = ranked[0];
    state.onProgress({
      stage: "selection",
      message: `Selected best concept: "${best.concept.headline}" (est. CTR ${best.ctr.score}/100)`,
      progress: 0.92,
      data: best,
    });
    return { ranked, best };
  })
  .addNode("export", async (state: PipelineStateType): Promise<Partial<PipelineStateType>> => {
    if (!state.best) throw new Error("Missing best thumbnail before export");
    state.onProgress({ stage: "export", message: "Enhancing and exporting PNG/JPG/WebP…", progress: 0.95 });
    const exported = await exportBest(state.best.thumbnail, state.runDir);
    // NOTE: intentionally not emitting a "done" progress event here. "done" means
    // "the full API job — including result assembly — is finished", which is the
    // route layer's call (see routes/generate.ts), not the graph's. Emitting it
    // here too caused a duplicate "done" event and a write-after-end crash in the
    // SSE handler.
    return { exported };
  })
  .addEdge(START, "requirement_analysis")
  .addEdge("requirement_analysis", "prompt_optimization")
  .addEdge("prompt_optimization", "image_generation")
  .addEdge("image_generation", "face_enhancement")
  .addEdge("face_enhancement", "background_engine")
  .addEdge("background_engine", "quality_scoring")
  .addEdge("quality_scoring", "ctr_prediction")
  .addEdge("ctr_prediction", "selection")
  .addEdge("selection", "export")
  .addEdge("export", END);

export const compiledPipeline = graph.compile();
