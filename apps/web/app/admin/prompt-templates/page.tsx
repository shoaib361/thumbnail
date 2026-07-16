"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { PromptTemplate } from "@thumbnail-ai/shared";
import { useAuth } from "@/lib/auth-context";

const STAGES = ["requirement_analysis", "prompt_optimization", "ctr_prediction", "chat"] as const;

export default function PromptTemplatesPage() {
  const { authFetch } = useAuth();
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [name, setName] = useState("");
  const [stage, setStage] = useState<(typeof STAGES)[number]>("requirement_analysis");
  const [template, setTemplate] = useState("");

  function load() {
    authFetch<PromptTemplate[]>("/api/admin/prompt-templates").then(setTemplates).catch(() => undefined);
  }
  useEffect(load, [authFetch]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    await authFetch("/api/admin/prompt-templates", { method: "POST", body: { name, stage, template } });
    setName("");
    setTemplate("");
    load();
  }

  async function toggleActive(t: PromptTemplate) {
    await authFetch(`/api/admin/prompt-templates/${t.id}`, { method: "PATCH", body: { isActive: !t.isActive } });
    load();
  }

  async function remove(id: string) {
    await authFetch(`/api/admin/prompt-templates/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Prompt templates</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Reference library of prompt variants for each pipeline stage.</p>
      </div>

      <div className="space-y-2">
        {templates.map((t) => (
          <div key={t.id} className="card p-4">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{t.name}</p>
                <span className="badge bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300">{t.stage.replace(/_/g, " ")}</span>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => toggleActive(t)} className={`badge ${t.isActive ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-slate-100 text-slate-400 dark:bg-white/10"}`}>
                  {t.isActive ? "Active" : "Inactive"}
                </button>
                <button onClick={() => remove(t.id)} className="text-slate-400 hover:text-rose-500">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
            <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{t.template}</p>
          </div>
        ))}
        {templates.length === 0 && <p className="text-sm text-slate-400">No templates yet.</p>}
      </div>

      <form onSubmit={handleCreate} className="card space-y-4 p-5">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">New template</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label-base">Name</label>
            <input required className="input-base" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label-base">Stage</label>
            <select className="input-base" value={stage} onChange={(e) => setStage(e.target.value as (typeof STAGES)[number])}>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label-base">Template text</label>
          <textarea required rows={4} className="input-base resize-y" value={template} onChange={(e) => setTemplate(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary">
          <Plus size={15} /> Add template
        </button>
      </form>
    </div>
  );
}
