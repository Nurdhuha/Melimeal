"use client";

import {
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Printer,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { QuickStartEmptyState } from "@/components/layout/QuickStartEmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { api, ApiClientError } from "@/lib/api-client";
import { cn, DBMP_GROUP_LABELS, formatInt, formatNumber } from "@/lib/format";
import type { MealPlanItemDTO, MealPlanResponse, SwapCandidateDTO } from "@/lib/types";
import { useGuestSession } from "@/lib/useAuth";

function giBadgeTone(cat: string): "ok" | "warn" | "danger" | "neutral" {
  if (cat === "Rendah") return "ok";
  if (cat === "Sedang") return "warn";
  if (cat === "Tinggi") return "danger";
  return "neutral";
}

const DBMP_COLUMNS = [
  "Karbohidrat",
  "Protein Hewani",
  "Protein Nabati",
  "Sayuran A",
  "Sayuran B",
  "Buah",
  "Susu",
  "Minyak",
];

export default function MealPlanPage() {
  const { user, setUser, loading: sessionLoading, error: sessionError, refreshSession } =
    useGuestSession();
  const [plan, setPlan] = useState<MealPlanResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [seed, setSeed] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeSlot, setActiveSlot] = useState<string>("ALL");
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [showDbmpMatrix, setShowDbmpMatrix] = useState(false);

  const [swapTarget, setSwapTarget] = useState<MealPlanItemDTO | null>(null);
  const [candidates, setCandidates] = useState<SwapCandidateDTO[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [applyingSwap, setApplyingSwap] = useState(false);

  const loadLatestPlan = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getLatestMealPlan();
      setPlan(res);
      setErrorMsg(null);
    } catch (err) {
      setPlan(null);
      if (!(err instanceof ApiClientError && err.status === 404)) {
        setErrorMsg(
          err instanceof ApiClientError ? err.message : "Gagal memuat rencana menu dari server.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    loadLatestPlan();
  }, [user, loadLatestPlan]);

  useEffect(() => {
    if (!plan) return;
    try {
      const raw = localStorage.getItem(`melimeal-eaten-${plan.id}`);
      setCheckedItems(raw ? JSON.parse(raw) : {});
    } catch {
      setCheckedItems({});
    }
  }, [plan]);

  const toggleItemChecked = (itemId: string) => {
    if (!plan) return;
    setCheckedItems((prev) => {
      const next = { ...prev, [itemId]: !prev[itemId] };
      try {
        localStorage.setItem(`melimeal-eaten-${plan.id}`, JSON.stringify(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  };

  const handleGenerate = async (nextSeed: number) => {
    setErrorMsg(null);
    setGenerating(true);
    try {
      const next = await api.generateMealPlan(nextSeed);
      setPlan(next);
      setSeed(nextSeed);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Gagal menyusun menu harian.");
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

  if (sessionLoading || loading) {
    return (
      <AppShell user={user}>
        <div className="py-16 flex justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--ink-muted)]" />
        </div>
      </AppShell>
    );
  }

  if (sessionError) {
    return (
      <AppShell user={user}>
        <div className="py-12 max-w-md mx-auto space-y-4">
          <h1 className="font-serif text-2xl text-[var(--ink)]">Koneksi belum tersambung</h1>
          <p className="text-sm text-[var(--ink-muted)]">{sessionError}</p>
          <Button onClick={refreshSession}>Muat ulang</Button>
        </div>
      </AppShell>
    );
  }

  if (!plan) {
    return (
      <AppShell user={user}>
        <QuickStartEmptyState
          title="Menu harian 5 waktu"
          description="Pilih salah satu profil contoh untuk melihat rekomendasi menu harian lengkap, atau isi data tubuh Anda sendiri."
          onInitialized={async () => {
            await refreshSession();
            await loadLatestPlan();
          }}
        />
      </AppShell>
    );
  }

  const allItems = plan.slots.flatMap((s) => s.items);
  const eatenCount = allItems.filter((i) => checkedItems[i.id]).length;
  const eatenKcal = allItems
    .filter((i) => checkedItems[i.id])
    .reduce((acc, item) => acc + item.kcal, 0);
  const progressPct = Math.min(100, Math.round((eatenKcal / Math.max(1, plan.actual_kcal)) * 100));

  const visibleSlots =
    activeSlot === "ALL" ? plan.slots : plan.slots.filter((s) => s.slot_name === activeSlot);

  return (
    <AppShell
      user={user}
      onSessionReset={(fresh) => {
        setUser(fresh);
        setPlan(null);
      }}
    >
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border)] pb-6">
          <div className="space-y-1.5">
            <p className="text-xs text-[var(--ink-muted)]">{plan.perkeni_group_code}</p>
            <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[var(--ink)]">
              Menu harian
            </h1>
          </div>
          <div className="no-print flex items-center gap-3">
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak</span>
            </Button>
            <Button size="sm" disabled={generating} onClick={() => handleGenerate(seed + 1)}>
              <RefreshCw className={cn("h-3.5 w-3.5", generating && "animate-spin")} />
              <span>Variasi baru</span>
            </Button>
          </div>
        </div>

        {errorMsg && (
          <p role="alert" className="text-xs text-[var(--status-danger)]">
            {errorMsg}
          </p>
        )}

        {plan.warnings.length > 0 && (
          <div className="text-xs text-[var(--status-warn)] space-y-1">
            {plan.warnings.map((w) => (
              <p key={w}>{w}</p>
            ))}
          </div>
        )}

        {/* Open Telemetry Row + Progress */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-6 pb-6 border-b border-[var(--border)]">
          <div className="col-span-2 lg:col-span-1 space-y-2">
            <p className="text-xs text-[var(--ink-muted)]">
              Checklist ({eatenCount}/{allItems.length})
            </p>
            <div className="h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full bg-[var(--accent)] transition-all duration-200"
              />
            </div>
            <p className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
              {formatInt(eatenKcal)} / {formatInt(plan.actual_kcal)} kkal
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="text-xs text-[var(--ink-muted)]">Energi menu</p>
            <p className="text-lg font-medium font-mono tabular-nums text-[var(--ink)]">
              {formatInt(plan.actual_kcal)}
              <span className="text-xs text-[var(--ink-muted)]"> / {formatInt(plan.target_kcal)}</span>
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="text-xs text-[var(--ink-muted)]">Karbo / serat</p>
            <p className="text-lg font-medium font-mono tabular-nums text-[var(--ink)]">
              {formatNumber(plan.actual_carbs_g, 0)}g
              <span className="text-xs text-[var(--ink-muted)]"> / {formatNumber(plan.actual_fiber_g, 0)}g</span>
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="text-xs text-[var(--ink-muted)]">Natrium</p>
            <p className="text-lg font-medium font-mono tabular-nums text-[var(--ink)]">
              {formatInt(plan.actual_sodium_mg)}
              <span className="text-xs text-[var(--ink-muted)]"> / ≤{formatInt(plan.max_sodium_mg)}</span>
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="text-xs text-[var(--ink-muted)]">Beban glikemik</p>
            <div className="flex items-center gap-2">
              <span className="text-lg font-medium font-mono tabular-nums text-[var(--ink)]">
                {formatNumber(plan.daily_glycemic.total_gl, 1)}
              </span>
              <Badge tone={giBadgeTone(plan.daily_glycemic.gl_category)}>
                {plan.daily_glycemic.gl_category}
              </Badge>
            </div>
          </div>
        </div>

        {/* Clean Underline Slot Filter Tabs */}
        <div className="no-print flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-[var(--border)]">
          <button
            type="button"
            onClick={() => setActiveSlot("ALL")}
            className={cn(
              "pb-2.5 text-sm border-b-[1.5px] -mb-px transition-colors cursor-pointer whitespace-nowrap",
              activeSlot === "ALL"
                ? "border-[var(--ink)] text-[var(--ink)] font-medium"
                : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]",
            )}
          >
            Semua jadwal
          </button>
          {plan.slots.map((slot) => {
            const active = activeSlot === slot.slot_name;
            return (
              <button
                key={slot.slot_name}
                type="button"
                onClick={() => setActiveSlot(slot.slot_name)}
                className={cn(
                  "pb-2.5 text-sm border-b-[1.5px] -mb-px transition-colors cursor-pointer whitespace-nowrap",
                  active
                    ? "border-[var(--ink)] text-[var(--ink)] font-medium"
                    : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]",
                )}
              >
                {slot.slot_name}
              </button>
            );
          })}
        </div>

        {/* Open Hairline Meal Sections */}
        <div className="space-y-10">
          {visibleSlots.map((slot) => (
            <section key={slot.slot_name} className="space-y-3 print-break-inside-avoid">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-2 border-b border-[var(--ink)]/20">
                <div className="flex items-baseline gap-3 flex-wrap">
                  <h2 className="font-serif text-xl font-normal text-[var(--ink)]">
                    {slot.slot_name}
                  </h2>
                  <Badge tone={giBadgeTone(slot.glycemic.gl_category)}>
                    GL {formatNumber(slot.glycemic.total_gl, 1)}
                  </Badge>
                  <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                    GI {formatNumber(slot.glycemic.weighted_gi, 0)}
                  </span>
                </div>
                <p className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                  {formatInt(slot.actual_kcal)} / {formatInt(slot.target_kcal)} kkal · KH{" "}
                  {formatNumber(slot.carbs_g, 0)}g · Na {formatInt(slot.sodium_mg)}mg
                </p>
              </div>

              <div className="divide-y divide-[var(--border)]">
                {slot.items.map((item) => {
                  const eaten = Boolean(checkedItems[item.id]);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleItemChecked(item.id)}
                          aria-label={
                            eaten
                              ? `Tandai ${item.food_name} belum dimakan`
                              : `Tandai ${item.food_name} sudah dimakan`
                          }
                          className={cn(
                            "no-print mt-0.5 h-5 w-5 rounded-full border flex items-center justify-center shrink-0 transition-colors cursor-pointer",
                            eaten
                              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                              : "border-[var(--border)] hover:border-[var(--ink)]",
                          )}
                        >
                          {eaten && <Check className="h-3 w-3" />}
                        </button>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <p
                              className={cn(
                                "text-sm font-medium",
                                eaten ? "line-through text-[var(--ink-muted)]" : "text-[var(--ink)]",
                              )}
                            >
                              {item.food_name}
                            </p>
                            <span className="text-xs text-[var(--ink-muted)]">
                              {DBMP_GROUP_LABELS[item.dbmp_group] || item.dbmp_group}
                            </span>
                          </div>
                          <p className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                            {item.urt_label} · {formatInt(item.kcal)} kkal · KH{" "}
                            {formatNumber(item.carbs_g, 1)}g · GI {formatInt(item.gi_value)}
                          </p>
                        </div>
                      </div>

                      <div className="no-print pl-8 sm:pl-0 shrink-0">
                        <button
                          type="button"
                          onClick={() => openSwapModal(item)}
                          className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] underline underline-offset-4 decoration-[var(--border)] hover:decoration-[var(--ink)] transition-colors cursor-pointer"
                        >
                          Tukar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Collapsible DBMP Matrix */}
        <section className="border-t border-[var(--border)] pt-6 print-break-inside-avoid">
          <button
            type="button"
            onClick={() => setShowDbmpMatrix((v) => !v)}
            className="w-full flex items-center justify-between text-left py-1 cursor-pointer"
          >
            <div>
              <h2 className="text-sm font-medium text-[var(--ink)]">
                Matriks satuan penukar DBMP (8 golongan)
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Rincian teknis Kemenkes RI untuk evaluasi ahli gizi
              </p>
            </div>
            {showDbmpMatrix ? (
              <ChevronUp className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
            )}
          </button>

          {showDbmpMatrix && (
            <div className="mt-4 overflow-x-auto border-t border-[var(--border)]">
              <table className="w-full text-left text-xs">
                <thead className="text-[var(--ink-muted)] border-b border-[var(--border)]">
                  <tr>
                    <th className="py-2.5 pr-4 font-medium">Waktu</th>
                    {DBMP_COLUMNS.map((col) => (
                      <th key={col} className="py-2.5 px-2.5 font-medium text-right">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {plan.slots.map((slot) => (
                    <tr key={slot.slot_name}>
                      <td className="py-2.5 pr-4 font-medium text-[var(--ink)]">{slot.slot_name}</td>
                      {DBMP_COLUMNS.map((col) => (
                        <td key={col} className="py-2.5 px-2.5 font-mono tabular-nums text-right">
                          {slot.dbmp_summary[col]
                            ? `${formatNumber(slot.dbmp_summary[col], 1)}P`
                            : "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="font-medium">
                    <td className="py-2.5 pr-4 text-[var(--ink)]">Total</td>
                    {DBMP_COLUMNS.map((col) => (
                      <td
                        key={col}
                        className="py-2.5 px-2.5 font-mono tabular-nums text-right text-[var(--accent)]"
                      >
                        {formatNumber(plan.daily_dbmp_summary[col] || 0, 1)}P
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Swapper Dialog */}
      <Dialog
        open={swapTarget !== null}
        onClose={() => setSwapTarget(null)}
        title={swapTarget ? `Ganti ${swapTarget.food_name}` : "Tukar Menu"}
        subtitle={
          swapTarget
            ? `${DBMP_GROUP_LABELS[swapTarget.dbmp_group] || swapTarget.dbmp_group} · ${swapTarget.urt_label} (${formatInt(swapTarget.kcal)} kkal)`
            : undefined
        }
      >
        {loadingCandidates ? (
          <div className="py-8 flex justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--ink-muted)]" />
          </div>
        ) : candidates.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)] py-4">
            Tidak ada bahan makanan alternatif lain yang sesuai pantangan untuk slot ini.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {candidates.map((cand) => (
              <div
                key={cand.food_id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <p className="text-sm font-medium text-[var(--ink)]">{cand.name}</p>
                    <Badge tone={cand.safe_for_profile ? "ok" : "danger"}>
                      {cand.safe_for_profile ? "Sesuai profil" : "Melebihi batas"}
                    </Badge>
                  </div>
                  <p className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                    {cand.urt_label} · {formatInt(cand.kcal)} kkal · GL {formatNumber(cand.gl_value, 1)}
                  </p>
                </div>

                <Button
                  size="sm"
                  disabled={!cand.safe_for_profile || applyingSwap}
                  onClick={() => handleApplySwap(cand)}
                  className="shrink-0"
                >
                  Pilih
                </Button>
              </div>
            ))}
          </div>
        )}
      </Dialog>
    </AppShell>
  );
}
