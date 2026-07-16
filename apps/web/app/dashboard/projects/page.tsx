"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FolderKanban } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { StatusBadge } from "@/components/status-badge";

interface ProjectListItem {
  id: string;
  title: string;
  status: string;
  latestRunId?: string;
  createdAt: string;
  updatedAt: string;
}

export default function ProjectsPage() {
  const { authFetch } = useAuth();
  const [projects, setProjects] = useState<ProjectListItem[] | null>(null);

  useEffect(() => {
    authFetch<ProjectListItem[]>("/api/projects").then(setProjects).catch(() => setProjects([]));
  }, [authFetch]);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Projects</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Every brief you've generated thumbnails for.</p>
        </div>
        <Link href="/dashboard" className="btn-primary text-sm">
          New project
        </Link>
      </div>

      {projects === null && <p className="text-sm text-slate-400">Loading…</p>}

      {projects?.length === 0 && (
        <div className="card flex flex-col items-center gap-2 p-12 text-center text-slate-400">
          <FolderKanban size={26} />
          <p className="text-sm">No projects yet — generate your first thumbnail to see it here.</p>
        </div>
      )}

      <div className="space-y-2">
        {projects?.map((p) => (
          <Link
            key={p.id}
            href={`/dashboard/projects/${p.id}`}
            className="card card-hover flex items-center justify-between p-4"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{p.title}</p>
              <p className="text-xs text-slate-400">Updated {new Date(p.updatedAt).toLocaleString()}</p>
            </div>
            <StatusBadge status={p.status} />
          </Link>
        ))}
      </div>
    </div>
  );
}
