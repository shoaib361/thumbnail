"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Palette, Plus, Trash2 } from "lucide-react";
import { FONTS, STYLES, type BrandKit } from "@thumbnail-ai/shared";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api";

export default function BrandKitPage() {
  const { authFetch } = useAuth();
  const [kits, setKits] = useState<BrandKit[]>([]);
  const [name, setName] = useState("Default");
  const [colors, setColors] = useState("");
  const [font, setFont] = useState("");
  const [style, setStyle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function load() {
    authFetch<BrandKit[]>("/api/brand-kit").then(setKits).catch(() => undefined);
  }
  useEffect(load, [authFetch]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const brandColors = colors.split(",").map((c) => c.trim()).filter(Boolean);
      await authFetch("/api/brand-kit", {
        method: "POST",
        body: { name, brandColors, preferredFont: font || undefined, preferredStyle: style || undefined },
      });
      setName("Default");
      setColors("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    await authFetch(`/api/brand-kit/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Brand kit</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Colors, fonts, and style — reused automatically on every generation.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {kits.map((kit) => (
          <div key={kit.id} className="card p-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Palette size={14} className="text-brand-500" /> {kit.name}
              </p>
              <button onClick={() => remove(kit.id)} className="text-slate-400 hover:text-rose-500">
                <Trash2 size={14} />
              </button>
            </div>
            <div className="mb-2 flex gap-1.5">
              {kit.brandColors.map((c) => (
                <span key={c} className="h-6 w-6 rounded-full border border-black/10" style={{ backgroundColor: c }} title={c} />
              ))}
            </div>
            <p className="text-xs text-slate-400">
              {kit.preferredFont ?? "Auto font"} · {kit.preferredStyle ?? "Auto style"}
            </p>
          </div>
        ))}
      </div>

      <form onSubmit={handleCreate} className="card space-y-4 p-5">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">New brand kit</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-base">Name</label>
            <input className="input-base" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className="label-base">Brand colors (hex, comma-separated)</label>
            <input placeholder="#111827, #F5C518" className="input-base" value={colors} onChange={(e) => setColors(e.target.value)} />
          </div>
          <div>
            <label className="label-base">Preferred font</label>
            <select className="input-base" value={font} onChange={(e) => setFont(e.target.value)}>
              <option value="">Auto</option>
              {FONTS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-base">Preferred style</label>
            <select className="input-base" value={style} onChange={(e) => setStyle(e.target.value)}>
              <option value="">Auto</option>
              {STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
        {error && <p className="text-sm text-rose-500">{error}</p>}
        <button type="submit" disabled={saving} className="btn-primary">
          <Plus size={15} /> Save brand kit
        </button>
      </form>
    </div>
  );
}
