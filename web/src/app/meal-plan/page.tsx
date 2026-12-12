"use client";

import {
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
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
import { Surface } from "@/components/ui/surface";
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

  // Interactive UI controls
  const [activeSlot, setActiveSlot] = useState<string>("ALL");
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [showDbmpMatrix, setShowDbmpMatrix] = useState(false);

  // Swap Modal state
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

  // Restore interactive eaten-meal checklist per plan from localStorage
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
        // Ignore storage failure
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
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
        </div>
      </AppShell>
    );
  }

  if (sessionError) {
    return (
      <AppShell user={user}>
        <Surface className="p-8 text-center space-y-4 max-w-lg mx-auto my-8">
          <h1 className="text-xl font-bold text-[var(--ink)]">Koneksi Belum Tersambung</h1>
          <p className="text-sm text-[var(--ink-muted)]">{sessionError}</p>
          <Button onClick={refreshSession}>Muat Ulang</Button>
        </Surface>
      </AppShell>
    );
  }

  if (!plan) {
    return (
      <AppShell user={user}>
        <QuickStartEmptyState
          title="Menu Harian Anda Siap Disusun"
          description="Pilih salah satu profil contoh di bawah untuk langsung melihat jadwal makan 5 waktu lengkap dengan fitur tukar menu 1 klik, atau hitung data tubuh Anda sendiri."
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
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Badge tone="teal">{plan.perkeni_group_code}</Badge>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)] mt-1.5">
              Menu Harian & Penukar Makanan
            </h1>
            <p className="text-xs sm:text-sm text-[var(--ink-muted)]">
              Centang makanan yang sudah Anda santap atau klik <strong>Tukar</strong> untuk mengganti hidangan sesuai selera.
            </p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak / PDF</span>
            </Button>
            <Button size="sm" disabled={generating} onClick={() => handleGenerate(seed + 1)}>
              <RefreshCw className={cn("h-3.5 w-3.5", generating && "animate-spin")} />
              <span>Acak Variasi Baru</span>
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

        {/* Daily Progress + Telemetry Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          <Surface className="lg:col-span-4 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--ink)]">Checklist Makan Hari Ini</span>
              <span className="font-mono tabular-nums text-[var(--accent)] font-semibold">
                {eatenCount}/{allItems.length} item ({progressPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[var(--surface-subtle)] border border-[var(--border)] overflow-hidden">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full bg-[var(--accent)] transition-all duration-200"
              />
            </div>
            <p className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
              Terpenuhi {formatInt(eatenKcal)} dari {formatInt(plan.actual_kcal)} kkal
            </p>
          </Surface>

          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Surface className="p-3.5">
              <p className="text-[11px] text-[var(--ink-muted)]">Kalori / Target</p>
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
                  / {formatNumber(plan.actual_fiber_g, 0)}g
                </span>
              </p>
            </Surface>
            <Surface className="p-3.5">
              <p className="text-[11px] text-[var(--ink-muted)]">Natrium Harian</p>
              <p className="text-base font-bold font-mono tabular-nums mt-0.5">
                {formatInt(plan.actual_sodium_mg)}{" "}
                <span className="text-xs font-normal text-[var(--ink-muted)]">
                  / ≤{formatInt(plan.max_sodium_mg)}
                </span>
              </p>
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
        </div>

        {/* Interactive Meal Slot Filter Tabs */}
        <div className="no-print flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveSlot("ALL")}
            className={cn(
              "rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer min-h-[38px]",
              activeSlot === "ALL"
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]",
            )}
          >
            Semua (5 Jadwal)
          </button>
          {plan.slots.map((slot) => {
            const active = activeSlot === slot.slot_name;
            const slotDone = slot.items.every((i) => checkedItems[i.id]) && slot.items.length > 0;
            return (
              <button
                key={slot.slot_name}
                type="button"
                onClick={() => setActiveSlot(slot.slot_name)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer min-h-[38px]",
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]",
                )}
              >
                {slotDone && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                <span>{slot.slot_name}</span>
              </button>
            );
          })}
        </div>

        {/* Meal Slot Cards */}
        <div className="space-y-4">
          {visibleSlots.map((slot) => (
            <Surface key={slot.slot_name} className="overflow-hidden print-break-inside-avoid">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-5 py-3.5 border-b border-[var(--border)] bg-[var(--surface-subtle)]/50">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-sm font-semibold text-[var(--ink)]">{slot.slot_name}</h2>
                  <Badge tone={giBadgeTone(slot.glycemic.gl_category)}>
                    GL {formatNumber(slot.glycemic.total_gl, 1)} ({slot.glycemic.gl_category})
                  </Badge>
                  <Badge tone="neutral">GI {formatNumber(slot.glycemic.weighted_gi, 0)}</Badge>
                </div>
                <div className="flex items-center gap-3 sm:gap-4 text-xs font-mono tabular-nums text-[var(--ink-muted)] flex-wrap">
                  <span>
                    <strong className="text-[var(--ink)]">{formatInt(slot.actual_kcal)}</strong> /{" "}
                    {formatInt(slot.target_kcal)} kkal
                  </span>
                  <span>KH {formatNumber(slot.carbs_g, 1)} g</span>
                  <span>P {formatNumber(slot.protein_g, 1)} g</span>
                  <span>Na {formatInt(slot.sodium_mg)} mg</span>
                </div>
              </div>

              <div className="divide-y divide-[var(--border)]">
                {slot.items.map((item) => {
                  const eaten = Boolean(checkedItems[item.id]);
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-3.5 transition-colors",
                        eaten ? "bg-[var(--accent-soft)]/30" : "hover:bg-[var(--surface-subtle)]/40",
                      )}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleItemChecked(item.id)}
                          aria-label={eaten ? `Tandai ${item.food_name} belum dimakan` : `Tandai ${item.food_name} sudah dimakan`}
                          className="no-print mt-0.5 text-[var(--accent)] hover:opacity-80 cursor-pointer shrink-0 min-h-[24px] min-w-[24px] flex items-center justify-center"
                        >
                          {eaten ? (
                            <CheckCircle2 className="h-5 w-5" />
                          ) : (
                            <Circle className="h-5 w-5 text-[var(--ink-muted)]" />
                          )}
                        </button>
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p
                              className={cn(
                                "text-sm font-semibold",
                                eaten
                                  ? "line-through text-[var(--ink-muted)]"
                                  : "text-[var(--ink)]",
                              )}
                            >
                              {item.food_name}
                            </p>
                            <span className="text-[11px] px-2 py-0.5 rounded bg-[var(--surface-subtle)] text-[var(--ink-muted)] border border-[var(--border)]">
                              {DBMP_GROUP_LABELS[item.dbmp_group] || item.dbmp_group}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--ink)] font-mono tabular-nums">
                            Porsi: <strong>{item.urt_label}</strong>
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                            {formatInt(item.kcal)} kkal • KH {formatNumber(item.carbs_g, 1)}g • Serat{" "}
                            {formatNumber(item.fiber_g, 1)}g • GI {formatInt(item.gi_value)} • GL{" "}
                            {formatNumber(item.gl_value, 1)}
                          </p>
                        </div>
                      </div>

                      <div className="no-print flex items-center justify-end sm:shrink-0 pl-8 sm:pl-0">
                        <button
                          type="button"
                          onClick={() => openSwapModal(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-all duration-150 active:scale-[0.98] cursor-pointer min-h-[38px]"
                        >
                          <ArrowLeftRight className="h-3.5 w-3.5" />
                          <span>Tukar Makanan</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Surface>
          ))}
        </div>

        {/* Collapsible DBMP 8-Group Exchange Matrix */}
        <Surface className="overflow-hidden print-break-inside-avoid">
          <button
            type="button"
            onClick={() => setShowDbmpMatrix((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-[var(--surface-subtle)]/60 transition-colors cursor-pointer"
          >
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                Lihat Matriks Satuan Penukar DBMP (8 Golongan Kemenkes RI)
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Rincian teknis jumlah satuan penukar (P) untuk evaluasi ahli gizi atau mahasiswa gizi.
              </p>
            </div>
            {showDbmpMatrix ? (
              <ChevronUp className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
            )}
          </button>

          {showDbmpMatrix && (
            <div className="border-t border-[var(--border)] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--surface-subtle)] text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Waktu Makan</th>
                    {DBMP_COLUMNS.map((col) => (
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
                      {DBMP_COLUMNS.map((col) => (
                        <td key={col} className="py-2.5 px-3 font-mono tabular-nums text-right">
                          {slot.dbmp_summary[col]
                            ? `${formatNumber(slot.dbmp_summary[col], 1)}P`
                            : "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="bg-[var(--surface-subtle)]/70 font-semibold">
                    <td className="py-2.5 px-4 text-[var(--ink)]">Total Menu Aktual</td>
                    {DBMP_COLUMNS.map((col) => (
                      <td
                        key={col}
                        className="py-2.5 px-3 font-mono tabular-nums text-right text-[var(--accent)]"
                      >
                        {formatNumber(plan.daily_dbmp_summary[col] || 0, 1)}P
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </Surface>
      </div>

      {/* 1-Click Food Swapper Modal */}
      <Dialog
        open={swapTarget !== null}
        onClose={() => setSwapTarget(null)}
        title={swapTarget ? `Pilih Pengganti untuk ${swapTarget.food_name}` : "Tukar Menu"}
        subtitle={
          swapTarget
            ? `Kelompok ${DBMP_GROUP_LABELS[swapTarget.dbmp_group] || swapTarget.dbmp_group} • Saat ini ${swapTarget.urt_label} (${formatInt(swapTarget.kcal)} kkal, GL ${formatNumber(swapTarget.gl_value, 1)})`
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
                    {cand.safe_for_profile ? (
                      <Badge tone="ok">Sesuai Profil</Badge>
                    ) : (
                      <Badge tone="danger">Melebihi batas natrium/protein</Badge>
                    )}
                  </div>
                  <p className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                    {cand.urt_label} • {formatInt(cand.kcal)} kkal • KH {formatNumber(cand.carbs_g, 1)}g • GI{" "}
                    {formatInt(cand.gi_value)} • GL {formatNumber(cand.gl_value, 1)}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                    Selisih: {cand.delta_kcal >= 0 ? "+" : ""}
                    {formatInt(cand.delta_kcal)} kkal | GL {cand.delta_gl >= 0 ? "+" : ""}
                    {formatNumber(cand.delta_gl, 1)} | Garam {cand.delta_sodium_mg >= 0 ? "+" : ""}
                    {formatInt(cand.delta_sodium_mg)} mg
                  </p>
                </div>

                <Button
                  size="sm"
                  disabled={!cand.safe_for_profile || applyingSwap}
                  onClick={() => handleApplySwap(cand)}
                  className="shrink-0"
                >
                  Pilih Ini
                </Button>
              </div>
            ))}
          </div>
        )}
      </Dialog>
    </AppShell>
  );
}
