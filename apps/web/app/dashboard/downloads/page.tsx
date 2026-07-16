"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { exportedFileUrl, API_URL } from "@/lib/api";

interface HistoryItem {
  id: string;
  projectTitle: string;
  status: string;
  bestThumbnailUrl?: string;
  createdAt: string;
}

export default function DownloadsPage() {
  const { authFetch } = useAuth();
  const [items, setItems] = useState<HistoryItem[]>([]);

  useEffect(() => {
    authFetch<HistoryItem[]>("/api/projects/history").then((data) => setItems(data.filter((d) => d.status === "done" && d.bestThumbnailUrl))).catch(() => undefined);
  }, [authFetch]);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Downloads</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Export any past winning thumbnail as PNG, JPG, or WebP.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const pipelineRunId = item.bestThumbnailUrl!.split("/")[0];
          return (
            <div key={item.id} className="card overflow-hidden">
              <div className="aspect-video bg-slate-100 dark:bg-black">
                <img src={`${API_URL}/api/files/${item.bestThumbnailUrl}`} alt={item.projectTitle} className="h-full w-full object-cover" />
              </div>
              <div className="space-y-2 p-3">
                <p className="line-clamp-1 text-sm font-medium text-slate-900 dark:text-white">{item.projectTitle}</p>
                <div className="flex gap-2">
                  {(["png", "jpg", "webp"] as const).map((ext) => (
                    <a key={ext} href={exportedFileUrl(pipelineRunId, `best.${ext}`)} download className="btn-secondary flex-1 py-1.5 text-[11px] uppercase">
                      <Download size={11} /> {ext}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
        {items.length === 0 && <p className="text-sm text-slate-400">Nothing to download yet.</p>}
      </div>
    </div>
  );
}
