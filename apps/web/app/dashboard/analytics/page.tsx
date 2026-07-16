"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3, TrendingUp } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

interface HistoryItem {
  id: string;
  status: string;
  ctrScore?: number;
  createdAt: string;
}

export default function AnalyticsPage() {
  const { authFetch } = useAuth();
  const [items, setItems] = useState<HistoryItem[]>([]);

  useEffect(() => {
    authFetch<HistoryItem[]>("/api/projects/history").then(setItems).catch(() => undefined);
  }, [authFetch]);

  const stats = useMemo(() => {
    const done = items.filter((i) => i.status === "done");
    const withCtr = done.filter((i) => i.ctrScore !== undefined);
    const avgCtr = withCtr.length ? withCtr.reduce((s, i) => s + (i.ctrScore ?? 0), 0) / withCtr.length : 0;
    const byDay = new Map<string, number>();
    for (const item of items) {
      const day = item.createdAt.slice(0, 10);
      byDay.set(day, (byDay.get(day) ?? 0) + 1);
    }
    return { total: items.length, done: done.length, avgCtr: Math.round(avgCtr), byDay: [...byDay.entries()].sort() };
  }, [items]);

  const maxCount = Math.max(1, ...stats.byDay.map(([, c]) => c));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Analytics</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Your generation activity and estimated performance.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-5">
          <BarChart3 size={16} className="mb-2 text-brand-500" />
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.total}</p>
          <p className="text-xs text-slate-400">Total generations</p>
        </div>
        <div className="card p-5">
          <TrendingUp size={16} className="mb-2 text-emerald-500" />
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.avgCtr}</p>
          <p className="text-xs text-slate-400">Avg. estimated CTR</p>
        </div>
        <div className="card p-5">
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.done}</p>
          <p className="text-xs text-slate-400">Completed runs</p>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="mb-4 font-display text-sm font-semibold text-slate-900 dark:text-white">Generations over time</h2>
        <div className="flex h-32 items-end gap-1.5">
          {stats.byDay.map(([day, count]) => (
            <div key={day} className="group relative flex-1">
              <div
                className="rounded-t bg-brand-500/70 transition group-hover:bg-brand-500"
                style={{ height: `${(count / maxCount) * 100}%`, minHeight: 4 }}
              />
              <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-1.5 py-0.5 text-[10px] text-white opacity-0 group-hover:opacity-100">
                {day}: {count}
              </span>
            </div>
          ))}
          {stats.byDay.length === 0 && <p className="text-sm text-slate-400">No data yet.</p>}
        </div>
      </div>
    </div>
  );
}
