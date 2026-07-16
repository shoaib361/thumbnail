import { runPipeline } from "../agent/run.js";

/**
 * Standalone CLI demo: runs the full pipeline against a sample brief and
 * prints the ranked results. Useful for verifying the pipeline works without
 * needing the API/web layers running. Run with: npm run pipeline:demo
 */
async function main() {
  const result = await runPipeline(
    {
      title: "I Tried Living On $1 A Day For A Week",
      description: "Extreme budget challenge, testing how far $1/day can go for food and essentials.",
      style: "MrBeast",
      conceptCount: 4,
    },
    {
      onProgress: (e) => console.log(`[${e.stage}] ${(e.progress * 100).toFixed(0)}% - ${e.message}`),
    },
  );

  console.log("\n=== PIPELINE RESULT ===");
  console.log("Run ID:", result.runId);
  console.log("Detected niche:", result.analysis.detectedNiche, "| used LLM:", result.analysis.usedLLM);
  console.log("\nRanked concepts:");
  for (const r of result.ranked) {
    console.log(
      `  #${r.rank} "${r.concept.headline}" — overall ${r.scores.overall}/100, est. CTR ${r.ctr.score}/100 -> ${r.thumbnail.filePath}`,
    );
  }
  console.log("\nBest thumbnail exported to:");
  console.log(" ", result.exported.png);
  console.log(" ", result.exported.jpg);
  console.log(" ", result.exported.webp);
}

main().catch((err) => {
  console.error("Demo failed:", err);
  process.exit(1);
});
