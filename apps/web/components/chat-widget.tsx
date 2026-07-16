"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Send, Sparkles, X } from "lucide-react";
import type { ChatMessage, ChatResponse, PipelineInput } from "@thumbnail-ai/shared";
import { useAuth } from "@/lib/auth-context";

export function ChatWidget() {
  const { authFetch } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: "Hi! Tell me about the video you need a thumbnail for — e.g. \"I need a finance thumbnail.\"" },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [collected, setCollected] = useState<Partial<PipelineInput>>({});
  const [ready, setReady] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  async function send() {
    if (!input.trim() || sending) return;
    const next = [...messages, { role: "user" as const, content: input.trim() }];
    setMessages(next);
    setInput("");
    setSending(true);
    try {
      const res = await authFetch<ChatResponse>("/api/chat", { method: "POST", body: { history: next } });
      setMessages((m) => [...m, { role: "assistant", content: res.message }]);
      setCollected(res.collected);
      setReady(res.readyToGenerate);
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "Sorry, something went wrong. Try again?" }]);
    } finally {
      setSending(false);
      setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }), 50);
    }
  }

  function useDetails() {
    const params = new URLSearchParams();
    if (collected.title) params.set("title", collected.title);
    if (collected.niche) params.set("niche", collected.niche);
    if (collected.style) params.set("style", collected.style);
    if (collected.description) params.set("description", collected.description);
    router.push(`/dashboard?${params.toString()}`);
    setOpen(false);
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-brand-500 text-white shadow-glow transition hover:bg-brand-600"
        aria-label="Open chat assistant"
      >
        <MessageCircle size={22} />
      </button>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 z-40 flex h-[28rem] w-80 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#12141b]">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-white/5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <Sparkles size={15} className="text-brand-500" /> Design assistant
        </div>
        <button onClick={() => setOpen(false)} className="btn-ghost h-7 w-7 rounded-md p-0">
          <X size={14} />
        </button>
      </div>

      <div ref={scrollRef} className="scroll-thin flex-1 space-y-3 overflow-y-auto p-3">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
              m.role === "user"
                ? "ml-auto bg-brand-500 text-white"
                : "bg-slate-100 text-slate-700 dark:bg-white/[0.06] dark:text-slate-200"
            }`}
          >
            {m.content}
          </div>
        ))}
        {ready && (
          <button onClick={useDetails} className="btn-primary w-full text-xs">
            Use these details to generate
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-slate-100 p-2.5 dark:border-white/5">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Type a message…"
          className="input-base flex-1 py-1.5"
        />
        <button onClick={send} disabled={sending} className="btn-primary h-9 w-9 rounded-lg p-0">
          <Send size={14} />
        </button>
      </div>
    </div>
  );
}
