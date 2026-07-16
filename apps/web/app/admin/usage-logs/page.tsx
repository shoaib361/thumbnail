"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";

interface UsageLog {
  id: string;
  userEmail: string;
  action: string;
  metadata?: Record<string, unknown>;
  costUsd?: number;
  createdAt: string;
}

export default function AdminUsageLogsPage() {
  const { authFetch } = useAuth();
  const [logs, setLogs] = useState<UsageLog[]>([]);

  useEffect(() => {
    authFetch<UsageLog[]>("/api/admin/usage-logs?take=100").then(setLogs).catch(() => undefined);
  }, [authFetch]);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Usage logs</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Every billable action across all users.</p>
      </div>

      <div className="card divide-y divide-slate-100 dark:divide-white/5">
        {logs.map((log) => (
          <div key={log.id} className="flex items-center justify-between p-3.5 text-sm">
            <div>
              <p className="font-medium capitalize text-slate-800 dark:text-slate-100">
                {log.action.replace(/_/g, " ")} <span className="font-normal text-slate-400">— {log.userEmail}</span>
              </p>
              {log.metadata && <p className="text-xs text-slate-400">{JSON.stringify(log.metadata)}</p>}
            </div>
            <span className="text-xs text-slate-400">{new Date(log.createdAt).toLocaleString()}</span>
          </div>
        ))}
        {logs.length === 0 && <p className="p-4 text-sm text-slate-400">No usage yet.</p>}
      </div>
    </div>
  );
}
