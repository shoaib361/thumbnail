import type { ConceptBrief } from "@thumbnail-ai/shared";

export interface ImageGenerationRequest {
  concept: ConceptBrief;
  width: number;
  height: number;
}

export interface ImageProvider {
  name: string;
  /** Returns a raw PNG buffer for the given concept's optimized prompt. */
  generate(req: ImageGenerationRequest): Promise<Buffer>;
}
