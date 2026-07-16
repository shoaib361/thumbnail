"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import {
  BarChart3,
  Download,
  FolderKanban,
  History,
  LayoutGrid,
  Layers,
  Palette,
  Settings,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import type { User } from "@thumbnail-ai/shared";
import { Logo } from "./logo";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutGrid, exact: true },
  { href: "/dashboard/projects", label: "Projects", icon: FolderKanban },
  { href: "/dashboard/history", label: "History", icon: History },
  { href: "/dashboard/batch", label: "Batch generate", icon: Layers },
  { href: "/dashboard/brand-kit", label: "Brand kit", icon: Palette },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/downloads", label: "Downloads", icon: Download },
  { href: "/dashboard/credits", label: "Credits", icon: Wallet },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ user }: { user: User | null }) {
  const pathname = usePathname();

  return (
    <aside className="scroll-thin hidden w-64 shrink-0 flex-col overflow-y-auto border-r border-slate-100 bg-white px-4 py-5 dark:border-white/5 dark:bg-white/[0.015] lg:flex">
      <Logo className="mb-8 px-2" />
      <nav className="flex flex-1 flex-col gap-1">
        {NAV.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={clsx(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition",
                active
                  ? "bg-brand-500/10 text-brand-600 dark:text-brand-300"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.05]",
              )}
            >
              <Icon size={16} />
              {label}
            </Link>
          );
        })}

        {user?.role === "admin" && (
          <>
            <div className="my-3 border-t border-slate-100 dark:border-white/5" />
            <Link
              href="/admin"
              className={clsx(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition",
                pathname.startsWith("/admin")
                  ? "bg-brand-500/10 text-brand-600 dark:text-brand-300"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.05]",
              )}
            >
              <ShieldCheck size={16} />
              Admin panel
            </Link>
          </>
        )}
      </nav>

      <div className="mt-4 flex items-center gap-2 rounded-lg bg-brand-500/5 px-3 py-2.5 text-xs text-brand-600 dark:text-brand-300">
        <Sparkles size={13} />
        {user?.creditBalance ?? 0} credits left
      </div>
    </aside>
  );
}
