"use client";

import { useAuth } from "@/lib/auth-context";

export default function SettingsPage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Your account details.</p>
      </div>

      <div className="card space-y-4 p-5">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-500/15 text-lg font-bold text-brand-600 dark:text-brand-300">
            {(user?.name ?? "?").slice(0, 1).toUpperCase()}
          </span>
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">{user?.name}</p>
            <p className="text-sm text-slate-400">{user?.email}</p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-sm dark:border-white/5">
          <div>
            <dt className="text-slate-400">Role</dt>
            <dd className="capitalize text-slate-700 dark:text-slate-200">{user?.role}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Credit balance</dt>
            <dd className="text-slate-700 dark:text-slate-200">{user?.creditBalance}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Member since</dt>
            <dd className="text-slate-700 dark:text-slate-200">{user ? new Date(user.createdAt).toLocaleDateString() : "—"}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
