"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  Loader2,
  MessageSquareHeart,
  SlidersHorizontal,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  CLINICAL_PRESETS,
  DEFAULT_PROFILE_FORM,
  toggleExclusiveOption,
} from "@/components/assessment/clinical-options";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { api, ApiClientError } from "@/lib/api-client";
import { cn, formatInt, formatNumber } from "@/lib/format";
import type { ClinicalAssessmentDTO, ProfilePayload, Sex, UserDTO } from "@/lib/types";

const QUICK_CONDITIONS = [
  { label: "Hipertensi", kind: "comorbidity" as const },
  { label: "Gangguan Ginjal", kind: "comorbidity" as const },
  { label: "Kolesterol Tinggi", kind: "comorbidity" as const },
  { label: "Insulin", kind: "medication" as const },
];

export default function HomePage() {
  const router = useRouter();
  const [user, setUser] = useState<UserDTO | null>(null);
  const [form, setForm] = useState<ProfilePayload>(DEFAULT_PROFILE_FORM);
  const [activePresetId, setActivePresetId] = useState<string>(CLINICAL_PRESETS[0].id);
  const [preview, setPreview] = useState<ClinicalAssessmentDTO | null>(null);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [creatingPlan, setCreatingPlan] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .ensureGuest()
      .then((guest) => {
        if (active) setUser(guest);
      })
      .catch(() => {
        // Preview still works without guest session cookie
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setPreviewLoading(true);
      api
        .previewAssessment(form)
        .then((res) => {
          if (active) {
            setPreview(res);
            setPreviewLoading(false);
          }
        })
        .catch(() => {
          if (active) setPreviewLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [form]);

  const applyPreset = (presetId: string, payload: ProfilePayload) => {
    setActivePresetId(presetId);
    setForm(payload);
  };

  const toggleConditionChip = (label: string, kind: "comorbidity" | "medication") => {
    setActivePresetId("custom");
    if (kind === "comorbidity") {
      setForm((prev) => ({
        ...prev,
        comorbidities: toggleExclusiveOption(prev.comorbidities, label, "Tidak Ada"),
      }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      medications: toggleExclusiveOption(
        prev.medications,
        label,
        "Tanpa Obat (Modifikasi Gaya Hidup)",
      ),
    }));
  };

  const handleGenerateFromHome = async () => {
    if (creatingPlan) return;
    setCreatingPlan(true);
    setErrorMsg(null);
    try {
      await api.ensureGuest();
      await api.saveProfile(form);
      await api.generateMealPlan(0);
      router.push("/meal-plan");
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : "Gagal menyusun menu harian. Silakan coba lagi.",
      );
      setCreatingPlan(false);
    }
  };

  const totalMacroKcal = preview
    ? preview.nutrient_targets.carb_target_g * 4 +
      preview.nutrient_targets.protein_target_g * 4 +
      preview.nutrient_targets.fat_target_g * 9
    : 1;
  const carbPct = preview
    ? Math.round(((preview.nutrient_targets.carb_target_g * 4) / totalMacroKcal) * 100)
    : 55;
  const protPct = preview
    ? Math.round(((preview.nutrient_targets.protein_target_g * 4) / totalMacroKcal) * 100)
    : 20;
  const fatPct = Math.max(0, 100 - carbPct - protPct);

  return (
    <AppShell
      user={user}
      onSessionReset={(fresh) => {
        setUser(fresh);
        setForm(DEFAULT_PROFILE_FORM);
        setActivePresetId(CLINICAL_PRESETS[0].id);
      }}
    >
      <div className="space-y-10 pb-6">
        {/* Saved Workspace Banner for Returning Visitors */}
        {user?.has_profile && (
          <div className="rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-soft)]/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2 className="h-4 w-4 text-[var(--accent)] shrink-0" />
              <p className="text-xs sm:text-sm text-[var(--ink)]">
                Profil gizi & rencana menu Anda sudah tersimpan otomatis di perangkat ini.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link href="/dashboard">
                <Button variant="secondary" size="sm">
                  Lihat Ringkasan
                </Button>
              </Link>
              <Link href="/meal-plan">
                <Button size="sm">
                  <span>Buka Menu Hari Ini</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* Hero + Interactive Nutrition Calculator */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Friendly Intro + Tactile Interactive Controls */}
          <div className="lg:col-span-7 space-y-5 min-w-0">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="teal">Langsung Pakai • Tanpa Login</Badge>
                <Badge tone="neutral">PERKENI 2021/2024 • Kemenkes TKPI/DBMP</Badge>
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ink)] leading-[1.15]">
                Atur Pola Makan Diabetes Lebih Mudah, Aman & Terukur
              </h1>
              <p className="text-sm sm:text-base text-[var(--ink-muted)] leading-relaxed max-w-2xl">
                Geser berat badan, tinggi, dan kondisi tubuh Anda di bawah untuk melihat kebutuhan
                kalori harian secara langsung, lalu susun menu 5 waktu makan khas Indonesia dalam 1 klik.
              </p>
            </div>

            {/* Interactive Playground Controls */}
            <Surface className="p-4 sm:p-5 space-y-5">
              {/* Quick Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--ink)] flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Coba Cepat Dengan Profil Contoh
                  </span>
                  <span className="text-[11px] text-[var(--ink-muted)]">Klik untuk isi otomatis</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CLINICAL_PRESETS.map((preset) => {
                    const selected = activePresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.id, preset.payload)}
                        className={cn(
                          "text-left rounded-lg border px-3 py-2.5 transition-all duration-150 active:scale-[0.98] cursor-pointer min-h-[44px]",
                          selected
                            ? "border-[var(--accent)] bg-[var(--accent-soft)]/70"
                            : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)]",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--ink)] truncate">
                            {preset.label}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-muted)] shrink-0">
                            {preset.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--ink-muted)] mt-0.5 truncate">
                          {preset.summary}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sex Segmented Switch + Sliders */}
              <div className="space-y-4 pt-3 border-t border-[var(--border)]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[var(--ink)]">Jenis Kelamin</span>
                  <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5">
                    {(["Laki-laki", "Perempuan"] as Sex[]).map((sexOpt) => (
                      <button
                        key={sexOpt}
                        type="button"
                        onClick={() => {
                          setActivePresetId("custom");
                          setForm((prev) => ({
                            ...prev,
                            sex: sexOpt,
                            pregnancy_status: "Tidak Hamil / Menyusui",
                          }));
                        }}
                        className={cn(
                          "rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer min-h-[34px]",
                          form.sex === sexOpt
                            ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                            : "text-[var(--ink-muted)] hover:text-[var(--ink)]",
                        )}
                      >
                        {sexOpt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--ink-muted)]">Usia</span>
                      <span className="font-mono tabular-nums font-semibold text-[var(--ink)]">
                        {form.age} thn
                      </span>
                    </div>
                    <input
                      type="range"
                      min={18}
                      max={85}
                      value={form.age}
                      onChange={(e) => {
                        setActivePresetId("custom");
                        setForm((prev) => ({ ...prev, age: Number(e.target.value) }));
                      }}
                      className="melimeal-range"
                      aria-label="Usia dalam tahun"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--ink-muted)]">Berat Badan</span>
                      <span className="font-mono tabular-nums font-semibold text-[var(--ink)]">
                        {formatNumber(form.weight_kg, 0)} kg
                      </span>
                    </div>
                    <input
                      type="range"
                      min={35}
                      max={140}
                      step={1}
                      value={form.weight_kg}
                      onChange={(e) => {
                        setActivePresetId("custom");
                        setForm((prev) => ({ ...prev, weight_kg: Number(e.target.value) }));
                      }}
                      className="melimeal-range"
                      aria-label="Berat badan dalam kilogram"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--ink-muted)]">Tinggi Badan</span>
                      <span className="font-mono tabular-nums font-semibold text-[var(--ink)]">
                        {formatNumber(form.height_cm, 0)} cm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={135}
                      max={200}
                      step={1}
                      value={form.height_cm}
                      onChange={(e) => {
                        setActivePresetId("custom");
                        setForm((prev) => ({ ...prev, height_cm: Number(e.target.value) }));
                      }}
                      className="melimeal-range"
                      aria-label="Tinggi badan dalam sentimeter"
                    />
                  </label>
                </div>

                {/* Condition Chips */}
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[var(--ink)]">
                    Kondisi Kesehatan / Obat yang Menyertai (Opsional)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_CONDITIONS.map((item) => {
                      const active =
                        item.kind === "comorbidity"
                          ? form.comorbidities.includes(item.label)
                          : form.medications.includes(item.label);
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => toggleConditionChip(item.label, item.kind)}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer min-h-[36px]",
                            active
                              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                              : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]",
                          )}
                        >
                          {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                          <span>{item.label === "Insulin" ? "Terapi Insulin" : item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </Surface>
          </div>

          {/* Right: Live Computed Blueprint Result */}
          <Surface className="lg:col-span-5 p-5 space-y-4 lg:sticky lg:top-20">
            <div className="flex items-start justify-between gap-2 border-b border-[var(--border)] pb-3">
              <div>
                <p className="text-xs font-medium text-[var(--ink-muted)]">
                  Hasil Kalkulasi Langsung
                </p>
                <p className="text-sm font-semibold text-[var(--ink)]">
                  {form.sex}, {form.age} thn • {formatInt(form.height_cm)} cm / {formatInt(form.weight_kg)} kg
                </p>
              </div>
              {previewLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)] shrink-0 mt-1" />
              ) : (
                <Badge tone="ok">Real-time PERKENI</Badge>
              )}
            </div>

            {preview ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-soft)]/55 p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[var(--ink-muted)]">
                      Target Energi Harian Anda
                    </p>
                    <p className="text-3xl font-bold font-mono tabular-nums text-[var(--accent)] mt-0.5">
                      {formatInt(preview.energy.target_kcal)}{" "}
                      <span className="text-xs font-normal text-[var(--ink-muted)]">kkal/hari</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge tone="teal">{preview.energy.perkeni_group_code}</Badge>
                    <p className="text-[11px] text-[var(--ink-muted)] mt-1 font-mono tabular-nums">
                      Mifflin {formatInt(preview.energy.mifflin_tdee_kcal)} kkal
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-2.5 min-w-0">
                    <p className="text-[11px] text-[var(--ink-muted)]">IMT Anda</p>
                    <p className="text-base font-bold font-mono tabular-nums text-[var(--ink)]">
                      {formatNumber(preview.anthropometry.bmi, 1)}
                    </p>
                    <p className="text-[11px] font-medium text-[var(--accent)] truncate">
                      {preview.anthropometry.weight_status}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-2.5 min-w-0">
                    <p className="text-[11px] text-[var(--ink-muted)]">BB Ideal</p>
                    <p className="text-base font-bold font-mono tabular-nums text-[var(--ink)]">
                      {formatNumber(preview.anthropometry.bbi_kg, 1)} kg
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] truncate">Rumus Broca</p>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-2.5 min-w-0">
                    <p className="text-[11px] text-[var(--ink-muted)]">Batas Garam</p>
                    <p className="text-base font-bold font-mono tabular-nums text-[var(--ink)]">
                      ≤{formatInt(preview.nutrient_targets.sodium_max_mg)}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] truncate">mg/hari</p>
                  </div>
                </div>

                {/* Macro Bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--ink)]">Proporsi Gizi Harian</span>
                    <span className="font-mono tabular-nums text-[var(--ink-muted)]">
                      {carbPct}% KH • {protPct}% P • {fatPct}% L
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[var(--surface-subtle)] border border-[var(--border)]">
                    <div style={{ width: `${carbPct}%` }} className="bg-[var(--accent)] h-full" />
                    <div style={{ width: `${protPct}%` }} className="bg-[var(--ink)] opacity-75 h-full" />
                    <div
                      style={{ width: `${fatPct}%` }}
                      className="bg-amber-600 dark:bg-amber-400 opacity-85 h-full"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                    <span>Karbo {formatInt(preview.nutrient_targets.carb_target_g)}g</span>
                    <span className="text-center">
                      Protein {formatInt(preview.nutrient_targets.protein_target_g)}g
                    </span>
                    <span className="text-right">
                      Serat ≥{formatInt(preview.nutrient_targets.fiber_min_g)}g
                    </span>
                  </div>
                </div>

                {preview.guardrails.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
                    <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                      Pengaman Otomatis Aktif ({preview.guardrails.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {preview.guardrails.map((g) => (
                        <Badge
                          key={g.code}
                          tone={
                            g.severity === "critical"
                              ? "danger"
                              : g.severity === "warning"
                                ? "warn"
                                : "teal"
                          }
                        >
                          {g.title}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <p className="text-xs text-red-600 dark:text-red-400" role="alert">
                    {errorMsg}
                  </p>
                )}

                <div className="space-y-2 pt-1">
                  <Button
                    size="lg"
                    className="w-full"
                    onClick={handleGenerateFromHome}
                    disabled={creatingPlan}
                  >
                    {creatingPlan ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Menyusun Menu 5 Jadwal...</span>
                      </>
                    ) : (
                      <>
                        <UtensilsCrossed className="h-4 w-4" />
                        <span>Buat Menu Harian Dari Data Ini</span>
                      </>
                    )}
                  </Button>
                  <Link href="/assessment" className="block">
                    <Button variant="secondary" className="w-full">
                      <SlidersHorizontal className="h-4 w-4" />
                      <span>Atur Detail Lab, Alergi & Preferensi</span>
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="py-12 flex justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
              </div>
            )}
          </Surface>
        </section>

        {/* Direct Feature Shortcuts */}
        <section className="space-y-4 pt-4 border-t border-[var(--border)]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[var(--ink)]">
                Semua Fitur Langsung Terbuka Untuk Anda
              </h2>
              <p className="text-xs sm:text-sm text-[var(--ink-muted)]">
                Pilih layanan yang Anda butuhkan kapan saja tanpa akun atau kata sandi.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                href: "/assessment",
                icon: Calculator,
                title: "1. Hitung Kebutuhan Gizi",
                desc: "Masukkan berat, tinggi, aktivitas, obat, pantangan, dan hasil lab bila ada.",
              },
              {
                href: "/meal-plan",
                icon: UtensilsCrossed,
                title: "2. Menu Harian & Tukar",
                desc: "Jadwal 5 waktu makan porsi rumah tangga (URT) + tukar menu 1 klik.",
              },
              {
                href: "/tracking",
                icon: Activity,
                title: "3. Pantau Gula & Berat",
                desc: "Catat gula darah puasa, pasca makan, dan HbA1c dengan grafik interaktif.",
              },
              {
                href: "/consult",
                icon: MessageSquareHeart,
                title: "4. Tanya Asisten Gizi",
                desc: "Tanya porsi nasi, buah aman, hingga panduan hipoglikemia 15-15.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href} className="group block min-w-0">
                  <Surface className="h-full p-4 space-y-2.5 transition-all duration-150 hover:border-[var(--accent)] group-active:scale-[0.99]">
                    <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--ink)] flex items-center justify-between gap-2">
                      <span>{item.title}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-muted)] group-hover:text-[var(--accent)] transition-colors shrink-0" />
                    </h3>
                    <p className="text-xs text-[var(--ink-muted)] leading-relaxed">{item.desc}</p>
                  </Surface>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Grounded Reference Strip */}
        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Target HbA1c Umum", val: "< 7,0%", note: "PERKENI 2021/2024" },
              { label: "Gula Darah Puasa", val: "80–130 mg/dL", note: "Target kendali dewasa" },
              { label: "Indeks Glikemik Prioritas", val: "GI ≤ 55", note: "Beban glikemik rendah" },
              { label: "Kebutuhan Serat Harian", val: "20–35 g/hari", note: "Stabilkan gula pasca makan" },
            ].map((item) => (
              <div key={item.label} className="space-y-0.5 min-w-0">
                <p className="text-[11px] text-[var(--ink-muted)] truncate">{item.label}</p>
                <p className="text-base sm:text-lg font-semibold font-mono tabular-nums text-[var(--ink)]">
                  {item.val}
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">{item.note}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
