"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareHeart,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { api } from "@/lib/api-client";
import type { UserDTO } from "@/lib/types";
import { cn } from "@/lib/format";
import { ThemeToggle } from "./ThemeToggle";
import { MedicalDisclaimer } from "./MedicalDisclaimer";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Blueprint", icon: LayoutDashboard },
  { href: "/meal-plan", label: "Menu Diet", icon: UtensilsCrossed },
  { href: "/assessment", label: "Pengkajian", icon: ClipboardList },
  { href: "/tracking", label: "Pemantauan", icon: Activity },
  { href: "/consult", label: "Konsultasi", icon: MessageSquareHeart },
];

interface AppShellProps {
  user: UserDTO | null;
  children: ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      router.push("/auth");
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-xs">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <Link
              href={user ? "/dashboard" : "/"}
              className="flex items-center gap-2 font-semibold tracking-tight text-[var(--ink)] shrink-0"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[var(--accent)] text-[var(--accent-ink)] font-mono text-xs font-bold">
                M
              </span>
              <span>Melimeal</span>
              <span className="hidden sm:inline-block text-[11px] font-mono font-normal text-[var(--ink-muted)] border border-[var(--border)] rounded px-1.5 py-0.5">
                MNT v2
              </span>
            </Link>

            {user && (
              <nav className="hidden md:flex items-center gap-1" aria-label="Navigasi utama">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors duration-150",
                        active
                          ? "bg-[var(--surface)] text-[var(--ink)] border border-[var(--border)] shadow-xs"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]",
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            {user ? (
              <>
                <span className="hidden sm:inline-block text-xs text-[var(--ink-muted)] px-2 truncate max-w-[160px]">
                  {user.full_name}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer min-h-[36px]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileOpen((prev) => !prev)}
                  aria-label="Menu navigasi"
                  className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] cursor-pointer"
                >
                  {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                </button>
              </>
            ) : (
              <Link
                href="/auth"
                className="inline-flex items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-1.5 text-sm font-medium hover:bg-[var(--accent-hover)] transition-colors min-h-[36px]"
              >
                Masuk
              </Link>
            )}
          </div>
        </div>

        {user && mobileOpen && (
          <div className="md:hidden border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium min-h-[44px]",
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-red-700 dark:text-red-400 hover:bg-red-500/10 min-h-[44px] cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar Akun</span>
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>

      <MedicalDisclaimer />
    </div>
  );
}
