"use client";

import { useState, type FormEvent } from "react";
import { Layers } from "lucide-react";
import { NICHES, STYLES, type Niche, type PipelineProgressEvent, type PipelineResult, type Style } from "@thumbnail-ai/shared";
import { useAuth } from "@/lib/auth-context";
import { API_URL, ApiError } from "@/lib/api";
import { ProgressBar } from "@/components/progress-bar";
import { ThumbnailCard } from "@/components/thumbnail-card";

interface JobState {
  jobId: string;
  progress: number;
  message: string;
  result?: PipelineResult;
  error?: string;
}

export default function BatchGeneratePage() {
  const { authFetch } = useAuth();
  const [title, setTitle] = useState("");
  const [niche, setNiche] = useState<Niche | "">("");
  const [style, setStyle] = useState<Style>("Modern");
  const [count, setCount] = useState(6);
  const [jobs, setJobs] = useState<JobState[]>([]);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setJobs([]);
    try {
      const fd = new FormData();
      fd.append("title", title);
      if (niche) fd.append("niche", niche);
      fd.append("style", style);
      fd.append("count", String(count));

      const { jobIds } = await authFetch<{ jobIds: string[] }>("/api/generate/batch", { method: "POST", body: fd });
      setJobs(jobIds.map((jobId) => ({ jobId, progress: 0, message: "Queued…" })));

      jobIds.forEach((jobId) => {
        const es = new EventSource(`${API_URL}/api/generate/${jobId}/events`);
        es.onmessage = (msg) => {
          const evt = JSON.parse(msg.data) as PipelineProgressEvent;
          setJobs((prev) =>
            prev.map((j) =>
              j.jobId === jobId
                ? {
                    ...j,
                    progress: evt.progress,
                    message: evt.message,
                    result: evt.stage === "done" ? (evt.data as PipelineResult) : j.result,
                    error: evt.stage === "error" ? evt.message : j.error,
                  }
                : j,
            ),
          );
          if (evt.stage === "done" || evt.stage === "error") es.close();
        };
      });
    } catch (err) {
      setJobs([{ jobId: "error", progress: 1, message: "", error: err instanceof ApiError ? err.message : "Failed to start batch" }]);
    } finally {
      setSubmitting(false);
    }
  }

  const bestPerJob = jobs.map((j) => j.result?.ranked[0]).filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-slate-900 dark:text-white">
          <Layers size={22} className="text-brand-500" /> Batch generator
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Generate up to 24 independent thumbnails for the same brief at once.</p>
      </div>

      <form onSubmit={handleSubmit} className="card grid gap-3 p-5 sm:grid-cols-5">
        <div className="sm:col-span-2">
          <label className="label-base">Video title *</label>
          <input required className="input-base" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label className="label-base">Niche</label>
          <select className="input-base" value={niche} onChange={(e) => setNiche(e.target.value as Niche | "")}>
            <option value="">Auto</option>
            {NICHES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label-base">Style</label>
          <select className="input-base" value={style} onChange={(e) => setStyle(e.target.value as Style)}>
            {STYLES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label-base">Count</label>
          <input
            type="number"
            min={1}
            max={24}
            className="input-base"
            value={count}
            onChange={(e) => setCount(Math.min(24, Math.max(1, Number(e.target.value) || 1)))}
          />
        </div>
        <div className="sm:col-span-5">
          <button type="submit" disabled={submitting || !title} className="btn-primary">
            {submitting ? "Starting…" : `Generate ${count} thumbnails`}
          </button>
        </div>
      </form>

      {jobs.length > 0 && (
        <div className="card space-y-2 p-4">
          {jobs.map((j) => (
            <div key={j.jobId} className="space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{j.error ? "Failed" : j.message}</span>
                <span>{Math.round(j.progress * 100)}%</span>
              </div>
              <ProgressBar value={j.progress} />
            </div>
          ))}
        </div>
      )}

      {bestPerJob.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {jobs.map(
            (j) =>
              j.result && <ThumbnailCard key={j.jobId} runId={j.result.runId} entry={j.result.ranked[0]} />,
          )}
        </div>
      )}
    </div>
  );
}
