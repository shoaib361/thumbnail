"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import type { PipelineResult, RegenerationScope } from "@thumbnail-ai/shared";
import { useAuth } from "@/lib/auth-context";
import { StatusBadge } from "@/components/status-badge";
import { ThumbnailCard } from "@/components/thumbnail-card";

interface RunDetail {
  id: string;
  jobId: string;
  status: string;
  result?: PipelineResult;
  errorMessage?: string;
  createdAt: string;
}

interface ProjectDetail {
  id: string;
  title: string;
  status: string;
  runs: RunDetail[];
}

const SCOPES: { value: RegenerationScope; label: string }[] = [
  { value: "all", label: "Everything" },
  { value: "background", label: "Background only" },
  { value: "text", label: "Text only" },
  { value: "colors", label: "Colors only" },
  { value: "composition", label: "Composition only" },
];

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { authFetch } = useAuth();
  const router = useRouter();
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [scope, setScope] = useState<RegenerationScope>("all");

  async function load() {
    const data = await authFetch<ProjectDetail>(`/api/projects/${id}`);
    setProject(data);
  }

  useEffect(() => {
    load().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function regenerate(runId: string) {
    setRegenerating(true);
    try {
      await authFetch(`/api/generate/${runId}/regenerate`, { method: "POST", body: { scope } });
      router.push("/dashboard/history");
    } catch {
      setRegenerating(false);
    }
  }

  if (!project) return <p className="text-sm text-slate-400">Loading…</p>;

  const latestRun = project.runs[0];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{project.title}</h1>
          <StatusBadge status={project.status} />
        </div>

        {latestRun?.result && (
          <div className="flex items-center gap-2">
            <select value={scope} onChange={(e) => setScope(e.target.value as RegenerationScope)} className="input-base w-44 py-1.5 text-xs">
              {SCOPES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <button onClick={() => regenerate(latestRun.id)} disabled={regenerating} className="btn-secondary text-xs">
              <RefreshCw size={13} className={regenerating ? "animate-spin" : ""} /> Regenerate
            </button>
          </div>
        )}
      </div>

      {project.runs.map((run) => (
        <div key={run.id} className="space-y-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <StatusBadge status={run.status} />
            {new Date(run.createdAt).toLocaleString()}
          </div>
          {run.errorMessage && <p className="text-sm text-rose-500">{run.errorMessage}</p>}
          {run.result && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {run.result.ranked.map((r) => (
                <ThumbnailCard key={r.thumbnail.id} runId={run.result!.runId} entry={r} />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
