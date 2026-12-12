"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  ShieldAlert,
  SlidersHorizontal,
  UtensilsCrossed,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { QuickStartEmptyState } from "@/components/layout/QuickStartEmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { api, ApiClientError } from "@/lib/api-client";
import { formatInt, formatNumber } from "@/lib/format";
import type { ProfileResponse } from "@/lib/types";
import { useGuestSession } from "@/lib/useAuth";

const SLOT_SHARES = [
  { name: "Sarapan", share: 0.2 },
  { name: "Selingan Pagi", share: 0.1 },
  { name: "Makan Siang", share: 0.3 },
  { name: "Selingan Sore", share: 0.15 },
  { name: "Makan Malam", share: 0.25 },
];

export default function DashboardPage() {
  const { user, setUser, loading: sessionLoading, error: sessionError, refreshSession } =
    useGuestSession();
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [auditExpanded, setAuditExpanded] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const p = await api.getProfile();
      setProfile(p);
      setLoadError(null);
    } catch (err) {
      setProfile(null);
      if (err instanceof ApiClientError && err.status === 404) {
        setLoadError(null);
      } else {
        setLoadError(
          err instanceof ApiClientError
            ? err.message
            : "Gagal memuat ringkasan gizi dari server.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    loadProfile();
  }, [user, loadProfile]);

  if (sessionLoading || loading) {
    return (
      <AppShell user={user}>
        <div className="py-16 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
        </div>
      </AppShell>
    );
  }

  if (sessionError || loadError) {
    return (
      <AppShell user={user}>
        <Surface className="p-8 text-center space-y-4 max-w-lg mx-auto my-8">
          <h1 className="text-xl font-bold text-[var(--ink)]">Gagal Memuat Ringkasan</h1>
          <p className="text-sm text-red-700 dark:text-red-300">{sessionError || loadError}</p>
          <Button onClick={() => (sessionError ? refreshSession() : loadProfile())}>
            Muat Ulang
          </Button>
        </Surface>
      </AppShell>
    );
  }

  if (!profile) {
    return (
      <AppShell user={user}>
        <QuickStartEmptyState
          title="Ringkasan Kebutuhan Gizi Belum Dibuat"
          description="Isi data tubuh Anda dalam 2 langkah atau pilih salah satu profil contoh di bawah untuk langsung melihat perhitungan energi dan menu harian."
          onInitialized={async () => {
            await refreshSession();
            await loadProfile();
          }}
        />
      </AppShell>
    );
  }

  const { anthropometry, energy, nutrient_targets, guardrails } = profile.assessment;
  const totalMacroKcal =
    nutrient_targets.carb_target_g * 4 +
    nutrient_targets.protein_target_g * 4 +
    nutrient_targets.fat_target_g * 9;
  const carbPct = Math.round(((nutrient_targets.carb_target_g * 4) / totalMacroKcal) * 100);
  const protPct = Math.round(((nutrient_targets.protein_target_g * 4) / totalMacroKcal) * 100);
  const fatPct = Math.max(0, 100 - carbPct - protPct);
  const greetingName =
    user?.full_name && user.full_name !== "Pengguna Tamu" ? ` — ${user.full_name}` : "";

  return (
    <AppShell
      user={user}
      onSessionReset={(fresh) => {
        setUser(fresh);
        setProfile(null);
      }}
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Badge tone="teal">{profile.diabetes_type}</Badge>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)] mt-1.5">
              Ringkasan Kebutuhan Gizi{greetingName}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/assessment">
              <Button variant="secondary" size="sm">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Ubah Data Tubuh</span>
              </Button>
            </Link>
            <Link href="/meal-plan">
              <Button size="sm">
                <UtensilsCrossed className="h-3.5 w-3.5" />
                <span>Buka Menu Harian</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Surface className="p-4 space-y-1">
            <p className="text-xs text-[var(--ink-muted)]">Target Kalori Harian</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[var(--accent)]">
              {formatInt(energy.target_kcal)}{" "}
              <span className="text-xs font-normal text-[var(--ink-muted)]">kkal</span>
            </p>
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              {energy.perkeni_group_code}
            </p>
          </Surface>

          <Surface className="p-4 space-y-1">
            <p className="text-xs text-[var(--ink-muted)]">Indeks Massa Tubuh</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[var(--ink)]">
              {formatNumber(anthropometry.bmi, 1)}{" "}
              <span className="text-xs font-normal text-[var(--ink-muted)]">kg/m²</span>
            </p>
            <Badge
              tone={
                anthropometry.weight_status === "Normal"
                  ? "ok"
                  : anthropometry.weight_status === "Obesitas"
                    ? "danger"
                    : "warn"
              }
            >
              {anthropometry.bmi_category}
            </Badge>
          </Surface>

          <Surface className="p-4 space-y-1">
            <p className="text-xs text-[var(--ink-muted)]">Berat Badan Ideal</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[var(--ink)]">
              {formatNumber(anthropometry.bbi_kg, 1)}{" "}
              <span className="text-xs font-normal text-[var(--ink-muted)]">kg</span>
            </p>
            <p className="text-[11px] text-[var(--ink-muted)]">
              Saat ini {formatNumber(profile.weight_kg, 1)} kg • {formatNumber(profile.height_cm, 0)} cm
            </p>
          </Surface>

          <Surface className="p-4 space-y-1">
            <p className="text-xs text-[var(--ink-muted)]">Batas Garam & GI</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[var(--ink)]">
              ≤ {formatInt(nutrient_targets.sodium_max_mg)}{" "}
              <span className="text-xs font-normal text-[var(--ink-muted)]">mg</span>
            </p>
            <p className="text-[11px] text-[var(--ink-muted)] font-mono tabular-nums">
              GI ≤ {formatInt(nutrient_targets.target_weighted_gi_max)} • GL ≤{" "}
              {formatInt(nutrient_targets.max_meal_gl)}
            </p>
          </Surface>
        </div>

        {/* Active Clinical Guardrails */}
        {guardrails.length > 0 && (
          <Surface className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Catatan Keamanan Medis Aktif ({guardrails.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {guardrails.map((g) => {
                const Icon =
                  g.severity === "critical"
                    ? ShieldAlert
                    : g.severity === "warning"
                      ? AlertTriangle
                      : Info;
                return (
                  <div
                    key={g.code}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/70 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start gap-2">
                      <Icon
                        className={
                          g.severity === "critical"
                            ? "h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5"
                            : g.severity === "warning"
                              ? "h-4 w-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5"
                              : "h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5"
                        }
                      />
                      <p className="text-xs font-semibold text-[var(--ink)]">{g.title}</p>
                    </div>
                    <p className="text-xs text-[var(--ink-muted)] leading-relaxed">{g.detail}</p>
                    <p className="text-[11px] font-mono text-[var(--ink-muted)]/80">
                      Rujukan: {g.citation}
                    </p>
                  </div>
                );
              })}
            </div>
          </Surface>
        )}

        {/* Macro Distribution & 5-Meal Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Surface className="lg:col-span-7 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                Target Makronutrien Harian
              </h2>
              <span className="text-xs font-mono text-[var(--ink-muted)] tabular-nums">
                {carbPct}% KH / {protPct}% P / {fatPct}% L
              </span>
            </div>

            <div className="h-3 w-full rounded-full overflow-hidden flex bg-[var(--surface-subtle)] border border-[var(--border)]">
              <div style={{ width: `${carbPct}%` }} className="bg-[var(--accent)] h-full" />
              <div style={{ width: `${protPct}%` }} className="bg-[var(--ink)] h-full opacity-75" />
              <div
                style={{ width: `${fatPct}%` }}
                className="bg-amber-600 dark:bg-amber-400 h-full opacity-80"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg border border-[var(--border)] p-3">
                <span className="text-[var(--ink-muted)]">Karbohidrat</span>
                <p className="text-base font-bold font-mono tabular-nums mt-0.5">
                  {formatInt(nutrient_targets.carb_target_g)} g
                </p>
                <p className="text-[11px] text-[var(--ink-muted)] font-mono tabular-nums">
                  {formatInt(nutrient_targets.carb_min_g)}–{formatInt(nutrient_targets.carb_max_g)} g
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] p-3">
                <span className="text-[var(--ink-muted)]">Protein</span>
                <p className="text-base font-bold font-mono tabular-nums mt-0.5">
                  {formatInt(nutrient_targets.protein_target_g)} g
                </p>
                <p className="text-[11px] text-[var(--ink-muted)] font-mono tabular-nums">
                  {formatInt(nutrient_targets.protein_min_g)}–
                  {formatInt(nutrient_targets.protein_max_g)} g
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] p-3">
                <span className="text-[var(--ink-muted)]">Lemak Total</span>
                <p className="text-base font-bold font-mono tabular-nums mt-0.5">
                  {formatInt(nutrient_targets.fat_target_g)} g
                </p>
                <p className="text-[11px] text-[var(--ink-muted)] font-mono tabular-nums">
                  Jenuh ≤ {formatNumber(nutrient_targets.saturated_fat_max_g, 1)} g
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] p-3">
                <span className="text-[var(--ink-muted)]">Serat & Kolesterol</span>
                <p className="text-base font-bold font-mono tabular-nums mt-0.5">
                  ≥ {formatInt(nutrient_targets.fiber_min_g)} g
                </p>
                <p className="text-[11px] text-[var(--ink-muted)] font-mono tabular-nums">
                  Kol. ≤ {formatInt(nutrient_targets.cholesterol_max_mg)} mg
                </p>
              </div>
            </div>
          </Surface>

          <Surface className="lg:col-span-5 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Pembagian Porsi 5 Waktu Makan
            </h2>
            <div className="space-y-2.5 text-xs">
              {SLOT_SHARES.map((slot) => {
                const slotKcal = energy.target_kcal * slot.share;
                const slotCarb = nutrient_targets.slot_carb_targets_g[slot.name];
                return (
                  <div key={slot.name} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium text-[var(--ink)]">
                        {slot.name} ({Math.round(slot.share * 100)}%)
                      </span>
                      <span className="font-mono tabular-nums text-[var(--ink-muted)]">
                        {formatInt(slotKcal)} kkal
                        {slotCarb ? ` • ~${formatInt(slotCarb)}g KH` : ""}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                      <div
                        style={{ width: `${slot.share * 100 * 2.5}%` }}
                        className="h-full rounded-full bg-[var(--accent)]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="pt-2 border-t border-[var(--border)] flex justify-between text-[11px] text-[var(--ink-muted)]">
              <span>Kategori Kemenkes RI</span>
              <span className="font-medium text-[var(--ink)]">{anthropometry.kemenkes_category}</span>
            </div>
          </Surface>
        </div>

        {/* Collapsible Mathematical Audit Trail */}
        <Surface className="overflow-hidden">
          <button
            type="button"
            onClick={() => setAuditExpanded((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-[var(--surface-subtle)]/60 transition-colors cursor-pointer"
          >
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                Lihat Rincian Rumus Perhitungan Kalori (PERKENI 2021/2024)
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Transparansi rumus BBI Broca, koreksi usia, aktivitas, dan perbandingan Mifflin-St Jeor ({formatInt(energy.mifflin_tdee_kcal)} kkal).
              </p>
            </div>
            {auditExpanded ? (
              <ChevronUp className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
            )}
          </button>

          {auditExpanded && (
            <div className="border-t border-[var(--border)] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--surface-subtle)] text-[var(--ink-muted)] uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Tahap Kalkulasi</th>
                    <th className="py-2.5 px-4 font-medium">Rumus Matematis</th>
                    <th className="py-2.5 px-4 font-medium text-right">Delta (kkal)</th>
                    <th className="py-2.5 px-4 font-medium text-right">Total Berjalan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {energy.audit_steps.map((s) => (
                    <tr key={s.step} className="hover:bg-[var(--surface-subtle)]/40">
                      <td className="py-3 px-4 font-medium text-[var(--ink)]">{s.step}</td>
                      <td className="py-3 px-4 font-mono text-[var(--ink-muted)]">{s.formula}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-right">
                        {s.kcal_delta > 0
                          ? `+${formatNumber(s.kcal_delta, 1)}`
                          : formatNumber(s.kcal_delta, 1)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums font-semibold text-right text-[var(--ink)]">
                        {formatNumber(s.running_kcal, 1)} kkal
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Surface>
      </div>
    </AppShell>
  );
}
