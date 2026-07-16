import "dotenv/config";
import path from "node:path";

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  outputDir: path.resolve(process.cwd(), process.env.OUTPUT_DIR ?? "./output"),
  uploadsDir: path.resolve(process.cwd(), "./uploads"),

  anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? "",
  anthropicModel: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5",

  imageProvider: (process.env.IMAGE_PROVIDER ?? "mock") as
    | "mock"
    | "replicate-flux"
    | "stability-sdxl"
    | "comfyui",
  replicateApiToken: process.env.REPLICATE_API_TOKEN ?? "",
  stabilityApiKey: process.env.STABILITY_API_KEY ?? "",
  falKey: process.env.FAL_KEY ?? "",

  // --- ComfyUI (self-hosted Flux) ---
  comfyuiUrl: process.env.COMFYUI_URL ?? "http://127.0.0.1:8188",
  // Single-file fp8 checkpoint (~17GB, ComfyUI/models/checkpoints/) — the smallest
  // official Flux Schnell distribution, picked for low-RAM/CPU-only machines.
  comfyuiCheckpointName: process.env.COMFYUI_CHECKPOINT_NAME ?? "flux1-schnell-fp8.safetensors",
  comfyuiSampler: process.env.COMFYUI_SAMPLER ?? "euler",
  comfyuiScheduler: process.env.COMFYUI_SCHEDULER ?? "simple",
  comfyuiSteps: Number(process.env.COMFYUI_STEPS ?? 4),
  comfyuiGuidance: Number(process.env.COMFYUI_GUIDANCE ?? 3.5),
  // CPU-only/low-RAM inference can take a very long time per image.
  comfyuiTimeoutMs: Number(process.env.COMFYUI_TIMEOUT_MS ?? 20 * 60_000),

  // Must NOT be "*" — cookie-based auth (credentials: true, see app.ts) requires
  // an explicit origin per the CORS spec, or browsers silently reject the response.
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:3000",
  debug: bool(process.env.DEBUG, false),

  // --- Database ---
  databaseUrl: process.env.DATABASE_URL ?? "",

  // --- Auth ---
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? "dev-insecure-access-secret-change-me",
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET ?? "dev-insecure-refresh-secret-change-me",
  accessTokenTtlSec: Number(process.env.ACCESS_TOKEN_TTL_SEC ?? 15 * 60),
  refreshTokenTtlSec: Number(process.env.REFRESH_TOKEN_TTL_SEC ?? 30 * 24 * 60 * 60),
  cookieDomain: process.env.COOKIE_DOMAIN ?? undefined,
  cookieSecure: bool(process.env.COOKIE_SECURE, false),

  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  googleCallbackUrl: process.env.GOOGLE_CALLBACK_URL ?? "http://localhost:4000/api/auth/google/callback",

  githubClientId: process.env.GITHUB_CLIENT_ID ?? "",
  githubClientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
  githubCallbackUrl: process.env.GITHUB_CALLBACK_URL ?? "http://localhost:4000/api/auth/github/callback",

  webAppUrl: process.env.WEB_APP_URL ?? "http://localhost:3000",

  signupBonusCredits: Number(process.env.SIGNUP_BONUS_CREDITS ?? 20),
  generationCreditCost: Number(process.env.GENERATION_CREDIT_COST ?? 1),

  // --- Redis / Queue ---
  redisUrl: process.env.REDIS_URL ?? "",

  // --- Storage ---
  storageDriver: (process.env.STORAGE_DRIVER ?? "local") as "local" | "s3",
  s3Endpoint: process.env.S3_ENDPOINT ?? "",
  s3Region: process.env.S3_REGION ?? "us-east-1",
  s3Bucket: process.env.S3_BUCKET ?? "thumbnails",
  s3AccessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
  s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
  s3ForcePathStyle: bool(process.env.S3_FORCE_PATH_STYLE, true),
  s3PublicBaseUrl: process.env.S3_PUBLIC_BASE_URL ?? "",

  // --- Python CV microservice ---
  cvServiceUrl: process.env.CV_SERVICE_URL ?? "",

  // --- Rate limiting ---
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60_000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX ?? 100),
};

/** True when a real LLM (Anthropic) is configured; false triggers the deterministic fallback. */
export const hasLLM = () => Boolean(env.anthropicApiKey);

/** True when Postgres is configured; false keeps the API running with in-memory job state only. */
export const hasDB = () => Boolean(env.databaseUrl);

/** True when Redis is configured; false runs the pipeline in-process instead of via a queue worker. */
export const hasQueue = () => Boolean(env.redisUrl);

/** True when the Python CV microservice is configured; false falls back to heuristic scoring/no-op enhancement. */
export const hasCVService = () => Boolean(env.cvServiceUrl);

/** True when S3-compatible storage is configured. */
export const hasS3 = () => env.storageDriver === "s3" && Boolean(env.s3AccessKeyId && env.s3SecretAccessKey);
