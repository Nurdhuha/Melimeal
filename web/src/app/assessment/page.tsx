"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  ACTIVITY_OPTIONS,
  ALLERGY_OPTIONS,
  BMI_STANDARDS,
  COMORBIDITY_OPTIONS,
  DEFAULT_PROFILE_FORM,
  DIABETES_TYPES,
  DIET_PREF_OPTIONS,
  MEDICATION_OPTIONS,
  PREGNANCY_OPTIONS,
  toggleExclusiveOption,
} from "@/components/assessment/clinical-options";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Surface } from "@/components/ui/surface";
import { api, ApiClientError } from "@/lib/api-client";
import { cn, formatInt, formatNumber } from "@/lib/format";
import type {
  BmiStandard,
  ClinicalAssessmentDTO,
  DiabetesType,
  PregnancyStatus,
  ProfilePayload,
  Sex,
} from "@/lib/types";
import { useRequireAuth } from "@/lib/useAuth";

const STEPS = [
  "Demografi & Tipe DM",
  "Antropometri & Lab",
  "Obat & Komorbiditas",
  "Aktivitas & Pantangan",
];

function ChipButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer min-h-[38px]",
        active
          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
          : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]",
      )}
    >
      {active && <Check className="h-3.5 w-3.5 shrink-0" />}
      <span>{label}</span>
    </button>
  );
}

export default function AssessmentPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useRequireAuth();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<ProfilePayload>(DEFAULT_PROFILE_FORM);
  const [preview, setPreview] = useState<ClinicalAssessmentDTO | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api
      .getProfile()
      .then((prof) => {
        if (!active) return;
        setForm({
          age: prof.age,
          sex: prof.sex,
          phone: prof.phone,
          address: prof.address,
          weight_kg: prof.weight_kg,
          height_cm: prof.height_cm,
          waist_cm: prof.waist_cm,
          diabetes_type: prof.diabetes_type,
          hba1c_pct: prof.hba1c_pct,
          fbg_mg_dl: prof.fbg_mg_dl,
          ppbg_mg_dl: prof.ppbg_mg_dl,
          egfr_ml_min: prof.egfr_ml_min,
          activity_level: prof.activity_level,
          pregnancy_status: prof.pregnancy_status,
          bmi_standard: prof.bmi_standard,
          medications: prof.medications,
          comorbidities: prof.comorbidities,
          allergies: prof.allergies,
          dietary_preferences: prof.dietary_preferences,
          notes: prof.notes,
        });
      })
      .catch(() => {
        // New user without existing profile keeps defaults
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (form.age >= 18 && form.weight_kg >= 25 && form.height_cm >= 110) {
        api
          .previewAssessment(form)
          .then((res) => {
            if (active) setPreview(res);
          })
          .catch(() => {
            if (active) setPreview(null);
          });
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [form]);

  const handleSaveAndContinue = async () => {
    setErrorMsg(null);
    setSaving(true);
    try {
      await api.saveProfile(form);
      await api.generateMealPlan(0);
      router.push("/dashboard");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Gagal menyimpan pengkajian klinis.");
      }
      setSaving(false);
    }
  };

  if (authLoading || !user) {
    return (
      <AppShell user={null}>
        <div className="py-16 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--accent)]">
              Pengkajian Gizi Klinis
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
              Profil Pasien & Parameter Metabolik
            </h1>
          </div>
          <p className="text-xs text-[var(--ink-muted)] font-mono tabular-nums">
            Tahap {step + 1} / {STEPS.length}
          </p>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={cn(
                "text-left rounded-lg border px-3 py-2.5 transition-colors cursor-pointer min-w-0",
                idx === step
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]/70"
                  : idx < step
                    ? "border-[var(--border)] bg-[var(--surface)]"
                    : "border-[var(--border)] bg-[var(--surface-subtle)]/60 opacity-75",
              )}
            >
              <p className="text-[11px] font-mono text-[var(--ink-muted)]">0{idx + 1}</p>
              <p className="text-xs font-semibold text-[var(--ink)] truncate">{label}</p>
            </button>
          ))}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
          >
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Wizard Form */}
          <Surface className="lg:col-span-8 p-5 sm:p-6 space-y-6">
            {step === 0 && (
              <div className="space-y-5">
                <h2 className="text-base font-semibold text-[var(--ink)]">
                  1. Data Demografi & Klasifikasi Diabetes
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">Usia (tahun, dewasa ≥ 18)</label>
                    <Input
                      type="number"
                      min={18}
                      max={110}
                      value={form.age}
                      onChange={(e) => setForm({ ...form, age: Number(e.target.value) || 18 })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">Jenis Kelamin</label>
                    <Select
                      value={form.sex}
                      onChange={(e) => {
                        const nextSex = e.target.value as Sex;
                        setForm({
                          ...form,
                          sex: nextSex,
                          pregnancy_status:
                            nextSex === "Laki-laki"
                              ? "Tidak Hamil / Menyusui"
                              : form.pregnancy_status,
                        });
                      }}
                    >
                      <option value="Laki-laki">Laki-laki</option>
                      <option value="Perempuan">Perempuan</option>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">Tipe Diabetes</label>
                    <Select
                      value={form.diabetes_type}
                      onChange={(e) =>
                        setForm({ ...form, diabetes_type: e.target.value as DiabetesType })
                      }
                    >
                      {DIABETES_TYPES.map((dt) => (
                        <option key={dt} value={dt}>
                          {dt}
                        </option>
                      ))}
                    </Select>
                  </div>
                  {form.sex === "Perempuan" && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium">Status Kehamilan / Menyusui</label>
                      <Select
                        value={form.pregnancy_status}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            pregnancy_status: e.target.value as PregnancyStatus,
                          })
                        }
                      >
                        {PREGNANCY_OPTIONS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </Select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border)]">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">Nomor Telepon (Opsional)</label>
                    <Input
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="08xxxxxxxxxx"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">Kota / Alamat (Opsional)</label>
                    <Input
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="Contoh: Bandung, Jawa Barat"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <h2 className="text-base font-semibold text-[var(--ink)]">
                  2. Antropometri & Biomarker Laboratorium
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">Berat Badan (kg)</label>
                    <Input
                      type="number"
                      step="0.1"
                      min={25}
                      max={350}
                      value={form.weight_kg}
                      onChange={(e) =>
                        setForm({ ...form, weight_kg: Number(e.target.value) || 25 })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">Tinggi Badan (cm)</label>
                    <Input
                      type="number"
                      step="0.1"
                      min={110}
                      max={250}
                      value={form.height_cm}
                      onChange={(e) =>
                        setForm({ ...form, height_cm: Number(e.target.value) || 110 })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">Lingkar Pinggang (cm, Opsional)</label>
                    <Input
                      type="number"
                      step="0.5"
                      min={40}
                      max={220}
                      value={form.waist_cm ?? ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          waist_cm: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      placeholder="Contoh: 90"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium">Standar Klasifikasi IMT</label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {BMI_STANDARDS.map((std) => (
                      <button
                        key={std.value}
                        type="button"
                        onClick={() => setForm({ ...form, bmi_standard: std.value as BmiStandard })}
                        className={cn(
                          "text-left rounded-lg border p-3 transition-colors cursor-pointer",
                          form.bmi_standard === std.value
                            ? "border-[var(--accent)] bg-[var(--accent-soft)]/70"
                            : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)]",
                        )}
                      >
                        <p className="text-xs font-semibold text-[var(--ink)]">{std.label}</p>
                        <p className="mt-1 text-[11px] text-[var(--ink-muted)] leading-snug">
                          {std.note}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border)] space-y-3">
                  <p className="text-xs font-medium text-[var(--ink-muted)]">
                    Biomarker Terakhir (Opsional — Memperketat target GI/GL & proteksi ginjal)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium">HbA1c (%)</label>
                      <Input
                        type="number"
                        step="0.1"
                        min={3.5}
                        max={20}
                        value={form.hba1c_pct ?? ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            hba1c_pct: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        placeholder="7.2"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium">GDP (mg/dL)</label>
                      <Input
                        type="number"
                        step="1"
                        min={30}
                        max={900}
                        value={form.fbg_mg_dl ?? ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            fbg_mg_dl: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        placeholder="130"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium">GD2PP (mg/dL)</label>
                      <Input
                        type="number"
                        step="1"
                        min={30}
                        max={1000}
                        value={form.ppbg_mg_dl ?? ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            ppbg_mg_dl: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        placeholder="175"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium">eGFR (mL/min)</label>
                      <Input
                        type="number"
                        step="1"
                        min={5}
                        max={180}
                        value={form.egfr_ml_min ?? ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            egfr_ml_min: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        placeholder="90"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div className="space-y-2.5">
                  <h2 className="text-base font-semibold text-[var(--ink)]">
                    3. Terapi Obat & Kondisi Komorbiditas
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Terapi insulin/sulfonylurea mengaktifkan jadwal karbohidrat konsisten 5 waktu makan.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {MEDICATION_OPTIONS.map((med) => (
                      <ChipButton
                        key={med}
                        label={med}
                        active={form.medications.includes(med)}
                        onClick={() =>
                          setForm({
                            ...form,
                            medications: toggleExclusiveOption(
                              form.medications,
                              med,
                              "Tanpa Obat (Modifikasi Gaya Hidup)",
                            ),
                          })
                        }
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5 pt-3 border-t border-[var(--border)]">
                  <p className="text-xs font-semibold text-[var(--ink)]">
                    Komorbiditas Aktif (Mengaktifkan Batas Natrium / Lemak / Protein)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {COMORBIDITY_OPTIONS.map((com) => (
                      <ChipButton
                        key={com}
                        label={com}
                        active={form.comorbidities.includes(com)}
                        onClick={() =>
                          setForm({
                            ...form,
                            comorbidities: toggleExclusiveOption(
                              form.comorbidities,
                              com,
                              "Tidak Ada",
                            ),
                          })
                        }
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-6">
                <div className="space-y-2.5">
                  <h2 className="text-base font-semibold text-[var(--ink)]">
                    4. Tingkat Aktivitas, Pantangan & Preferensi Diet
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {ACTIVITY_OPTIONS.map((act) => (
                      <button
                        key={act.value}
                        type="button"
                        onClick={() => setForm({ ...form, activity_level: act.value })}
                        className={cn(
                          "text-left rounded-lg border p-3 transition-colors cursor-pointer",
                          form.activity_level === act.value
                            ? "border-[var(--accent)] bg-[var(--accent-soft)]/70"
                            : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)]",
                        )}
                      >
                        <p className="text-xs font-semibold text-[var(--ink)]">{act.label}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{act.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
                  <p className="text-xs font-semibold text-[var(--ink)]">Alergi / Pantangan Makanan</p>
                  <div className="flex flex-wrap gap-2">
                    {ALLERGY_OPTIONS.map((al) => (
                      <ChipButton
                        key={al}
                        label={al}
                        active={form.allergies.includes(al)}
                        onClick={() =>
                          setForm({
                            ...form,
                            allergies: toggleExclusiveOption(form.allergies, al, "Tidak Ada"),
                          })
                        }
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
                  <p className="text-xs font-semibold text-[var(--ink)]">Preferensi Pola Makan</p>
                  <div className="flex flex-wrap gap-2">
                    {DIET_PREF_OPTIONS.map((pref) => (
                      <ChipButton
                        key={pref}
                        label={pref}
                        active={form.dietary_preferences.includes(pref)}
                        onClick={() =>
                          setForm({
                            ...form,
                            dietary_preferences: toggleExclusiveOption(
                              form.dietary_preferences,
                              pref,
                              "Normal",
                            ),
                          })
                        }
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium">Catatan Tambahan (Opsional)</label>
                  <Textarea
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Contoh: bekerja shift malam atau intoleransi makanan tertentu"
                  />
                </div>
              </div>
            )}

            {/* Wizard Navigation */}
            <div className="flex items-center justify-between pt-4 border-t border-[var(--border)]">
              <Button
                type="button"
                variant="secondary"
                disabled={step === 0 || saving}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Sebelumnya</span>
              </Button>

              {step < STEPS.length - 1 ? (
                <Button type="button" onClick={() => setStep((s) => s + 1)}>
                  <span>Lanjut</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button type="button" onClick={handleSaveAndContinue} disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Menyusun Menu Optimal...</span>
                    </>
                  ) : (
                    <>
                      <span>Simpan & Hitung Blueprint</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </Surface>

          {/* Live Scientific Preview Panel */}
          <Surface className="lg:col-span-4 p-5 space-y-4 lg:sticky lg:top-20">
            <div className="border-b border-[var(--border)] pb-3">
              <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--ink-muted)]">
                Pratinjau Metabolik Langsung
              </p>
              <p className="text-sm font-semibold text-[var(--ink)] mt-0.5">
                Dihitung dari Backend PERKENI
              </p>
            </div>

            {preview ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
                    <p className="text-[11px] text-[var(--ink-muted)]">IMT Saat Ini</p>
                    <p className="text-xl font-bold font-mono tabular-nums text-[var(--ink)]">
                      {formatNumber(preview.anthropometry.bmi, 1)}
                    </p>
                    <p className="text-[11px] font-medium text-[var(--accent)] mt-0.5">
                      {preview.anthropometry.bmi_category}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
                    <p className="text-[11px] text-[var(--ink-muted)]">BBI Broca</p>
                    <p className="text-xl font-bold font-mono tabular-nums text-[var(--ink)]">
                      {formatNumber(preview.anthropometry.bbi_kg, 1)} kg
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                      {preview.anthropometry.broca_reduction_applied
                        ? "Koreksi × 0,9 aktif"
                        : "Tanpa × 0,9 (TB pendek)"}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-[var(--accent)]/25 bg-[var(--accent-soft)]/50 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--ink)]">Kebutuhan Kalori</span>
                    <Badge tone="teal">{preview.energy.perkeni_group_code}</Badge>
                  </div>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[var(--accent)] mt-1">
                    {formatInt(preview.energy.target_kcal)}{" "}
                    <span className="text-xs font-normal text-[var(--ink-muted)]">kkal/hari</span>
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)] mt-1 font-mono tabular-nums">
                    Pembanding Mifflin-St Jeor: {formatInt(preview.energy.mifflin_tdee_kcal)} kkal
                  </p>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">Target Karbohidrat</span>
                    <span className="font-mono tabular-nums font-medium">
                      {formatInt(preview.nutrient_targets.carb_target_g)} g
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">Batas Protein</span>
                    <span className="font-mono tabular-nums font-medium">
                      {formatInt(preview.nutrient_targets.protein_min_g)}–{formatInt(preview.nutrient_targets.protein_max_g)} g
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">Batas Natrium Maks.</span>
                    <span className="font-mono tabular-nums font-medium">
                      ≤ {formatInt(preview.nutrient_targets.sodium_max_mg)} mg
                    </span>
                  </div>
                </div>

                {preview.guardrails.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
                    <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                      Pengaman Klinis Aktif ({preview.guardrails.length})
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
              </div>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">
                Lengkapi data valid untuk melihat kalkulasi klinis langsung.
              </p>
            )}
          </Surface>
        </div>
      </div>
    </AppShell>
  );
}
