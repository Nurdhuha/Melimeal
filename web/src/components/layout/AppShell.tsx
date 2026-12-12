"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { api } from "@/lib/api-client";
import type { UserDTO } from "@/lib/types";
import { cn } from "@/lib/format";
import { ThemeToggle } from "./ThemeToggle";
import { MedicalDisclaimer } from "./MedicalDisclaimer";

const PRIMARY_NAV = [
  { href: "/", label: "Kalkulator", shortLabel: "Beranda" },
  { href: "/assessment", label: "Profil Gizi", shortLabel: "Profil" },
  { href: "/dashboard", label: "Ringkasan", shortLabel: "Ringkasan" },
  { href: "/meal-plan", label: "Menu Harian", shortLabel: "Menu" },
  { href: "/tracking", label: "Pantau", shortLabel: "Pantau" },
  { href: "/consult", label: "Tanya Gizi", shortLabel: "Tanya" },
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
      <header className="no-print border-b border-[var(--border)] bg-[var(--bg)]">
        <div className="mx-auto max-w-5xl px-5 sm:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8 min-w-0">
            <Link
              href="/"
              className="font-serif text-xl font-medium tracking-tight text-[var(--ink)] shrink-0"
            >
              Melimeal
            </Link>

            <nav className="hidden lg:flex items-center gap-5" aria-label="Navigasi utama">
              {PRIMARY_NAV.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "relative py-1 text-[13px] transition-colors duration-150 whitespace-nowrap",
                      active
                        ? "text-[var(--ink)] font-medium"
                        : "text-[var(--ink-muted)] hover:text-[var(--ink)]",
                    )}
                  >
                    {item.label}
                    {active && (
                      <span
                        className="absolute inset-x-0 -bottom-[17px] h-[1.5px] bg-[var(--ink)]"
                        aria-hidden="true"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user?.has_profile && (
              <button
                type="button"
                onClick={handleResetWorkspace}
                disabled={resetting}
                className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] underline underline-offset-4 decoration-[var(--border)] hover:decoration-[var(--ink)] transition-colors cursor-pointer disabled:opacity-50"
              >
                {resetting ? "Mereset..." : "Reset data"}
              </button>
            )}
            <ThemeToggle />
          </div>
        </div>

        {/* Clean underline nav on mobile & tablet */}
        <nav
          aria-label="Navigasi seluler dan tablet"
          className="lg:hidden border-t border-[var(--border)]/60 px-5 sm:px-8"
        >
          <div className="mx-auto max-w-5xl grid grid-cols-3 sm:grid-cols-6 gap-x-2">
            {PRIMARY_NAV.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "py-2.5 text-center text-xs transition-colors border-b-[1.5px] truncate",
                    active
                      ? "border-[var(--ink)] text-[var(--ink)] font-medium"
                      : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]",
                  )}
                >
                  {item.shortLabel}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-5 sm:px-8 py-8 sm:py-12">
        {children}
      </main>

      <MedicalDisclaimer />
    </div>
  );
}
