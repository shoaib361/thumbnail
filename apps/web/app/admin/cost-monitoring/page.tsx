"use client";

import { useEffect, useState } from "react";
import { DollarSign, Layers, TrendingUp } from "lucide-react";
import type { AdminCostSummary } from "@thumbnail-ai/shared";
import { useAuth } from "@/lib/auth-context";

export default function CostMonitoringPage() {
  const { authFetch } = useAuth();
  const [summary, setSummary] = useState<AdminCostSummary | null>(null);

  useEffect(() => {
    authFetch<AdminCostSummary>("/api/admin/cost-summary").then(setSummary).catch(() => undefined);
  }, [authFetch]);

  const maxDay = Math.max(1, ...(summary?.byDay.map((d) => d.generations) ?? [1]));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Cost monitoring</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Platform-wide generation volume and spend.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-5">
          <Layers size={16} className="mb-2 text-brand-500" />
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{summary?.totalGenerations ?? "—"}</p>
          <p className="text-xs text-slate-400">Total generations</p>
        </div>
        <div className="card p-5">
          <TrendingUp size={16} className="mb-2 text-amber-500" />
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{summary?.totalCreditsSpent ?? "—"}</p>
          <p className="text-xs text-slate-400">Credits spent</p>
        </div>
        <div className="card p-5">
          <DollarSign size={16} className="mb-2 text-emerald-500" />
          <p className="text-2xl font-bold text-slate-900 dark:text-white">${(summary?.totalEstimatedCostUsd ?? 0).toFixed(2)}</p>
          <p className="text-xs text-slate-400">Estimated API cost</p>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="mb-4 font-display text-sm font-semibold text-slate-900 dark:text-white">Generations by day</h2>
        <div className="flex h-32 items-end gap-1.5">
          {summary?.byDay.map((d) => (
            <div key={d.date} className="group relative flex-1">
              <div className="rounded-t bg-brand-500/70 transition group-hover:bg-brand-500" style={{ height: `${(d.generations / maxDay) * 100}%`, minHeight: 4 }} />
              <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-1.5 py-0.5 text-[10px] text-white opacity-0 group-hover:opacity-100">
                {d.date}: {d.generations}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="card p-5">
        <h2 className="mb-3 font-display text-sm font-semibold text-slate-900 dark:text-white">By niche</h2>
        <div className="space-y-2">
          {summary && Object.entries(summary.byNiche).map(([niche, count]) => (
            <div key={niche} className="flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-300">{niche}</span>
              <span className="font-semibold text-slate-800 dark:text-slate-100">{count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
