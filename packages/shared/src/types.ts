// Shared domain types for the AI Thumbnail Designer pipeline.
// These types are the contract between apps/api's pipeline modules,
// the LangGraph orchestration layer, and apps/web's UI.

export const NICHES = [
  "Gaming",
  "Tech",
  "Finance",
  "Business",
  "Education",
  "Vlog",
  "Documentary",
  "AI",
  "Crypto",
  "Motivation",
  "Podcast",
  "Health",
  "Real Estate",
] as const;
export type Niche = (typeof NICHES)[number];

export const STYLES = [
  "Modern",
  "MrBeast",
  "Ali Abdaal",
  "Tech",
  "Gaming",
  "Luxury",
  "Dark",
  "Minimal",
  "Podcast",
  "Educational",
  "Corporate",
  "Documentary",
  "Clickbait",
  "Cinematic",
  "Neon",
  "Flat",
  "3D",
  "Realistic",
] as const;
export type Style = (typeof STYLES)[number];

export const FONTS = [
  "Bebas Neue",
  "Anton",
  "Montserrat",
  "Impact",
  "League Spartan",
] as const;
export type FontName = (typeof FONTS)[number];

export interface BrandAssets {
  faceImagePath?: string;
  logoImagePath?: string;
  brandColors?: string[]; // hex colors
}

export interface PipelineInput {
  title: string;
  description?: string;
  niche?: Niche; // if omitted, Requirement Analyzer auto-detects it
  style: Style;
  conceptCount?: number; // 4-8, default 6
  assets?: BrandAssets;
}

export interface RequirementAnalysis {
  title: string;
  mainObject: string;
  emotion: string;
  audience: string;
  goal: string;
  thumbnailStyle: Style;
  detectedNiche: Niche;
  contentType: string;
  competitionStyle: string;
  clickabilitySignals: string[];
  usedLLM: boolean; // false when the deterministic fallback analyzer was used
}

export interface ConceptBrief {
  id: string;
  headline: string;
  subheadline?: string;
  recommendedFont: FontName;
  visualDescription: string;
  styleNotes: string;
  colorPalette: string[]; // hex colors, from Color Engine psychology rules
  optimizedPrompt: string; // never the raw user prompt
}

export interface GeneratedThumbnail {
  id: string;
  conceptId: string;
  filePath: string; // absolute path to the generated PNG on disk
  width: number;
  height: number;
  providerUsed: string;
  prompt: string;
}

export interface ScoreBreakdown {
  composition: number;
  colorHarmony: number;
  subjectVisibility: number;
  facialExpression: number;
  textReadability: number;
  balance: number;
  emptySpace: number;
  emotionalImpact: number;
  contrast: number;
  objectPlacement: number;
  overall: number; // 0-100 weighted aggregate
  notes: string[]; // human-readable notes, incl. which metrics are heuristic stubs
}

export interface CTRPrediction {
  score: number; // 0-100, estimated click-through likelihood
  isEstimate: true; // always true; this is never a guarantee
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
}

export interface RankedThumbnail {
  thumbnail: GeneratedThumbnail;
  concept: ConceptBrief;
  scores: ScoreBreakdown;
  ctr: CTRPrediction;
  rank: number;
}

export interface ExportedFiles {
  png: string;
  jpg: string;
  webp: string;
}

export interface PipelineResult {
  runId: string;
  input: PipelineInput;
  analysis: RequirementAnalysis;
  concepts: ConceptBrief[];
  ranked: RankedThumbnail[];
  best: RankedThumbnail;
  exported: ExportedFiles;
  createdAt: string;
}

export type PipelineStage =
  | "requirement_analysis"
  | "prompt_optimization"
  | "image_generation"
  | "quality_scoring"
  | "ctr_prediction"
  | "selection"
  | "export"
  | "done"
  | "error";

export interface PipelineProgressEvent {
  stage: PipelineStage;
  message: string;
  progress: number; // 0-1
  data?: unknown;
}

export type RegenerationScope = "all" | "background" | "text" | "colors" | "composition";

// ---------------------------------------------------------------------------
// Platform: auth, users, projects, brand kit, credits, admin
// ---------------------------------------------------------------------------

export const USER_ROLES = ["user", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const OAUTH_PROVIDERS = ["google", "github"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatarUrl?: string;
  creditBalance: number;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  expiresIn: number; // seconds
}

export interface BrandKit {
  id: string;
  userId: string;
  name: string;
  logoUrl?: string;
  watermarkUrl?: string;
  brandColors: string[];
  preferredFont?: FontName;
  preferredStyle?: Style;
  createdAt: string;
  updatedAt: string;
}

export const PROJECT_STATUSES = ["queued", "running", "done", "error"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export interface Project {
  id: string;
  userId: string;
  title: string;
  status: ProjectStatus;
  input: PipelineInput;
  brandKitId?: string;
  runIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface GenerationRunSummary {
  id: string;
  projectId: string;
  jobId: string;
  status: ProjectStatus;
  bestThumbnailUrl?: string;
  ctrScore?: number;
  createdAt: string;
}

export interface CreditBalance {
  balance: number;
  totalEarned: number;
  totalSpent: number;
}

export const CREDIT_REASONS = ["generation", "batch_generation", "regeneration", "admin_grant", "signup_bonus"] as const;
export type CreditReason = (typeof CREDIT_REASONS)[number];

export interface CreditLedgerEntry {
  id: string;
  userId: string;
  amount: number; // positive = credit, negative = debit
  reason: CreditReason;
  note?: string;
  createdAt: string;
}

export interface UsageLogEntry {
  id: string;
  userId: string;
  action: string;
  metadata?: Record<string, unknown>;
  costUsd?: number;
  createdAt: string;
}

export interface PromptTemplate {
  id: string;
  name: string;
  stage: "requirement_analysis" | "prompt_optimization" | "ctr_prediction" | "chat";
  template: string;
  isActive: boolean;
  updatedAt: string;
}

export interface AdminCostSummary {
  totalGenerations: number;
  totalCreditsSpent: number;
  totalEstimatedCostUsd: number;
  byNiche: Record<string, number>;
  byDay: { date: string; generations: number; costUsd: number }[];
}

// ---------------------------------------------------------------------------
// Chat assistant
// ---------------------------------------------------------------------------

export const CHAT_ROLES = ["user", "assistant"] as const;
export type ChatRole = (typeof CHAT_ROLES)[number];

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ChatResponse {
  message: string;
  readyToGenerate: boolean;
  collected: Partial<PipelineInput>;
}
