import Link from "next/link";
import {
  ArrowRight,
  Palette,
  ScanFace,
  Sparkles,
  SplitSquareHorizontal,
  Type,
  Wand2,
} from "lucide-react";
import { Logo } from "@/components/logo";

const FEATURES = [
  {
    icon: Wand2,
    title: "Requirement Analyzer",
    body: "Understands your title, emotion, audience, and niche automatically — no prompt-engineering required.",
  },
  {
    icon: Sparkles,
    title: "Multi-concept generation",
    body: "Generates 4–24 distinct creative concepts per brief, each with its own optimized image prompt.",
  },
  {
    icon: SplitSquareHorizontal,
    title: "Quality scoring & ranking",
    body: "Every thumbnail is scored on composition, contrast, readability, balance, and emotional impact, then ranked.",
  },
  {
    icon: ScanFace,
    title: "Face & background engine",
    body: "Real CV-powered face enhancement and background cleanup, tuned per niche and style.",
  },
  {
    icon: Type,
    title: "Smart text engine",
    body: "Headline placement that never covers your subject, with auto font and size selection.",
  },
  {
    icon: Palette,
    title: "Color psychology",
    body: "Palettes generated from proven color-psychology rules — urgency, trust, luxury, excitement.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white dark:bg-[#08090d]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Logo />
        <nav className="flex items-center gap-3">
          <Link href="/login" className="btn-ghost text-sm">
            Log in
          </Link>
          <Link href="/signup" className="btn-primary text-sm">
            Get started <ArrowRight size={14} />
          </Link>
        </nav>
      </header>

      <section className="relative overflow-hidden bg-grid-fade px-6 pb-24 pt-16 text-center sm:pt-24">
        <div className="mx-auto max-w-3xl animate-fade-in">
          <span className="badge mb-6 border border-brand-500/30 bg-brand-500/10 text-brand-600 dark:text-brand-300">
            <Sparkles size={12} /> AI that thinks like a thumbnail designer
          </span>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-6xl">
            Thumbnails that get the <span className="text-brand-500">click</span>,
            <br />designed by AI.
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-balance text-lg text-slate-500 dark:text-slate-400">
            Give it a title. Get back a ranked set of professionally-designed, on-brand
            thumbnails — analyzed, scored, enhanced, and exported automatically.
          </p>
          <div className="mt-10 flex items-center justify-center gap-3">
            <Link href="/signup" className="btn-primary px-6 py-3 text-base">
              Start designing free <ArrowRight size={16} />
            </Link>
            <Link href="/login" className="btn-secondary px-6 py-3 text-base">
              I have an account
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="card card-hover p-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/10 text-brand-500">
                <Icon size={19} />
              </div>
              <h3 className="mb-1.5 font-display font-semibold text-slate-900 dark:text-white">{title}</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-100 px-6 py-10 text-center text-sm text-slate-400 dark:border-white/5">
        Built with LangGraph, Next.js, and a genuine pixel-level quality scorer — not a wrapper around a single prompt.
      </footer>
    </div>
  );
}
