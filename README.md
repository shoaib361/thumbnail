# AI Thumbnail Designer — SaaS

A production-oriented AI system that thinks like a professional YouTube thumbnail
designer: it analyzes a video brief, writes several distinct creative concepts,
generates a thumbnail for each, scores them on real image-processing metrics,
estimates click-through likelihood, picks the best one, enhances it, and exports
PNG/JPG/WebP — wrapped in a full SaaS shell: auth, persistence, a background job
queue, S3-compatible storage, brand kits, credits, batch generation, an AI chat
assistant, a regeneration engine, a real computer-vision microservice, an admin
panel, and a Tailwind dashboard.

## Architecture

```mermaid
flowchart TB
    subgraph Client
      WEB[Next.js dashboard<br/>Tailwind, dark mode]
    end

    subgraph API[Node.js / Express API]
      AUTH[Auth: JWT + Google/GitHub OAuth]
      ROUTES[REST routes<br/>generate · projects · brand-kit · credits · chat · admin]
      AGENT[LangGraph pipeline]
    end

    subgraph Pipeline[LangGraph orchestration]
      RA[Requirement Analyzer] --> PO[Prompt Optimizer]
      PO --> IG[Image Generator]
      IG --> FE[Face Enhancement]
      FE --> BE[Background Engine]
      BE --> QS[Quality Scorer]
      QS --> CTR[CTR Predictor]
      CTR --> SEL[Selector]
      SEL --> EXP[Export PNG/JPG/WebP]
    end

    CV[Python CV microservice<br/>FastAPI + OpenCV + rembg + EasyOCR]
    WORKER[BullMQ worker process]
    QUEUE[(Redis / BullMQ)]
    DB[(PostgreSQL via Prisma)]
    S3[(S3-compatible storage / MinIO)]

    WEB -->|fetch + SSE| ROUTES
    ROUTES --> AUTH
    ROUTES -->|enqueue job| QUEUE
    QUEUE --> WORKER
    WORKER --> AGENT
    AGENT --> Pipeline
    FE -.HTTP.-> CV
    BE -.HTTP.-> CV
    QS -.HTTP.-> CV
    ROUTES --> DB
    WORKER --> DB
    WORKER --> S3
    ROUTES --> S3
```

Each pipeline stage is an isolated LangGraph node operating over one shared, typed
`PipelineState` (`apps/api/src/agent/state.ts` / `graph.ts`), so further modules can
be inserted as new nodes or conditional edges without rewriting the stages around
them. Everything downstream of the pipeline — persistence, storage, the CV
service — is feature-flagged behind an env var (`DATABASE_URL`, `REDIS_URL`,
`CV_SERVICE_URL`, `STORAGE_DRIVER=s3`) with the same guard-function convention
(`hasDB()`, `hasQueue()`, `hasCVService()`, `hasS3()` in `apps/api/src/config/env.ts`),
mirroring the original `hasLLM()` pattern: **the whole stack runs with zero external
services**, and each piece upgrades independently the moment its env var is set.

### Database schema (ERD)

```mermaid
erDiagram
    User ||--o{ OAuthAccount : has
    User ||--o{ Project : owns
    User ||--o{ BrandKit : owns
    User ||--o{ CreditLedgerEntry : has
    User ||--o{ UsageLogEntry : has
    BrandKit ||--o{ Project : "used by"
    Project ||--o{ GenerationRun : has
    GenerationRun ||--o{ Thumbnail : produces

    User {
      string id PK
      string email
      string passwordHash
      string role
    }
    Project {
      string id PK
      string userId FK
      string status
      json input
    }
    GenerationRun {
      string id PK
      string projectId FK
      string jobId
      string status
      json resultJson
    }
    Thumbnail {
      string id PK
      string generationRunId FK
      string storageKey
      int rank
      float overallScore
      float ctrScore
    }
    CreditLedgerEntry {
      string id PK
      string userId FK
      int amount
      string reason
    }
```

### Generate request sequence

```mermaid
sequenceDiagram
    participant U as Browser
    participant API as Express API
    participant Q as BullMQ Queue
    participant W as Worker
    participant CV as CV service
    participant DB as Postgres

    U->>API: POST /api/generate (multipart + Bearer token)
    API->>DB: debit credits, create Project
    API->>Q: enqueue job
    API-->>U: 202 { jobId }
    U->>API: GET /api/generate/:jobId/events (SSE)
    Q->>W: deliver job
    W->>W: run LangGraph pipeline
    W->>CV: face enhancement / background engine (optional)
    W-->>Q: progress events
    Q-->>API: relay via QueueEvents
    API-->>U: SSE progress frames
    W->>DB: persist GenerationRun + Thumbnails
    W-->>Q: job completed (result)
    API-->>U: SSE "done" with full result
```

### Monorepo layout

```
apps/
  api/                    Node + TypeScript + Express backend
    prisma/schema.prisma  Database schema
    src/
      agent/              LangGraph state + graph wiring (the orchestrator)
      modules/
        requirementAnalyzer/  promptOptimizer/  colorEngine/  textEngine/
        imageGenerator/       providers/{mock,replicateFlux,stabilitySDXL}.ts
        faceEnhancement/      backgroundEngine/     (real CV via cv-service, no-op otherwise)
        qualityScorer/        ctrPredictor/         selector/     exporter/
        chatAssistant/        auth/ (password, jwt, passport strategies, middleware)
        cvService/             client for the Python microservice
      db/
        client.ts            Prisma client singleton
        repositories/        Repository pattern: user, project, brandKit, credit, usageLog, admin
      storage/               Storage interface + LocalStorage + S3Storage
      queue/                 BullMQ queue + worker + Redis-backed progress bridge
      routes/                auth, generate, regenerate, projects, brand-kit, credits, chat, admin
      middleware/            logger (pino), rate limiting, error handler
      app.ts / server.ts     Express app factory (testable) + entrypoint
  web/                    Next.js 14 (App Router) + Tailwind CSS dashboard
    app/
      page.tsx              Marketing landing page
      login/ signup/ auth/callback/
      dashboard/            Overview, Projects, History, Batch, Brand Kit, Credits, Analytics, Downloads, Settings
      admin/                Users, Usage logs, Cost monitoring, AI settings, Prompt templates
    components/             Sidebar, Topbar, ChatWidget, ThumbnailCard, DropzoneUpload, ...
    lib/                    api.ts (fetch wrapper), auth-context.tsx
  cv-service/             Python FastAPI microservice (Pillow, OpenCV, rembg, EasyOCR)
packages/
  shared/                 Shared TypeScript types — the contract between api and web
```

## Design decisions worth knowing about

- **Everything works with zero external services.** No `ANTHROPIC_API_KEY` →
  deterministic requirement analysis/prompt writing/chat. No `DATABASE_URL` → auth,
  projects, brand kit, credits, and admin all cleanly return `503`, but anonymous
  thumbnail generation still works exactly like phase 1. No `REDIS_URL` → generation
  runs in-process instead of via a queue worker. No `CV_SERVICE_URL` → face
  enhancement/background engine no-op and quality scoring uses the original
  heuristic proxies. `STORAGE_DRIVER=local` (default) → files serve from disk via
  `/api/files/...`, same as phase 1.
- **Image generation and CV enhancement are provider-agnostic by design.**
  `ImageProvider` and `Storage` are both one-purpose interfaces; swapping providers
  never touches calling code.
- **Quality Scorer metrics are real, not fake**, computed from actual pixel data
  (`sharp` + hand-rolled edge-detection/color clustering). `subjectVisibility` and
  `facialExpression` upgrade to real face/saliency detection the moment
  `CV_SERVICE_URL` is set (see `apps/cv-service/app/main.py` for exactly what's
  genuinely real CV there vs. a documented simplification); otherwise they stay
  clearly-labeled heuristic proxies.
- **CTR predictions are always labeled estimates** — `CTRPrediction.isEstimate` is
  always `true`, surfaced in the UI as "Estimate only — not a guarantee."
- **Regeneration Engine** re-runs the full LangGraph pipeline (not a partial
  re-entry) but scopes it with an explicit instruction the Prompt Optimizer folds
  into every concept, so "regenerate background only" concretely varies only the
  background across the new concepts while the rest of the brief stays pinned. See
  `apps/api/src/routes/regenerate.ts` for the reasoning.
- **LangGraph.js is the orchestrator**, per the spec's "LangGraph or an equivalent
  framework" allowance — each stage is an isolated node so future modules can be
  inserted without touching the stages around them.
- **Repository pattern** for all database access (`apps/api/src/db/repositories/*`)
  keeps route handlers thin and Prisma usage in one place per entity.

## Getting started

### Option A — zero config (no Docker, no Postgres/Redis)

```bash
npm install
cp .env.example apps/api/.env                     # optional: add ANTHROPIC_API_KEY for real LLM reasoning
cp apps/web/.env.local.example apps/web/.env.local

npm run pipeline:demo     # quick smoke test — runs the pipeline once, no server needed
npm run dev:api           # terminal 1 — API on http://localhost:4000
npm run dev:web           # terminal 2 — UI on http://localhost:3000
```

With nothing else configured, the mock image provider and deterministic analyzers
run the whole pipeline with no external calls — good for verifying the plumbing.
Auth/persistence/admin/brand-kit routes return `503` until `DATABASE_URL` is set;
the core "generate a thumbnail" flow on the landing page's public form still works.

### Option B — full stack via Docker Compose

```bash
cp .env.example apps/api/.env    # set ANTHROPIC_API_KEY / IMAGE_PROVIDER if you have real API keys
docker compose up --build
```

This brings up Postgres, Redis, MinIO (S3-compatible storage, auto-bucketed), the
Python CV service, the API, a separate BullMQ worker process, and the web app —
`http://localhost:3000` for the app, `http://localhost:9001` for the MinIO console
(`thumbnail_ai` / `thumbnail_ai_secret`). Prisma migrations run automatically on API
container start (`prisma migrate deploy`).

For local (non-Docker) Postgres/Redis, run `npm run db:migrate --workspace=apps/api`
once `DATABASE_URL` is set to create the schema.

### Running the Python CV service standalone

See [apps/cv-service/README.md](apps/cv-service/README.md) — it runs independently
of Docker with a plain `pip install -r requirements.txt && uvicorn app.main:app`.

## Environment variables

See [.env.example](.env.example) for the full, commented list (LLM, image provider,
database, auth/OAuth, queue, storage, CV service, rate limiting). Every section is
optional and independently feature-flagged as described above.

## Testing

```bash
npm run test --workspace=apps/api   # Vitest: unit tests (colorEngine, textEngine,
                                     # quality-scorer vision math, selector ranking,
                                     # JWT/password auth) + a real integration test
                                     # that runs the full pipeline through the
                                     # actual Express app (mock provider, no DB/queue)
```

CI (`.github/workflows/ci.yml`) runs typecheck + these tests + both production
builds + a CV-service Python compile check + Docker image builds for all three
services on every push/PR.

## Security notes

- Passwords hashed with bcrypt (12 rounds); JWT access tokens are short-lived
  (15 min default) and Bearer-only; refresh tokens are httpOnly, `SameSite`-scoped
  cookies restricted to `/api/auth`.
- All mutating routes validate input with `zod`; file uploads are size-limited
  (15 MB) via `multer`.
- `express-rate-limit` on all routes (tighter on `/api/auth`).
- CORS requires an explicit origin (never `*`) because auth uses credentialed
  cookies — see the comment in `apps/api/src/config/env.ts`.
- Admin routes are gated by a `requireAdmin` middleware checking the JWT's `role`
  claim, never a client-supplied value.

## Roadmap

The full original spec is implemented end-to-end. The next slice worth adding is a
trained multi-class object detector (YOLOv8n or similar) in the CV service, to
upgrade `/detect-objects` from face+saliency detection to the full spec'd object
list (laptop, car, phone, house, game controller, microphone, monitor, charts) —
deferred because it needs downloadable model weights this environment couldn't
guarantee network access to; the endpoint shape is already what it would plug into.
