"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  ShieldAlert,
  UtensilsCrossed,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { api, ApiClientError } from "@/lib/api-client";
import { formatInt, formatNumber } from "@/lib/format";
import type { ProfileResponse } from "@/lib/types";
import { useRequireAuth } from "@/lib/useAuth";

export default function DashboardPage() {
  const { user, loading: authLoading } = useRequireAuth();
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [auditExpanded, setAuditExpanded] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api
      .getProfile()
      .then((p) => {
        if (!active) return;
        setProfile(p);
        setLoadError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setProfile(null);
        if (err instanceof ApiClientError && err.status === 404) {
          setLoadError(null);
        } else {
          setLoadError(
            err instanceof ApiClientError
              ? err.message
              : "Gagal memuat data profil klinis dari server.",
          );
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (authLoading || !user || loading) {
    return (
      <AppShell user={user}>
        <div className="py-16 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
        </div>
      </AppShell>
    );
  }

  if (loadError) {
    return (
      <AppShell user={user}>
        <Surface className="p-8 text-center space-y-4 max-w-lg mx-auto my-8">
          <h1 className="text-xl font-bold text-[var(--ink)]">Gagal Memuat Blueprint</h1>
          <p className="text-sm text-red-700 dark:text-red-300">{loadError}</p>
          <Button onClick={() => window.location.reload()}>Muat Ulang</Button>
        </Surface>
      </AppShell>
    );
  }

  if (!profile) {
    return (
      <AppShell user={user}>
        <Surface className="p-8 text-center space-y-4 max-w-lg mx-auto my-8">
          <h1 className="text-xl font-bold text-[var(--ink)]">Profil Klinis Belum Diisi</h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Lengkapi data antropometri, biomarker glikemik, obat, dan komorbiditas Anda untuk
            menghitung kebutuhan kalori serta menu diabetes yang aman.
          </p>
          <Link href="/assessment" className="inline-block">
            <Button size="lg">
              <span>Mulai Pengkajian Klinis</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </Surface>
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

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--accent)]">
              Blueprint Metabolik • {profile.diabetes_type}
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
              Ringkasan Klinis {user.full_name}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/assessment">
              <Button variant="secondary" size="sm">
                Perbarui Profil
              </Button>
            </Link>
            <Link href="/meal-plan">
              <Button size="sm">
                <UtensilsCrossed className="h-3.5 w-3.5" />
                <span>Buka Menu Diet Harian</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Surface className="p-4 space-y-1">
            <p className="text-xs text-[var(--ink-muted)]">Kebutuhan Energi PERKENI</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[var(--accent)]">
              {formatInt(energy.target_kcal)}{" "}
              <span className="text-xs font-normal text-[var(--ink-muted)]">kkal</span>
            </p>
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              {energy.perkeni_group_code}
            </p>
          </Surface>

          <Surface className="p-4 space-y-1">
            <p className="text-xs text-[var(--ink-muted)]">Indeks Massa Tubuh (IMT)</p>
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
            <p className="text-xs text-[var(--ink-muted)]">Berat Badan Ideal (Broca)</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[var(--ink)]">
              {formatNumber(anthropometry.bbi_kg, 1)}{" "}
              <span className="text-xs font-normal text-[var(--ink-muted)]">kg</span>
            </p>
            <p className="text-[11px] text-[var(--ink-muted)]">
              Aktual: {formatNumber(profile.weight_kg, 1)} kg • TB {formatNumber(profile.height_cm, 0)} cm
            </p>
          </Surface>

          <Surface className="p-4 space-y-1">
            <p className="text-xs text-[var(--ink-muted)]">Batas Natrium & GI Prioritas</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[var(--ink)]">
              ≤ {formatInt(nutrient_targets.sodium_max_mg)}{" "}
              <span className="text-xs font-normal text-[var(--ink-muted)]">mg</span>
            </p>
            <p className="text-[11px] text-[var(--ink-muted)] font-mono tabular-nums">
              Target GI ≤ {formatInt(nutrient_targets.target_weighted_gi_max)} • GL/makan ≤{" "}
              {formatInt(nutrient_targets.max_meal_gl)}
            </p>
          </Surface>
        </div>

        {/* Active Clinical Guardrails */}
        {guardrails.length > 0 && (
          <Surface className="p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Pengaman Klinis Aktif ({guardrails.length})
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
                      Ref: {g.citation}
                    </p>
                  </div>
                );
              })}
            </div>
          </Surface>
        )}

        {/* Macro Distribution & Clinical Cutoffs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Surface className="lg:col-span-7 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                Distribusi Makronutrien & Target Harian
              </h2>
              <span className="text-xs font-mono text-[var(--ink-muted)] tabular-nums">
                {carbPct}% KH / {protPct}% P / {fatPct}% L
              </span>
            </div>

            <div className="h-3 w-full rounded-full overflow-hidden flex bg-[var(--surface-subtle)] border border-[var(--border)]">
              <div
                style={{ width: `${carbPct}%` }}
                className="bg-[var(--accent)] h-full"
                title={`Karbohidrat ${carbPct}%`}
              />
              <div
                style={{ width: `${protPct}%` }}
                className="bg-[var(--ink)] h-full opacity-75"
                title={`Protein ${protPct}%`}
              />
              <div
                style={{ width: `${fatPct}%` }}
                className="bg-amber-600 dark:bg-amber-400 h-full opacity-80"
                title={`Lemak ${fatPct}%`}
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
                  {formatInt(nutrient_targets.protein_min_g)}–{formatInt(nutrient_targets.protein_max_g)} g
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
              Perbandingan Pemodelan & Klasifikasi
            </h2>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">BMR Mifflin-St Jeor</span>
                <span className="font-mono tabular-nums font-medium">
                  {formatInt(energy.mifflin_bmr_kcal)} kkal
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">TDEE Mifflin-St Jeor (PAL)</span>
                <span className="font-mono tabular-nums font-medium">
                  {formatInt(energy.mifflin_tdee_kcal)} kkal
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">Basis Berat Mifflin</span>
                <span className="font-mono text-right">{energy.mifflin_weight_basis_label}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--border)]">
                <span className="text-[var(--ink-muted)]">Kategori Kemenkes RI</span>
                <span>{anthropometry.kemenkes_category}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-[var(--ink-muted)]">Risiko Obesitas Sentral</span>
                <span>
                  {anthropometry.central_obesity_risk === null
                    ? "Lingkar pinggang belum diisi"
                    : anthropometry.central_obesity_risk
                      ? `Ya (${formatNumber(anthropometry.waist_cm, 1)} cm)`
                      : `Tidak (${formatNumber(anthropometry.waist_cm, 1)} cm)`}
                </span>
              </div>
            </div>
          </Surface>
        </div>

        {/* Expandable Mathematical Audit Trail */}
        <Surface className="overflow-hidden">
          <button
            type="button"
            onClick={() => setAuditExpanded((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-[var(--surface-subtle)]/60 transition-colors cursor-pointer"
          >
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                Jejak Audit Matematis Kebutuhan Kalori (PERKENI 2021/2024)
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Setiap langkah penjumlahan & koreksi dapat diverifikasi ulang secara klinis.
              </p>
            </div>
            {auditExpanded ? (
              <ChevronUp className="h-4 w-4 text-[var(--ink-muted)]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--ink-muted)]" />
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
                        {s.kcal_delta > 0 ? `+${formatNumber(s.kcal_delta, 1)}` : formatNumber(s.kcal_delta, 1)}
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
