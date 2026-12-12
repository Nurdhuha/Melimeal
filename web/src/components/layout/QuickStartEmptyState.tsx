"use client";

import Link from "next/link";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import { CLINICAL_PRESETS, type ClinicalPreset } from "@/components/assessment/clinical-options";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { api, ApiClientError } from "@/lib/api-client";

interface QuickStartEmptyStateProps {
  title: string;
  description: string;
  onInitialized: () => Promise<void> | void;
}

export function QuickStartEmptyState({
  title,
  description,
  onInitialized,
}: QuickStartEmptyStateProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleUsePreset = async (preset: ClinicalPreset) => {
    if (busyId) return;
    setBusyId(preset.id);
    setErrorMsg(null);
    try {
      await api.ensureGuest();
      await api.saveProfile(preset.payload);
      await api.generateMealPlan(0);
      await onInitialized();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : "Gagal menyiapkan profil contoh.",
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Surface className="p-6 sm:p-8 space-y-6 max-w-2xl mx-auto my-6">
      <div className="text-center space-y-2">
        <h1 className="text-xl font-bold tracking-tight text-[var(--ink)]">{title}</h1>
        <p className="text-sm text-[var(--ink-muted)] leading-relaxed">{description}</p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-700 dark:text-red-300 text-center"
        >
          {errorMsg}
        </div>
      )}

      <div className="space-y-2.5">
        <p className="text-xs font-semibold text-[var(--ink)] flex items-center justify-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
          Mulai Instan 1 Klik Dengan Profil Contoh
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {CLINICAL_PRESETS.map((preset) => {
            const loading = busyId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={busyId !== null}
                onClick={() => handleUsePreset(preset)}
                className="text-left rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/50 px-3.5 py-3 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/40 transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer min-h-[44px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--ink)]">{preset.label}</span>
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)] shrink-0" />
                  ) : (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-muted)] shrink-0">
                      {preset.badge}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--ink-muted)] mt-1">{preset.summary}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="pt-2 border-t border-[var(--border)] flex justify-center">
        <Link href="/assessment">
          <Button size="lg">
            <span>Atau Hitung Data Tubuh Saya Sendiri</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </Surface>
  );
}
