import { randomUUID } from "node:crypto";
import path from "node:path";
import type { PipelineInput, PipelineProgressEvent, PipelineResult } from "@thumbnail-ai/shared";
import { env } from "../config/env.js";
import { compiledPipeline } from "./graph.js";
import type { PipelineStateType } from "./state.js";

export interface RunPipelineOptions {
  onProgress?: (event: PipelineProgressEvent) => void;
}

/** Runs the full LangGraph pipeline end-to-end and returns the assembled result. */
export async function runPipeline(input: PipelineInput, opts: RunPipelineOptions = {}): Promise<PipelineResult> {
  const runId = randomUUID();
  const runDir = path.join(env.outputDir, runId);
  const conceptCount = Math.min(8, Math.max(4, input.conceptCount ?? 6));

  const finalState = (await compiledPipeline.invoke({
    input,
    runDir,
    conceptCount,
    onProgress: opts.onProgress ?? (() => {}),
  })) as PipelineStateType;

  if (!finalState.analysis || !finalState.best || !finalState.exported) {
    throw new Error("Pipeline finished without producing a complete result");
  }

  return {
    runId,
    input,
    analysis: finalState.analysis,
    concepts: finalState.concepts,
    ranked: finalState.ranked,
    best: finalState.best,
    exported: finalState.exported,
    createdAt: new Date().toISOString(),
  };
}
