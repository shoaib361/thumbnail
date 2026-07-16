"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Save } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

interface Settings {
  anthropicModel: string;
  imageProvider: "mock" | "replicate-flux" | "stability-sdxl";
  generationCreditCost: number;
  signupBonusCredits: number;
}

export default function AiSettingsPage() {
  const { authFetch } = useAuth();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    authFetch<Settings>("/api/admin/settings").then(setSettings).catch(() => undefined);
  }, [authFetch]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    await authFetch("/api/admin/settings", { method: "PATCH", body: settings });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  if (!settings) return <p className="text-sm text-slate-400">Loading…</p>;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">AI model settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Overrides apply immediately to new generations, no redeploy needed.</p>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-4 p-5">
        <div>
          <label className="label-base">Anthropic model</label>
          <input className="input-base" value={settings.anthropicModel} onChange={(e) => setSettings({ ...settings, anthropicModel: e.target.value })} />
        </div>
        <div>
          <label className="label-base">Image provider</label>
          <select
            className="input-base"
            value={settings.imageProvider}
            onChange={(e) => setSettings({ ...settings, imageProvider: e.target.value as Settings["imageProvider"] })}
          >
            <option value="mock">Mock (no API key needed)</option>
            <option value="replicate-flux">Replicate — Flux</option>
            <option value="stability-sdxl">Stability — SDXL</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-base">Credit cost per generation</label>
            <input
              type="number"
              className="input-base"
              value={settings.generationCreditCost}
              onChange={(e) => setSettings({ ...settings, generationCreditCost: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="label-base">Signup bonus credits</label>
            <input
              type="number"
              className="input-base"
              value={settings.signupBonusCredits}
              onChange={(e) => setSettings({ ...settings, signupBonusCredits: Number(e.target.value) })}
            />
          </div>
        </div>
        <button type="submit" className="btn-primary">
          <Save size={15} /> {saved ? "Saved!" : "Save settings"}
        </button>
      </form>
    </div>
  );
}
