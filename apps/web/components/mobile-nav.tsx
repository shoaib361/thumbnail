"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  Wallet,
  X,
} from "lucide-react";
import type { User } from "@thumbnail-ai/shared";
import clsx from "clsx";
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

export function MobileNav({ open, onClose, user }: { open: boolean; onClose: () => void; user: User | null }) {
  const pathname = usePathname();

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden" />
        <Dialog.Content className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-white p-4 shadow-xl dark:bg-[#0c0e14] lg:hidden">
          <Dialog.Title className="sr-only">Navigation</Dialog.Title>
          <div className="mb-6 flex items-center justify-between">
            <Logo />
            <Dialog.Close className="btn-ghost h-8 w-8 rounded-lg p-0">
              <X size={16} />
            </Dialog.Close>
          </div>
          <nav className="flex flex-col gap-1">
            {NAV.map(({ href, label, icon: Icon, exact }) => {
              const active = exact ? pathname === href : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={onClose}
                  className={clsx(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium",
                    active ? "bg-brand-500/10 text-brand-600 dark:text-brand-300" : "text-slate-600 dark:text-slate-400",
                  )}
                >
                  <Icon size={16} />
                  {label}
                </Link>
              );
            })}
            {user?.role === "admin" && (
              <Link href="/admin" onClick={onClose} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-400">
                <ShieldCheck size={16} />
                Admin panel
              </Link>
            )}
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
