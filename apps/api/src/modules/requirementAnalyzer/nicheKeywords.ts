import type { Niche } from "@thumbnail-ai/shared";
import { NICHES } from "@thumbnail-ai/shared";

/** Keyword lists used by the deterministic fallback niche detector (no-LLM mode). */
export const NICHE_KEYWORDS: Record<Niche, string[]> = {
  Gaming: ["game", "gaming", "gameplay", "fps", "rpg", "console", "playstation", "xbox", "steam", "esports"],
  Tech: ["tech", "technology", "review", "smartphone", "laptop", "gadget", "software", "app", "device"],
  Finance: ["finance", "money", "invest", "investing", "stock", "budget", "saving", "wealth", "income"],
  Business: ["business", "startup", "entrepreneur", "marketing", "sales", "company", "ceo"],
  Education: ["learn", "tutorial", "course", "how to", "explained", "lesson", "study", "guide"],
  Vlog: ["vlog", "day in my life", "my life", "morning routine", "travel diary"],
  Documentary: ["documentary", "history", "true story", "investigation", "expose"],
  AI: ["ai", "artificial intelligence", "chatgpt", "machine learning", "llm", "neural"],
  Crypto: ["crypto", "bitcoin", "ethereum", "blockchain", "nft", "web3", "altcoin"],
  Motivation: ["motivation", "mindset", "discipline", "success", "inspire", "self improvement"],
  Podcast: ["podcast", "interview", "conversation", "episode"],
  Health: ["health", "fitness", "workout", "diet", "nutrition", "wellness", "gym"],
  "Real Estate": ["real estate", "property", "house", "home buying", "realtor", "mortgage"],
};

export function detectNicheFromText(text: string): Niche {
  const lower = text.toLowerCase();
  let best: Niche = "Education";
  let bestScore = 0;
  for (const niche of NICHES) {
    const score = NICHE_KEYWORDS[niche].reduce(
      (acc, kw) => acc + (lower.includes(kw) ? 1 : 0),
      0,
    );
    if (score > bestScore) {
      bestScore = score;
      best = niche;
    }
  }
  return best;
}
