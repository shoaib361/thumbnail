"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { BarChart3, FileText, Loader2, Settings2, ShieldCheck, Users } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Logo } from "@/components/logo";
import { Topbar } from "@/components/topbar";

const NAV = [
  { href: "/admin/users", label: "Users & credits", icon: Users },
  { href: "/admin/usage-logs", label: "Usage logs", icon: FileText },
  { href: "/admin/cost-monitoring", label: "Cost monitoring", icon: BarChart3 },
  { href: "/admin/ai-settings", label: "AI model settings", icon: Settings2 },
  { href: "/admin/prompt-templates", label: "Prompt templates", icon: ShieldCheck },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && (!user || user.role !== "admin")) router.replace("/dashboard");
  }, [loading, user, router]);

  if (loading || !user || user.role !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="animate-spin text-brand-500" size={28} />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-[#08090d]">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-100 bg-white px-4 py-5 dark:border-white/5 dark:bg-white/[0.015] lg:flex">
        <Logo className="mb-8 px-2" />
        <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Admin panel</p>
        <nav className="flex flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={clsx(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition",
                pathname.startsWith(href)
                  ? "bg-brand-500/10 text-brand-600 dark:text-brand-300"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.05]",
              )}
            >
              <Icon size={16} />
              {label}
            </Link>
          ))}
        </nav>
        <Link href="/dashboard" className="mt-auto px-3 text-xs text-slate-400 hover:text-brand-500">
          ← Back to dashboard
        </Link>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar user={user} title="Admin" />
        <main className="scroll-thin flex-1 overflow-y-auto p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
