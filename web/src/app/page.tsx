"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  CLINICAL_PRESETS,
  DEFAULT_PROFILE_FORM,
  toggleExclusiveOption,
} from "@/components/assessment/clinical-options";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api, ApiClientError } from "@/lib/api-client";
import { cn, formatInt, formatNumber } from "@/lib/format";
import type { ClinicalAssessmentDTO, ProfilePayload, Sex, UserDTO } from "@/lib/types";

const QUICK_CONDITIONS = [
  { label: "Hipertensi", kind: "comorbidity" as const, display: "Hipertensi" },
  { label: "Gangguan Ginjal", kind: "comorbidity" as const, display: "Gangguan Ginjal" },
  { label: "Kolesterol Tinggi", kind: "comorbidity" as const, display: "Kolesterol Tinggi" },
  { label: "Insulin", kind: "medication" as const, display: "Terapi Insulin" },
];

const SHORT_PRESET_LABELS: Record<string, string> = {
  "t2dm-standard": "DM Tipe 2",
  "prediabetes-active": "Prediabetes",
  "t2dm-htn": "DM + Hipertensi",
  "insulin-split": "Terapi Insulin",
};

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
        // Preview remains interactive without session cookie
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
      <div className="space-y-16">
        {/* Quiet Returning Visitor Bar */}
        {user?.has_profile && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4 text-sm">
            <span className="text-[var(--ink-muted)]">
              Rencana makan terakhir Anda tersimpan di perangkat ini.
            </span>
            <div className="flex items-center gap-4">
              <Link
                href="/dashboard"
                className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] underline underline-offset-4 decoration-[var(--border)]"
              >
                Lihat ringkasan
              </Link>
              <Link
                href="/meal-plan"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink)] hover:text-[var(--accent)]"
              >
                <span>Buka menu hari ini</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}

        {/* Editorial Hero */}
        <section className="max-w-3xl space-y-4">
          <h1 className="font-serif text-4xl sm:text-5xl font-normal tracking-[-0.02em] text-[var(--ink)] leading-[1.1]">
            Panduan makan diabetes yang tenang, jelas, dan terukur.
          </h1>
          <p className="text-base sm:text-[17px] text-[var(--ink-muted)] leading-relaxed max-w-xl">
            Atur berat badan, tinggi, dan kondisi tubuh untuk melihat kebutuhan kalori harian
            berdasarkan PERKENI 2021/2024—langsung tanpa akun atau login.
          </p>
        </section>

        {/* Open-Canvas Interactive Calculator */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 pt-8 border-t border-[var(--border)] items-start">
          {/* Left: Controls (Borderless, Calm Spacing) */}
          <div className="lg:col-span-6 space-y-8 min-w-0">
            {/* Preset Tabs */}
            <div className="space-y-3">
              <p className="text-xs font-medium text-[var(--ink-muted)]">Contoh kondisi</p>
              <div className="flex flex-wrap gap-x-5 gap-y-2 border-b border-[var(--border)]">
                {CLINICAL_PRESETS.map((preset) => {
                  const selected = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id, preset.payload)}
                      className={cn(
                        "pb-2.5 text-sm transition-colors cursor-pointer border-b-[1.5px] -mb-px whitespace-nowrap",
                        selected
                          ? "border-[var(--ink)] text-[var(--ink)] font-medium"
                          : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]",
                      )}
                    >
                      {SHORT_PRESET_LABELS[preset.id] || preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sex Selection */}
            <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
              <span className="text-sm text-[var(--ink)]">Jenis kelamin</span>
              <div className="flex items-center gap-4">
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
                      "text-sm pb-0.5 border-b transition-colors cursor-pointer",
                      form.sex === sexOpt
                        ? "border-[var(--ink)] text-[var(--ink)] font-medium"
                        : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]",
                    )}
                  >
                    {sexOpt}
                  </button>
                ))}
              </div>
            </div>

            {/* Clean Stacked Sliders */}
            <div className="space-y-6">
              <label className="block space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-[var(--ink)]">Usia</span>
                  <span className="font-mono tabular-nums text-sm font-medium text-[var(--ink)]">
                    {form.age} tahun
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

              <label className="block space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-[var(--ink)]">Berat badan</span>
                  <span className="font-mono tabular-nums text-sm font-medium text-[var(--ink)]">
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

              <label className="block space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-[var(--ink)]">Tinggi badan</span>
                  <span className="font-mono tabular-nums text-sm font-medium text-[var(--ink)]">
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

            {/* Condition Toggles */}
            <div className="space-y-3 pt-2">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                Kondisi penyerta atau obat (opsional)
              </p>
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
                        "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 active:scale-[0.98] cursor-pointer min-h-[36px]",
                        active
                          ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--cta-ink)]"
                          : "border-[var(--border)] bg-transparent text-[var(--ink-muted)] hover:border-[var(--ink)]/50 hover:text-[var(--ink)]",
                      )}
                    >
                      {item.display}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Live Result Column (Open Typography) */}
          <div className="lg:col-span-6 lg:border-l lg:border-[var(--border)] lg:pl-12 space-y-7 min-w-0">
            {preview ? (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[var(--ink-muted)]">
                      Kebutuhan energi harian
                    </p>
                    {previewLoading && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--ink-muted)]" />
                    )}
                  </div>
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-serif text-5xl sm:text-6xl font-normal tracking-tight tabular-nums text-[var(--accent)]">
                      {formatInt(preview.energy.target_kcal)}
                    </span>
                    <span className="text-sm text-[var(--ink-muted)]">kkal / hari</span>
                  </div>
                  <p className="text-xs text-[var(--ink-muted)] font-mono tabular-nums">
                    {preview.energy.perkeni_group_code} · Mifflin-St Jeor{" "}
                    {formatInt(preview.energy.mifflin_tdee_kcal)} kkal
                  </p>
                </div>

                {/* 3 Key Figures on Open Hairline Row */}
                <div className="grid grid-cols-3 gap-4 border-y border-[var(--border)] py-5">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs text-[var(--ink-muted)]">IMT</p>
                    <p className="text-xl font-medium font-mono tabular-nums text-[var(--ink)]">
                      {formatNumber(preview.anthropometry.bmi, 1)}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] truncate">
                      {preview.anthropometry.weight_status}
                    </p>
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs text-[var(--ink-muted)]">BB Ideal</p>
                    <p className="text-xl font-medium font-mono tabular-nums text-[var(--ink)]">
                      {formatNumber(preview.anthropometry.bbi_kg, 1)}
                      <span className="text-xs font-sans font-normal text-[var(--ink-muted)]"> kg</span>
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] truncate">Broca</p>
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs text-[var(--ink-muted)]">Batas Garam</p>
                    <p className="text-xl font-medium font-mono tabular-nums text-[var(--ink)]">
                      {formatInt(preview.nutrient_targets.sodium_max_mg)}
                      <span className="text-xs font-sans font-normal text-[var(--ink-muted)]"> mg</span>
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] truncate">per hari</p>
                  </div>
                </div>

                {/* Restraint Macro Bar */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                    <span>Proporsi gizi harian</span>
                    <span className="font-mono tabular-nums">
                      {carbPct}% KH · {protPct}% P · {fatPct}% L
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-[var(--surface-subtle)]">
                    <div style={{ width: `${carbPct}%` }} className="bg-[var(--ink)] h-full" />
                    <div
                      style={{ width: `${protPct}%` }}
                      className="bg-[var(--accent)] h-full"
                    />
                    <div
                      style={{ width: `${fatPct}%` }}
                      className="bg-[var(--ink-muted)]/45 h-full"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                    <span>Karbo {formatInt(preview.nutrient_targets.carb_target_g)}g</span>
                    <span>Protein {formatInt(preview.nutrient_targets.protein_target_g)}g</span>
                    <span>Serat ≥{formatInt(preview.nutrient_targets.fiber_min_g)}g</span>
                  </div>
                </div>

                {/* Active Clinical Notes */}
                {preview.guardrails.length > 0 && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1">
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
                        className="whitespace-normal"
                      >
                        {g.title}
                      </Badge>
                    ))}
                  </div>
                )}

                {errorMsg && (
                  <p className="text-xs text-[var(--status-danger)]" role="alert">
                    {errorMsg}
                  </p>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2">
                  <Button size="lg" onClick={handleGenerateFromHome} disabled={creatingPlan}>
                    {creatingPlan ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Menyusun menu...</span>
                      </>
                    ) : (
                      <>
                        <span>Susun menu harian</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                  <Link
                    href="/assessment"
                    className="text-sm text-[var(--ink-muted)] hover:text-[var(--ink)] underline underline-offset-4 decoration-[var(--border)] hover:decoration-[var(--ink)] transition-colors text-center sm:text-left"
                  >
                    Sesuaikan hasil lab & alergi
                  </Link>
                </div>
              </>
            ) : (
              <div className="py-16 flex justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-[var(--ink-muted)]" />
              </div>
            )}
          </div>
        </section>

        {/* Quiet Editorial Index List (Replaces 4 Icon Cards + Stat Box) */}
        <section className="border-t border-[var(--border)] pt-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-4 space-y-1.5">
              <h2 className="font-serif text-2xl font-normal tracking-tight text-[var(--ink)]">
                Layanan yang tersedia
              </h2>
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                Seluruh fitur langsung terbuka tanpa registrasi dan tersimpan otomatis di peramban Anda.
              </p>
            </div>

            <div className="md:col-span-8 divide-y divide-[var(--border)] border-t md:border-t-0 border-[var(--border)]">
              {[
                {
                  num: "01",
                  href: "/assessment",
                  title: "Profil Gizi & Hasil Lab",
                  desc: "Lengkapi aktivitas fisik, obat, alergi, dan nilai HbA1c, GDP, GD2PP, atau eGFR bila tersedia.",
                },
                {
                  num: "02",
                  href: "/meal-plan",
                  title: "Menu Harian 5 Waktu & Penukar",
                  desc: "Jadwal makan berbasis TKPI/DBMP dengan ukuran rumah tangga dan fitur tukar hidangan satu klik.",
                },
                {
                  num: "03",
                  href: "/tracking",
                  title: "Pemantauan Gula Darah & Berat",
                  desc: "Catat hasil pemeriksaan rutin dan amati tren glikemik harian terhadap target PERKENI.",
                },
                {
                  num: "04",
                  href: "/consult",
                  title: "Tanya Jawab Gizi Klinis",
                  desc: "Diskusikan porsi karbohidrat, buah aman, dan penanganan hipoglikemia sesuai konteks profil Anda.",
                },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-baseline justify-between gap-4 py-4 first:pt-4 md:first:pt-0 transition-colors"
                >
                  <div className="flex items-baseline gap-4 min-w-0">
                    <span className="font-mono text-xs text-[var(--ink-muted)] shrink-0">
                      {item.num}
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <h3 className="text-sm font-medium text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)] leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-[var(--ink-muted)] group-hover:text-[var(--ink)] transition-colors shrink-0 self-center" />
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Quiet Clinical Reference Line */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-t border-[var(--border)] pt-8 text-xs">
          {[
            { label: "Target HbA1c", val: "< 7,0%" },
            { label: "Gula darah puasa", val: "80–130 mg/dL" },
            { label: "Indeks glikemik", val: "GI ≤ 55" },
            { label: "Serat harian", val: "20–35 g" },
          ].map((ref) => (
            <div key={ref.label} className="space-y-1">
              <p className="text-[var(--ink-muted)]">{ref.label}</p>
              <p className="font-mono tabular-nums text-sm font-medium text-[var(--ink)]">
                {ref.val}
              </p>
            </div>
          ))}
        </section>
      </div>
    </AppShell>
  );
}
