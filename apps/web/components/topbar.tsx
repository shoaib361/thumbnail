"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, Menu, Settings } from "lucide-react";
import type { User } from "@thumbnail-ai/shared";
import { useAuth } from "@/lib/auth-context";
import { ThemeToggle } from "./theme-toggle";
import { MobileNav } from "./mobile-nav";
import { useState } from "react";

export function Topbar({ user, title }: { user: User | null; title?: string }) {
  const { logout } = useAuth();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 bg-white/80 px-4 backdrop-blur dark:border-white/5 dark:bg-[#08090d]/80 sm:px-6">
        <div className="flex items-center gap-3">
          <button className="btn-ghost h-9 w-9 rounded-lg p-0 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu size={18} />
          </button>
          {title && <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">{title}</h1>}
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <DropdownMenu.Root>
            <DropdownMenu.Trigger className="flex items-center gap-2 rounded-lg py-1.5 pl-1.5 pr-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-500/15 text-xs font-bold text-brand-600 dark:text-brand-300">
                {(user?.name ?? "?").slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden sm:inline">{user?.name ?? "Account"}</span>
              <ChevronDown size={14} className="text-slate-400" />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={8}
                className="z-50 w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-white/10 dark:bg-[#12141b]"
              >
                <DropdownMenu.Item asChild>
                  <Link
                    href="/dashboard/settings"
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm text-slate-700 outline-none hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                  >
                    <Settings size={14} /> Settings
                  </Link>
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={async () => {
                    await logout();
                    router.push("/login");
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm text-rose-500 outline-none hover:bg-rose-50 dark:hover:bg-rose-500/10"
                >
                  <LogOut size={14} /> Log out
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </header>
      <MobileNav open={mobileOpen} onClose={() => setMobileOpen(false)} user={user} />
    </>
  );
}
