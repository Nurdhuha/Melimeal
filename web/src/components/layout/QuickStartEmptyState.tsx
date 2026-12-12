"use client";

import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { useState } from "react";
import { CLINICAL_PRESETS, type ClinicalPreset } from "@/components/assessment/clinical-options";
import { Button } from "@/components/ui/button";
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
    <div className="max-w-xl mx-auto py-8 space-y-8">
      <div className="space-y-2">
        <h1 className="font-serif text-3xl font-normal tracking-tight text-[var(--ink)]">
          {title}
        </h1>
        <p className="text-sm text-[var(--ink-muted)] leading-relaxed">{description}</p>
      </div>

      {errorMsg && (
        <p role="alert" className="text-xs text-[var(--status-danger)]">
          {errorMsg}
        </p>
      )}

      <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
        {CLINICAL_PRESETS.map((preset) => {
          const loading = busyId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={busyId !== null}
              onClick={() => handleUsePreset(preset)}
              className="w-full flex items-center justify-between gap-4 py-3.5 text-left hover:text-[var(--accent)] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-medium text-[var(--ink)]">{preset.label}</p>
                <p className="text-xs text-[var(--ink-muted)]">{preset.summary}</p>
              </div>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin text-[var(--ink-muted)] shrink-0" />
              ) : (
                <ArrowRight className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      <Link href="/assessment" className="inline-block">
        <Button size="lg">
          <span>Isi data tubuh saya sendiri</span>
          <ArrowRight className="h-4 w-4" />
        </Button>
      </Link>
    </div>
  );
}
