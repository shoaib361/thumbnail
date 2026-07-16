"use client";

import { useEffect, useState } from "react";
import { Coins } from "lucide-react";
import type { User } from "@thumbnail-ai/shared";
import { useAuth } from "@/lib/auth-context";

export default function AdminUsersPage() {
  const { authFetch } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [grantAmount, setGrantAmount] = useState<Record<string, string>>({});

  function load() {
    authFetch<{ users: User[]; total: number }>("/api/admin/users?take=100").then((d) => {
      setUsers(d.users);
      setTotal(d.total);
    });
  }
  useEffect(load, [authFetch]);

  async function grant(userId: string) {
    const amount = Number(grantAmount[userId] ?? 0);
    if (!amount) return;
    await authFetch(`/api/admin/users/${userId}/credits`, { method: "POST", body: { amount, note: "Admin grant" } });
    setGrantAmount((g) => ({ ...g, [userId]: "" }));
    load();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Users</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">{total} registered users</p>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-400 dark:border-white/5">
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Role</th>
              <th className="p-3">Credits</th>
              <th className="p-3">Joined</th>
              <th className="p-3">Grant credits</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-slate-50 last:border-0 dark:border-white/5">
                <td className="p-3 font-medium text-slate-800 dark:text-slate-100">{u.name}</td>
                <td className="p-3 text-slate-500 dark:text-slate-400">{u.email}</td>
                <td className="p-3 capitalize text-slate-500 dark:text-slate-400">{u.role}</td>
                <td className="p-3 text-slate-700 dark:text-slate-200">{u.creditBalance}</td>
                <td className="p-3 text-slate-400">{new Date(u.createdAt).toLocaleDateString()}</td>
                <td className="p-3">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      className="input-base w-20 py-1"
                      value={grantAmount[u.id] ?? ""}
                      onChange={(e) => setGrantAmount((g) => ({ ...g, [u.id]: e.target.value }))}
                    />
                    <button onClick={() => grant(u.id)} className="btn-secondary py-1 text-xs">
                      <Coins size={12} /> Grant
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
