import type { RankedThumbnail } from "@thumbnail-ai/shared";
import { Crown, Download } from "lucide-react";
import { exportedFileUrl, fileUrl } from "@/lib/api";
import { ScoreBar } from "./progress-bar";

const SCORE_KEYS = [
  ["composition", "Composition"],
  ["colorHarmony", "Color harmony"],
  ["contrast", "Contrast"],
  ["textReadability", "Readability"],
  ["balance", "Balance"],
  ["emotionalImpact", "Emotion"],
] as const;

export function ThumbnailCard({ runId, entry }: { runId: string; entry: RankedThumbnail }) {
  const isBest = entry.rank === 1;
  return (
    <div
      className={`card overflow-hidden transition hover:shadow-md animate-slide-up ${
        isBest ? "ring-2 ring-emerald-500/60" : ""
      }`}
    >
      <div className="relative aspect-video w-full overflow-hidden bg-slate-100 dark:bg-black">
        <img
          src={fileUrl(runId, `${entry.thumbnail.id}.png`)}
          alt={entry.concept.headline}
          className="h-full w-full object-cover"
        />
        <span
          className={`badge absolute left-2 top-2 ${
            isBest ? "bg-emerald-500 text-white" : "bg-black/60 text-white backdrop-blur"
          }`}
        >
          {isBest ? (
            <>
              <Crown size={12} /> Best pick
            </>
          ) : (
            `#${entry.rank}`
          )}
        </span>
      </div>

      <div className="space-y-3 p-4">
        <p className="line-clamp-2 text-sm font-semibold text-slate-900 dark:text-white">{entry.concept.headline}</p>

        <div className="space-y-1.5">
          {SCORE_KEYS.map(([key, label]) => (
            <ScoreBar key={key} label={label} value={entry.scores[key]} />
          ))}
        </div>

        <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-white/[0.04]">
          <span className="text-xs text-slate-500 dark:text-slate-400">Est. CTR</span>
          <span className="font-display text-lg font-bold text-emerald-500">{entry.ctr.score}<span className="text-xs text-slate-400">/100</span></span>
        </div>
        <p className="text-[10px] text-slate-400">Estimate only — not a guarantee of real-world performance.</p>

        {isBest && (
          <div className="flex gap-2 pt-1">
            {(["png", "jpg", "webp"] as const).map((ext) => (
              <a
                key={ext}
                href={exportedFileUrl(runId, `best.${ext}`)}
                download
                className="btn-secondary flex-1 py-1.5 text-xs uppercase"
              >
                <Download size={12} /> {ext}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
