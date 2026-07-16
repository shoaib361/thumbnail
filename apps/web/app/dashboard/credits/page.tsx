"use client";

import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Wallet } from "lucide-react";
import type { CreditBalance, CreditLedgerEntry } from "@thumbnail-ai/shared";
import { useAuth } from "@/lib/auth-context";

export default function CreditsPage() {
  const { authFetch } = useAuth();
  const [data, setData] = useState<{ balance: CreditBalance; ledger: CreditLedgerEntry[] } | null>(null);

  useEffect(() => {
    authFetch<{ balance: CreditBalance; ledger: CreditLedgerEntry[] }>("/api/credits").then(setData).catch(() => undefined);
  }, [authFetch]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Credits</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Each generation costs credits; batches and regenerations too.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-5">
          <Wallet size={16} className="mb-2 text-brand-500" />
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{data?.balance.balance ?? "—"}</p>
          <p className="text-xs text-slate-400">Balance</p>
        </div>
        <div className="card p-5">
          <ArrowUpRight size={16} className="mb-2 text-emerald-500" />
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{data?.balance.totalEarned ?? "—"}</p>
          <p className="text-xs text-slate-400">Total earned</p>
        </div>
        <div className="card p-5">
          <ArrowDownRight size={16} className="mb-2 text-rose-500" />
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{data?.balance.totalSpent ?? "—"}</p>
          <p className="text-xs text-slate-400">Total spent</p>
        </div>
      </div>

      <div className="card divide-y divide-slate-100 dark:divide-white/5">
        {data?.ledger.map((entry) => (
          <div key={entry.id} className="flex items-center justify-between p-3.5 text-sm">
            <div>
              <p className="font-medium capitalize text-slate-700 dark:text-slate-200">{entry.reason.replace(/_/g, " ")}</p>
              {entry.note && <p className="text-xs text-slate-400">{entry.note}</p>}
            </div>
            <span className={`font-semibold ${entry.amount > 0 ? "text-emerald-500" : "text-rose-500"}`}>
              {entry.amount > 0 ? "+" : ""}
              {entry.amount}
            </span>
          </div>
        ))}
        {data?.ledger.length === 0 && <p className="p-4 text-sm text-slate-400">No activity yet.</p>}
      </div>
    </div>
  );
}
