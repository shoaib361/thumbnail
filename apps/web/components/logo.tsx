import { Sparkles } from "lucide-react";
import Link from "next/link";
import clsx from "clsx";

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={clsx("flex items-center gap-2 font-display font-bold tracking-tight", className)}>
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-glow">
        <Sparkles size={16} strokeWidth={2.5} />
      </span>
      <span className="text-slate-900 dark:text-white">
        Thumb<span className="text-brand-500">AI</span>
      </span>
    </Link>
  );
}
