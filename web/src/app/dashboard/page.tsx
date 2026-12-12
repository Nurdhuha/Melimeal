"use client";

import Link from "next/link";
import { ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { QuickStartEmptyState } from "@/components/layout/QuickStartEmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
          <Loader2 className="h-5 w-5 animate-spin text-[var(--ink-muted)]" />
        </div>
      </AppShell>
    );
  }

  if (sessionError || loadError) {
    return (
      <AppShell user={user}>
        <div className="py-12 max-w-md mx-auto space-y-4">
          <h1 className="font-serif text-2xl text-[var(--ink)]">Gagal memuat ringkasan</h1>
          <p className="text-sm text-[var(--status-danger)]">{sessionError || loadError}</p>
          <Button onClick={() => (sessionError ? refreshSession() : loadProfile())}>
            Muat ulang
          </Button>
        </div>
      </AppShell>
    );
  }

  if (!profile) {
    return (
      <AppShell user={user}>
        <QuickStartEmptyState
          title="Ringkasan kebutuhan gizi"
          description="Pilih salah satu contoh kondisi di bawah untuk melihat perhitungan lengkap, atau isi profil tubuh Anda sendiri."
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
      <div className="space-y-12">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border)] pb-6">
          <div className="space-y-1.5">
            <p className="text-xs text-[var(--ink-muted)]">{profile.diabetes_type}</p>
            <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[var(--ink)]">
              Ringkasan gizi{greetingName}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/assessment"
              className="text-sm text-[var(--ink-muted)] hover:text-[var(--ink)] underline underline-offset-4 decoration-[var(--border)] hover:decoration-[var(--ink)]"
            >
              Ubah profil
            </Link>
            <Link href="/meal-plan">
              <Button size="sm">Buka menu harian</Button>
            </Link>
          </div>
        </div>

        {/* Open KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-1 min-w-0">
            <p className="text-xs text-[var(--ink-muted)]">Kebutuhan energi</p>
            <p className="font-serif text-4xl font-normal tabular-nums text-[var(--accent)]">
              {formatInt(energy.target_kcal)}
            </p>
            <p className="text-xs text-[var(--ink-muted)]">{energy.perkeni_group_code}</p>
          </div>

          <div className="space-y-1 min-w-0">
            <p className="text-xs text-[var(--ink-muted)]">Indeks massa tubuh</p>
            <p className="font-serif text-4xl font-normal tabular-nums text-[var(--ink)]">
              {formatNumber(anthropometry.bmi, 1)}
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
          </div>

          <div className="space-y-1 min-w-0">
            <p className="text-xs text-[var(--ink-muted)]">Berat badan ideal</p>
            <p className="font-serif text-4xl font-normal tabular-nums text-[var(--ink)]">
              {formatNumber(anthropometry.bbi_kg, 1)}
              <span className="font-sans text-sm text-[var(--ink-muted)] ml-1">kg</span>
            </p>
            <p className="text-xs text-[var(--ink-muted)]">
              Aktual {formatNumber(profile.weight_kg, 1)} kg · {formatNumber(profile.height_cm, 0)} cm
            </p>
          </div>

          <div className="space-y-1 min-w-0">
            <p className="text-xs text-[var(--ink-muted)]">Batas natrium</p>
            <p className="font-serif text-4xl font-normal tabular-nums text-[var(--ink)]">
              {formatInt(nutrient_targets.sodium_max_mg)}
              <span className="font-sans text-sm text-[var(--ink-muted)] ml-1">mg</span>
            </p>
            <p className="text-xs text-[var(--ink-muted)] font-mono tabular-nums">
              GI ≤ {formatInt(nutrient_targets.target_weighted_gi_max)} · GL ≤{" "}
              {formatInt(nutrient_targets.max_meal_gl)}
            </p>
          </div>
        </div>

        {/* Macro & 5-Meal Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 border-t border-[var(--border)] pt-10">
          <div className="lg:col-span-6 space-y-5 min-w-0">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-medium text-[var(--ink)]">Target makronutrien harian</h2>
              <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                {carbPct}% KH · {protPct}% P · {fatPct}% L
              </span>
            </div>

            <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-[var(--surface-subtle)]">
              <div style={{ width: `${carbPct}%` }} className="bg-[var(--ink)] h-full" />
              <div style={{ width: `${protPct}%` }} className="bg-[var(--accent)] h-full" />
              <div style={{ width: `${fatPct}%` }} className="bg-[var(--ink-muted)]/45 h-full" />
            </div>

            <dl className="divide-y divide-[var(--border)] border-t border-[var(--border)] text-sm">
              <div className="flex justify-between py-2.5">
                <dt className="text-[var(--ink-muted)]">Karbohidrat</dt>
                <dd className="font-mono tabular-nums text-[var(--ink)]">
                  {formatInt(nutrient_targets.carb_target_g)} g{" "}
                  <span className="text-xs text-[var(--ink-muted)]">
                    ({formatInt(nutrient_targets.carb_min_g)}–{formatInt(nutrient_targets.carb_max_g)} g)
                  </span>
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[var(--ink-muted)]">Protein</dt>
                <dd className="font-mono tabular-nums text-[var(--ink)]">
                  {formatInt(nutrient_targets.protein_target_g)} g{" "}
                  <span className="text-xs text-[var(--ink-muted)]">
                    ({formatInt(nutrient_targets.protein_min_g)}–{formatInt(nutrient_targets.protein_max_g)} g)
                  </span>
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[var(--ink-muted)]">Lemak total</dt>
                <dd className="font-mono tabular-nums text-[var(--ink)]">
                  {formatInt(nutrient_targets.fat_target_g)} g{" "}
                  <span className="text-xs text-[var(--ink-muted)]">
                    (jenuh ≤ {formatNumber(nutrient_targets.saturated_fat_max_g, 1)} g)
                  </span>
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[var(--ink-muted)]">Serat / Kolesterol</dt>
                <dd className="font-mono tabular-nums text-[var(--ink)]">
                  ≥ {formatInt(nutrient_targets.fiber_min_g)} g / ≤{" "}
                  {formatInt(nutrient_targets.cholesterol_max_mg)} mg
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-6 lg:border-l lg:border-[var(--border)] lg:pl-10 space-y-5 min-w-0">
            <h2 className="text-sm font-medium text-[var(--ink)]">Pembagian 5 waktu makan</h2>
            <div className="space-y-3.5 text-sm">
              {SLOT_SHARES.map((slot) => {
                const slotKcal = energy.target_kcal * slot.share;
                const slotCarb = nutrient_targets.slot_carb_targets_g[slot.name];
                return (
                  <div key={slot.name} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-[var(--ink)]">
                        {slot.name}{" "}
                        <span className="text-[var(--ink-muted)]">
                          ({Math.round(slot.share * 100)}%)
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-[var(--ink-muted)]">
                        {formatInt(slotKcal)} kkal
                        {slotCarb ? ` · ~${formatInt(slotCarb)}g KH` : ""}
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                      <div
                        style={{ width: `${slot.share * 100 * 2.5}%` }}
                        className="h-full bg-[var(--ink)]/75"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-[var(--ink-muted)] pt-2">
              Klasifikasi Kemenkes RI: <span className="text-[var(--ink)]">{anthropometry.kemenkes_category}</span>
            </p>
          </div>
        </div>

        {/* Clinical Guardrails (Flat Hairline List) */}
        {guardrails.length > 0 && (
          <section className="border-t border-[var(--border)] pt-8 space-y-4">
            <h2 className="text-sm font-medium text-[var(--ink)]">Catatan keamanan medis aktif</h2>
            <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {guardrails.map((g) => (
                <div key={g.code} className="py-4 space-y-1">
                  <Badge
                    tone={
                      g.severity === "critical"
                        ? "danger"
                        : g.severity === "warning"
                          ? "warn"
                          : "teal"
                    }
                    className="whitespace-normal"
                  >
                    {g.title}
                  </Badge>
                  <p className="text-sm text-[var(--ink-muted)] leading-relaxed max-w-3xl">
                    {g.detail}
                  </p>
                  <p className="text-xs font-mono text-[var(--ink-muted)]/80">{g.citation}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Collapsible Audit Trail */}
        <section className="border-t border-[var(--border)] pt-6">
          <button
            type="button"
            onClick={() => setAuditExpanded((v) => !v)}
            className="w-full flex items-center justify-between text-left py-1 cursor-pointer"
          >
            <div>
              <h2 className="text-sm font-medium text-[var(--ink)]">
                Rincian rumus perhitungan kalori (PERKENI 2021/2024)
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Pembanding Mifflin-St Jeor: {formatInt(energy.mifflin_tdee_kcal)} kkal
              </p>
            </div>
            {auditExpanded ? (
              <ChevronUp className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
            )}
          </button>

          {auditExpanded && (
            <div className="mt-4 overflow-x-auto border-t border-[var(--border)]">
              <table className="w-full text-left text-xs">
                <thead className="text-[var(--ink-muted)] border-b border-[var(--border)]">
                  <tr>
                    <th className="py-2.5 pr-4 font-medium">Tahap</th>
                    <th className="py-2.5 px-3 font-medium">Rumus</th>
                    <th className="py-2.5 px-3 font-medium text-right">Delta</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {energy.audit_steps.map((s) => (
                    <tr key={s.step}>
                      <td className="py-3 pr-4 font-medium text-[var(--ink)]">{s.step}</td>
                      <td className="py-3 px-3 font-mono text-[var(--ink-muted)]">{s.formula}</td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right">
                        {s.kcal_delta > 0
                          ? `+${formatNumber(s.kcal_delta, 1)}`
                          : formatNumber(s.kcal_delta, 1)}
                      </td>
                      <td className="py-3 pl-3 font-mono tabular-nums font-medium text-right text-[var(--ink)]">
                        {formatNumber(s.running_kcal, 1)} kkal
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
