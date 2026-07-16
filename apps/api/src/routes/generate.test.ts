import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";

const app = createApp();

async function waitForResult(jobId: string, timeoutMs = 30_000): Promise<request.Response> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await request(app).get(`/api/generate/${jobId}/result`);
    if (res.status !== 202) return res;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for job ${jobId} to finish`);
}

describe("GET /health", () => {
  it("reports ok and feature-flag status", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body).toHaveProperty("db");
    expect(res.body).toHaveProperty("queue");
  });
});

describe("POST /api/generate (zero-config: mock provider, no DB/queue)", () => {
  it(
    "runs the full pipeline end-to-end and returns a ranked, exported result",
    async () => {
      const start = await request(app)
        .post("/api/generate")
        .field("title", "How I Built a $10k/mo SaaS in 30 Days")
        .field("style", "Modern")
        .field("conceptCount", "4");

      expect(start.status).toBe(202);
      expect(start.body.jobId).toBeTruthy();

      const result = await waitForResult(start.body.jobId);
      expect(result.status).toBe(200);
      expect(result.body.ranked).toHaveLength(4);
      expect(result.body.best).toBeDefined();
      expect(result.body.best.rank).toBe(1);
      expect(result.body.exported.png).toBeTruthy();
      expect(result.body.exported.jpg).toBeTruthy();
      expect(result.body.exported.webp).toBeTruthy();

      // Ranked order must be non-increasing by CTR score (selector contract).
      const scores = result.body.ranked.map((r: { ctr: { score: number } }) => r.ctr.score);
      for (let i = 1; i < scores.length; i++) {
        expect(scores[i]).toBeLessThanOrEqual(scores[i - 1]);
      }
    },
    35_000,
  );

  it("rejects a request with a title that's too short", async () => {
    const res = await request(app).post("/api/generate").field("title", "hi").field("style", "Modern");
    expect(res.status).toBe(400);
  });
});
