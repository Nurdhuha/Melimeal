"use client";

import Link from "next/link";
import {
  ArrowLeftRight,
  Loader2,
  Printer,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Surface } from "@/components/ui/surface";
import { api, ApiClientError } from "@/lib/api-client";
import { DBMP_GROUP_LABELS, formatInt, formatNumber } from "@/lib/format";
import type { MealPlanItemDTO, MealPlanResponse, SwapCandidateDTO } from "@/lib/types";
import { useRequireAuth } from "@/lib/useAuth";

function giBadgeTone(cat: string): "ok" | "warn" | "danger" | "neutral" {
  if (cat === "Rendah") return "ok";
  if (cat === "Sedang") return "warn";
  if (cat === "Tinggi") return "danger";
  return "neutral";
}

export default function MealPlanPage() {
  const { user, loading: authLoading } = useRequireAuth();
  const [plan, setPlan] = useState<MealPlanResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [seed, setSeed] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Swap Modal state
  const [swapTarget, setSwapTarget] = useState<MealPlanItemDTO | null>(null);
  const [candidates, setCandidates] = useState<SwapCandidateDTO[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [applyingSwap, setApplyingSwap] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api
      .getLatestMealPlan()
      .then((res) => {
        if (!active) return;
        setPlan(res);
        setErrorMsg(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setPlan(null);
        if (!(err instanceof ApiClientError && err.status === 404)) {
          setErrorMsg(
            err instanceof ApiClientError ? err.message : "Gagal memuat rencana menu dari server.",
          );
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleGenerate = async (nextSeed: number) => {
    setErrorMsg(null);
    setGenerating(true);
    try {
      const next = await api.generateMealPlan(nextSeed);
      setPlan(next);
      setSeed(nextSeed);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Gagal menyusun menu harian.");
      }
    } finally {
      setGenerating(false);
    }
  };

  const openSwapModal = async (item: MealPlanItemDTO) => {
    if (!plan) return;
    setSwapTarget(item);
    setCandidates([]);
    setLoadingCandidates(true);
    try {
      const list = await api.getSwapCandidates(plan.id, item.id);
      setCandidates(list);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Gagal memuat alternatif penukar.");
    } finally {
      setLoadingCandidates(false);
    }
  };

  const handleApplySwap = async (candidate: SwapCandidateDTO) => {
    if (!plan || !swapTarget) return;
    setApplyingSwap(true);
    setErrorMsg(null);
    try {
      const updated = await api.swapMealItem(plan.id, {
        item_id: swapTarget.id,
        replacement_food_id: candidate.food_id,
        servings: candidate.recommended_servings,
      });
      setPlan(updated);
      setSwapTarget(null);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Penukaran gagal diterapkan.");
    } finally {
      setApplyingSwap(false);
    }
  };

  if (authLoading || !user || loading) {
    return (
      <AppShell user={user}>
        <div className="py-16 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
        </div>
      </AppShell>
    );
  }

  if (!plan) {
    return (
      <AppShell user={user}>
        <Surface className="p-8 text-center space-y-4 max-w-lg mx-auto my-8">
          <h1 className="text-xl font-bold text-[var(--ink)]">Belum Ada Menu Harian</h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Pastikan profil klinis Anda telah tersimpan, lalu tekan tombol di bawah untuk menyusun
            menu 5 waktu makan berbasis MILP & Beban Glikemik.
          </p>
          {errorMsg && (
            <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>
          )}
          <div className="flex justify-center gap-3">
            <Link href="/assessment">
              <Button variant="secondary">Isi Profil Klinis</Button>
            </Link>
            <Button onClick={() => handleGenerate(0)} disabled={generating}>
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menyusun...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Susun Menu Optimal</span>
                </>
              )}
            </Button>
          </div>
        </Surface>
      </AppShell>
    );
  }

  const dbmpColumns = [
    "Karbohidrat",
    "Protein Hewani",
    "Protein Nabati",
    "Sayuran A",
    "Sayuran B",
    "Buah",
    "Susu",
    "Minyak",
  ];

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--accent)]">
              Studio Menu Harian • {plan.perkeni_group_code}
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
              Rencana Makan 5 Jadwal & Penukar DBMP
            </h1>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => window.print()}
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak / PDF</span>
            </Button>
            <Button
              size="sm"
              disabled={generating}
              onClick={() => handleGenerate(seed + 1)}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${generating ? "animate-spin" : ""}`} />
              <span>Variasi Menu Baru</span>
            </Button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300"
          >
            {errorMsg}
          </div>
        )}

        {plan.warnings.length > 0 && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300 space-y-1">
            {plan.warnings.map((w) => (
              <p key={w}>{w}</p>
            ))}
          </div>
        )}

        {/* Daily Telemetry Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <Surface className="p-3.5">
            <p className="text-[11px] text-[var(--ink-muted)]">Kalori Menu / Target</p>
            <p className="text-base font-bold font-mono tabular-nums mt-0.5">
              {formatInt(plan.actual_kcal)}{" "}
              <span className="text-xs font-normal text-[var(--ink-muted)]">
                / {formatInt(plan.target_kcal)}
              </span>
            </p>
          </Surface>
          <Surface className="p-3.5">
            <p className="text-[11px] text-[var(--ink-muted)]">Karbohidrat / Serat</p>
            <p className="text-base font-bold font-mono tabular-nums mt-0.5">
              {formatNumber(plan.actual_carbs_g, 0)}g{" "}
              <span className="text-xs font-normal text-[var(--ink-muted)]">
                / {formatNumber(plan.actual_fiber_g, 0)}g serat
              </span>
            </p>
          </Surface>
          <Surface className="p-3.5">
            <p className="text-[11px] text-[var(--ink-muted)]">Protein / Lemak</p>
            <p className="text-base font-bold font-mono tabular-nums mt-0.5">
              {formatNumber(plan.actual_protein_g, 0)}g / {formatNumber(plan.actual_fat_g, 0)}g
            </p>
          </Surface>
          <Surface className="p-3.5">
            <p className="text-[11px] text-[var(--ink-muted)]">Natrium Total</p>
            <p className="text-base font-bold font-mono tabular-nums mt-0.5">
              {formatInt(plan.actual_sodium_mg)}{" "}
              <span className="text-xs font-normal text-[var(--ink-muted)]">
                / ≤{formatInt(plan.max_sodium_mg)} mg
              </span>
            </p>
          </Surface>
          <Surface className="p-3.5">
            <p className="text-[11px] text-[var(--ink-muted)]">Rata-rata GI Harian</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-base font-bold font-mono tabular-nums">
                {formatNumber(plan.daily_glycemic.weighted_gi, 1)}
              </span>
              <Badge tone={giBadgeTone(plan.daily_glycemic.gi_category)}>
                {plan.daily_glycemic.gi_category}
              </Badge>
            </div>
          </Surface>
          <Surface className="p-3.5">
            <p className="text-[11px] text-[var(--ink-muted)]">Beban Glikemik (GL)</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-base font-bold font-mono tabular-nums">
                {formatNumber(plan.daily_glycemic.total_gl, 1)}
              </span>
              <Badge tone={giBadgeTone(plan.daily_glycemic.gl_category)}>
                {plan.daily_glycemic.gl_category}
              </Badge>
            </div>
          </Surface>
        </div>

        {/* 5-Slot Meal Cards */}
        <div className="space-y-4">
          {plan.slots.map((slot) => (
            <Surface key={slot.slot_name} className="overflow-hidden print-break-inside-avoid">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-5 py-3.5 border-b border-[var(--border)] bg-[var(--surface-subtle)]/50">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-sm font-semibold text-[var(--ink)]">{slot.slot_name}</h2>
                  <Badge tone={giBadgeTone(slot.glycemic.gl_category)}>
                    GL {formatNumber(slot.glycemic.total_gl, 1)} ({slot.glycemic.gl_category})
                  </Badge>
                  <Badge tone="neutral">
                    GI {formatNumber(slot.glycemic.weighted_gi, 0)}
                  </Badge>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                  <span>
                    <strong className="text-[var(--ink)]">{formatInt(slot.actual_kcal)}</strong> /{" "}
                    {formatInt(slot.target_kcal)} kkal
                  </span>
                  <span>KH {formatNumber(slot.carbs_g, 1)} g</span>
                  <span>P {formatNumber(slot.protein_g, 1)} g</span>
                  <span>Na {formatInt(slot.sodium_mg)} mg</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border)] text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Menu / Hidangan</th>
                      <th className="py-2.5 px-3 font-medium">Kelompok DBMP</th>
                      <th className="py-2.5 px-3 font-medium">Takaran (URT)</th>
                      <th className="py-2.5 px-3 font-medium text-right">Energi</th>
                      <th className="py-2.5 px-3 font-medium text-right">KH / Serat</th>
                      <th className="py-2.5 px-3 font-medium text-right">GI / GL</th>
                      <th className="no-print py-2.5 px-4 font-medium text-right">Penukar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {slot.items.map((item) => (
                      <tr key={item.id} className="hover:bg-[var(--surface-subtle)]/40">
                        <td className="py-3 px-4 font-medium text-[var(--ink)]">
                          {item.food_name}
                        </td>
                        <td className="py-3 px-3 text-[var(--ink-muted)]">
                          {DBMP_GROUP_LABELS[item.dbmp_group] || item.dbmp_group}
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-[var(--ink)]">
                          {item.urt_label}
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-right">
                          {formatInt(item.kcal)} kkal
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-right">
                          {formatNumber(item.carbs_g, 1)}g / {formatNumber(item.fiber_g, 1)}g
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-right">
                          {formatInt(item.gi_value)} / {formatNumber(item.gl_value, 1)}
                        </td>
                        <td className="no-print py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openSwapModal(item)}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                          >
                            <ArrowLeftRight className="h-3 w-3" />
                            <span>Tukar</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Surface>
          ))}
        </div>

        {/* DBMP 8-Group Exchange Matrix */}
        <Surface className="overflow-hidden print-break-inside-avoid">
          <div className="px-5 py-4 border-b border-[var(--border)]">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Matriks Satuan Penukar DBMP (Aktual Menu vs. Standar {plan.perkeni_group_code})
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Angka menunjukkan jumlah satuan penukar (P) pada 8 golongan bahan makanan penukar Kemenkes RI.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--surface-subtle)] text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Waktu Makan</th>
                  {dbmpColumns.map((col) => (
                    <th key={col} className="py-2.5 px-3 font-medium text-right">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {plan.slots.map((slot) => (
                  <tr key={slot.slot_name}>
                    <td className="py-2.5 px-4 font-medium text-[var(--ink)]">{slot.slot_name}</td>
                    {dbmpColumns.map((col) => (
                      <td key={col} className="py-2.5 px-3 font-mono tabular-nums text-right">
                        {slot.dbmp_summary[col] ? `${formatNumber(slot.dbmp_summary[col], 1)}P` : "—"}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="bg-[var(--surface-subtle)]/70 font-semibold">
                  <td className="py-2.5 px-4 text-[var(--ink)]">Total Menu Aktual</td>
                  {dbmpColumns.map((col) => (
                    <td key={col} className="py-2.5 px-3 font-mono tabular-nums text-right text-[var(--accent)]">
                      {formatNumber(plan.daily_dbmp_summary[col] || 0, 1)}P
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </Surface>
      </div>

      {/* 1-Click Food Swapper Modal */}
      <Dialog
        open={swapTarget !== null}
        onClose={() => setSwapTarget(null)}
        title={swapTarget ? `Tukar Menu: ${swapTarget.food_name}` : "Tukar Menu"}
        subtitle={
          swapTarget
            ? `Kelompok ${DBMP_GROUP_LABELS[swapTarget.dbmp_group] || swapTarget.dbmp_group} • ${swapTarget.urt_label} (${formatInt(swapTarget.kcal)} kkal, GL ${formatNumber(swapTarget.gl_value, 1)})`
            : undefined
        }
      >
        {loadingCandidates ? (
          <div className="py-8 flex justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
          </div>
        ) : candidates.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)] py-4">
            Tidak ada bahan makanan alternatif lain dalam kelompok penukar yang sama untuk pantangan dan jadwal makan ini.
          </p>
        ) : (
          <div className="space-y-2.5">
            {candidates.map((cand) => (
              <div
                key={cand.food_id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-[var(--border)] p-3.5 hover:bg-[var(--surface-subtle)]/50"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-[var(--ink)]">{cand.name}</p>
                    {!cand.safe_for_profile && (
                      <Badge tone="danger">Melebihi batas natrium/protein</Badge>
                    )}
                  </div>
                  <p className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                    {cand.urt_label} • {formatInt(cand.kcal)} kkal • KH {formatNumber(cand.carbs_g, 1)}g • GI{" "}
                    {formatInt(cand.gi_value)} • GL {formatNumber(cand.gl_value, 1)}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                    Delta: {cand.delta_kcal >= 0 ? "+" : ""}
                    {formatInt(cand.delta_kcal)} kkal | GL {cand.delta_gl >= 0 ? "+" : ""}
                    {formatNumber(cand.delta_gl, 1)} | Na {cand.delta_sodium_mg >= 0 ? "+" : ""}
                    {formatInt(cand.delta_sodium_mg)} mg
                  </p>
                </div>

                <Button
                  size="sm"
                  disabled={!cand.safe_for_profile || applyingSwap}
                  onClick={() => handleApplySwap(cand)}
                  className="shrink-0"
                >
                  Pilih Pengganti
                </Button>
              </div>
            ))}
          </div>
        )}
      </Dialog>
    </AppShell>
  );
}
