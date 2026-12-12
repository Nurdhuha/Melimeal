"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Calculator,
  Home,
  LayoutDashboard,
  MessageSquareHeart,
  RotateCcw,
  UtensilsCrossed,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { api } from "@/lib/api-client";
import type { UserDTO } from "@/lib/types";
import { cn } from "@/lib/format";
import { ThemeToggle } from "./ThemeToggle";
import { MedicalDisclaimer } from "./MedicalDisclaimer";

const PRIMARY_NAV = [
  { href: "/", label: "Beranda", shortLabel: "Beranda", icon: Home },
  { href: "/assessment", label: "Hitung Gizi", shortLabel: "Hitung", icon: Calculator },
  { href: "/dashboard", label: "Ringkasan", shortLabel: "Ringkasan", icon: LayoutDashboard },
  { href: "/meal-plan", label: "Menu Harian", shortLabel: "Menu", icon: UtensilsCrossed },
  { href: "/tracking", label: "Pantau Gula", shortLabel: "Pantau", icon: Activity },
  { href: "/consult", label: "Tanya Gizi", shortLabel: "Tanya", icon: MessageSquareHeart },
];

interface AppShellProps {
  user?: UserDTO | null;
  onSessionReset?: (nextUser: UserDTO) => void;
  children: ReactNode;
}

export function AppShell({ user, onSessionReset, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [resetting, setResetting] = useState(false);

  const handleResetWorkspace = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      const freshGuest = await api.resetGuest();
      if (onSessionReset) {
        onSessionReset(freshGuest);
      } else {
        router.push("/assessment");
        router.refresh();
      }
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <header className="no-print lg:sticky lg:top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-5 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2 font-semibold tracking-tight text-[var(--ink)] shrink-0"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[var(--accent)] text-[var(--accent-ink)] font-mono text-xs font-bold">
                M
              </span>
              <span>Melimeal</span>
            </Link>

            <nav className="hidden lg:flex items-center gap-1" aria-label="Navigasi utama">
              {PRIMARY_NAV.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap",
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
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user?.has_profile && (
              <button
                type="button"
                onClick={handleResetWorkspace}
                disabled={resetting}
                title="Mulai data baru di perangkat ini"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] transition-colors duration-150 active:scale-[0.98] cursor-pointer min-h-[36px]"
              >
                <RotateCcw className={cn("h-3.5 w-3.5", resetting && "animate-spin")} />
                <span>Mulai Baru</span>
              </button>
            )}
            <ThemeToggle />
          </div>
        </div>

        {/* Mobile & Tablet Clean Grid Nav */}
        <nav
          aria-label="Navigasi seluler dan tablet"
          className="lg:hidden border-t border-[var(--border)]/70 px-3 py-2"
        >
          <div className="mx-auto max-w-6xl grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium min-h-[40px] transition-colors min-w-0",
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/25"
                      : "bg-[var(--surface)] text-[var(--ink-muted)] border border-[var(--border)]/80 hover:text-[var(--ink)]",
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{item.shortLabel}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-5 sm:py-8">
        {children}
      </main>

      <MedicalDisclaimer />
    </div>
  );
}
