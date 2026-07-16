"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { History as HistoryIcon } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { API_URL } from "@/lib/api";
import { StatusBadge } from "@/components/status-badge";

interface HistoryItem {
  id: string;
  projectId: string;
  projectTitle: string;
  status: string;
  bestThumbnailUrl?: string;
  ctrScore?: number;
  createdAt: string;
}

export default function HistoryPage() {
  const { authFetch } = useAuth();
  const [items, setItems] = useState<HistoryItem[] | null>(null);

  useEffect(() => {
    authFetch<HistoryItem[]>("/api/projects/history").then(setItems).catch(() => setItems([]));
  }, [authFetch]);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">History</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Every generation run, most recent first.</p>
      </div>

      {items?.length === 0 && (
        <div className="card flex flex-col items-center gap-2 p-12 text-center text-slate-400">
          <HistoryIcon size={26} />
          <p className="text-sm">No generation history yet.</p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items?.map((item) => (
          <Link key={item.id} href={`/dashboard/projects/${item.projectId}`} className="card card-hover overflow-hidden">
            <div className="aspect-video bg-slate-100 dark:bg-black">
              {item.bestThumbnailUrl && (
                <img src={`${API_URL}/api/files/${item.bestThumbnailUrl}`} alt={item.projectTitle} className="h-full w-full object-cover" />
              )}
            </div>
            <div className="space-y-1.5 p-3">
              <p className="line-clamp-1 text-sm font-medium text-slate-900 dark:text-white">{item.projectTitle}</p>
              <div className="flex items-center justify-between">
                <StatusBadge status={item.status} />
                {item.ctrScore !== undefined && <span className="text-xs font-semibold text-emerald-500">{item.ctrScore}/100</span>}
              </div>
              <p className="text-[11px] text-slate-400">{new Date(item.createdAt).toLocaleString()}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
