"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Sparkles, Wand2 } from "lucide-react";
import {
  NICHES,
  STYLES,
  type BrandKit,
  type Niche,
  type PipelineProgressEvent,
  type PipelineResult,
  type Style,
} from "@thumbnail-ai/shared";
import { useAuth } from "@/lib/auth-context";
import { API_URL, ApiError } from "@/lib/api";
import { DropzoneUpload } from "@/components/dropzone-upload";
import { ProgressBar } from "@/components/progress-bar";
import { ThumbnailCard } from "@/components/thumbnail-card";

export default function DashboardOverviewPage() {
  return (
    <Suspense fallback={null}>
      <DashboardOverview />
    </Suspense>
  );
}

function DashboardOverview() {
  const { accessToken, authFetch } = useAuth();
  const params = useSearchParams();

  const [title, setTitle] = useState(params.get("title") ?? "");
  const [description, setDescription] = useState(params.get("description") ?? "");
  const [niche, setNiche] = useState<Niche | "">((params.get("niche") as Niche) ?? "");
  const [style, setStyle] = useState<Style>((params.get("style") as Style) ?? "Modern");
  const [conceptCount, setConceptCount] = useState(6);
  const [brandColors, setBrandColors] = useState("");
  const [brandKitId, setBrandKitId] = useState("");
  const [brandKits, setBrandKits] = useState<BrandKit[]>([]);
  const [faceFile, setFaceFile] = useState<File | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [events, setEvents] = useState<PipelineProgressEvent[]>([]);
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const progress = events.length > 0 ? events[events.length - 1].progress : 0;
  const latestMessage = events.length > 0 ? events[events.length - 1].message : null;

  useEffect(() => {
    authFetch<BrandKit[]>("/api/brand-kit").then(setBrandKits).catch(() => undefined);
  }, [authFetch]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);
    setError(null);
    setEvents([]);

    try {
      const fd = new FormData();
      fd.append("title", title);
      if (description) fd.append("description", description);
      if (niche) fd.append("niche", niche);
      fd.append("style", style);
      fd.append("conceptCount", String(conceptCount));
      if (brandColors) fd.append("brandColors", brandColors);
      if (brandKitId) fd.append("brandKitId", brandKitId);
      if (faceFile) fd.append("face", faceFile);
      if (logoFile) fd.append("logo", logoFile);

      const { jobId } = await authFetch<{ jobId: string }>("/api/generate", { method: "POST", body: fd });

      const es = new EventSource(`${API_URL}/api/generate/${jobId}/events`);
      es.onmessage = (msg) => {
        const evt = JSON.parse(msg.data) as PipelineProgressEvent;
        setEvents((prev) => [...prev, evt]);

        if (evt.stage === "error") {
          es.close();
          setError(evt.message);
          setSubmitting(false);
          return;
        }
        if (evt.stage === "done") {
          es.close();
          setResult(evt.data as PipelineResult);
          setSubmitting(false);
        }
      };
      es.onerror = () => undefined;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">New thumbnail</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Describe your video — the AI analyzes it, generates concepts, scores them, and picks the best one.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <form onSubmit={handleSubmit} className="card h-fit space-y-4 p-5">
          <div>
            <label className="label-base">Video title *</label>
            <input required maxLength={200} className="input-base" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="label-base">Description (optional)</label>
            <textarea
              maxLength={2000}
              rows={3}
              className="input-base resize-y"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-base">Niche</label>
              <select className="input-base" value={niche} onChange={(e) => setNiche(e.target.value as Niche | "")}>
                <option value="">Auto-detect</option>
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
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-base">Concepts (4–8)</label>
              <input
                type="number"
                min={4}
                max={8}
                className="input-base"
                value={conceptCount}
                onChange={(e) => setConceptCount(Math.min(8, Math.max(4, Number(e.target.value) || 4)))}
              />
            </div>
            <div>
              <label className="label-base">Brand kit</label>
              <select className="input-base" value={brandKitId} onChange={(e) => setBrandKitId(e.target.value)}>
                <option value="">None</option>
                {brandKits.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label-base">Brand colors (comma-separated hex)</label>
            <input placeholder="#111827, #F5C518" className="input-base" value={brandColors} onChange={(e) => setBrandColors(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <DropzoneUpload label="Face image" file={faceFile} onChange={setFaceFile} />
            <DropzoneUpload label="Logo" file={logoFile} onChange={setLogoFile} />
          </div>

          <button type="submit" disabled={submitting || !title || !accessToken} className="btn-primary w-full py-2.5">
            <Wand2 size={15} /> {submitting ? "Designing…" : "Generate thumbnails"}
          </button>

          {(submitting || events.length > 0) && (
            <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-white/5">
              <ProgressBar value={progress} />
              <p className="text-xs text-slate-500 dark:text-slate-400">{latestMessage}</p>
            </div>
          )}

          {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">{error}</div>}
        </form>

        <div>
          {!result && !submitting && (
            <div className="card flex h-full min-h-[320px] flex-col items-center justify-center gap-2 p-10 text-center text-slate-400">
              <Sparkles size={28} className="text-brand-400" />
              <p className="max-w-xs text-sm">
                Fill in the form to generate a ranked set of thumbnail concepts — scored on composition, contrast,
                readability, and more.
              </p>
            </div>
          )}

          {result && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {result.ranked.map((r) => (
                <ThumbnailCard key={r.thumbnail.id} runId={result.runId} entry={r} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
