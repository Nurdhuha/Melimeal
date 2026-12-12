"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  ACTIVITY_OPTIONS,
  ALLERGY_OPTIONS,
  BMI_STANDARDS,
  CLINICAL_PRESETS,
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
import { useGuestSession } from "@/lib/useAuth";

const STEPS = [
  { num: "01", label: "Profil tubuh & kondisi" },
  { num: "02", label: "Aktivitas, obat & pantangan" },
];

function OptionToggle({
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
        "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 active:scale-[0.98] cursor-pointer min-h-[36px]",
        active
          ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--cta-ink)]"
          : "border-[var(--border)] bg-transparent text-[var(--ink-muted)] hover:border-[var(--ink)]/50 hover:text-[var(--ink)]",
      )}
    >
      {label}
    </button>
  );
}

export default function AssessmentPage() {
  const router = useRouter();
  const { user, setUser, loading: sessionLoading, error: sessionError, refreshSession } =
    useGuestSession();
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState("");
  const [form, setForm] = useState<ProfilePayload>(DEFAULT_PROFILE_FORM);
  const [showAdvancedLabs, setShowAdvancedLabs] = useState(false);
  const [preview, setPreview] = useState<ClinicalAssessmentDTO | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    if (user.full_name && user.full_name !== "Pengguna Tamu") {
      setDisplayName(user.full_name);
    }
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
        // Keep defaults for new visitor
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
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [form]);

  const handleSaveAndContinue = async () => {
    setErrorMsg(null);
    setSaving(true);
    try {
      await api.ensureGuest();
      const trimmedName = displayName.trim();
      if (trimmedName.length >= 2) {
        const updatedUser = await api.updateDisplayName(trimmedName);
        setUser(updatedUser);
      }
      await api.saveProfile(form);
      await api.generateMealPlan(0);
      router.push("/dashboard");
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : "Gagal menyimpan pengkajian gizi.",
      );
      setSaving(false);
    }
  };

  if (sessionLoading) {
    return (
      <AppShell user={null}>
        <div className="py-16 flex justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--ink-muted)]" />
        </div>
      </AppShell>
    );
  }

  if (sessionError) {
    return (
      <AppShell user={null}>
        <div className="py-12 max-w-md mx-auto space-y-4">
          <h1 className="font-serif text-2xl text-[var(--ink)]">Koneksi belum tersambung</h1>
          <p className="text-sm text-[var(--ink-muted)]">{sessionError}</p>
          <Button onClick={refreshSession}>Coba hubungkan kembali</Button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      user={user}
      onSessionReset={(fresh) => {
        setUser(fresh);
        setDisplayName("");
        setForm(DEFAULT_PROFILE_FORM);
        setStep(0);
      }}
    >
      <div className="space-y-8">
        {/* Heading */}
        <div className="space-y-2">
          <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[var(--ink)]">
            Profil gizi Anda
          </h1>
          <p className="text-sm text-[var(--ink-muted)] max-w-xl">
            Isi dua bagian singkat di bawah. Seluruh data tersimpan langsung di perangkat Anda tanpa
            perlu membuat akun.
          </p>
        </div>

        {/* Minimal Underline Step Tabs */}
        <div className="flex flex-wrap gap-x-8 gap-y-2 border-b border-[var(--border)]">
          {STEPS.map((s, idx) => (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(idx)}
              className={cn(
                "pb-3 text-sm transition-colors border-b-[1.5px] -mb-px cursor-pointer inline-flex items-center gap-2",
                idx === step
                  ? "border-[var(--ink)] text-[var(--ink)] font-medium"
                  : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]",
              )}
            >
              <span className="font-mono text-xs">{s.num}</span>
              <span>{s.label}</span>
            </button>
          ))}
        </div>

        {errorMsg && (
          <p role="alert" className="text-sm text-[var(--status-danger)]">
            {errorMsg}
          </p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Open Canvas Form */}
          <div className="lg:col-span-7 space-y-8 min-w-0">
            {step === 0 && (
              <div className="space-y-8">
                {/* Quick Fill */}
                <div className="space-y-2.5">
                  <p className="text-xs text-[var(--ink-muted)]">Isi cepat dengan contoh profil</p>
                  <div className="flex flex-wrap gap-2">
                    {CLINICAL_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setForm(preset.payload)}
                        className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--ink)]/50 transition-colors cursor-pointer min-h-[34px]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Identity & Type */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-6 border-t border-[var(--border)]">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[var(--ink)]">
                      Nama panggilan (opsional)
                    </label>
                    <Input
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Misalnya: Pak Budi"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[var(--ink)]">
                      Jenis kelamin
                    </label>
                    <div className="flex items-center gap-5 pt-2">
                      {(["Laki-laki", "Perempuan"] as Sex[]).map((sexOpt) => (
                        <button
                          key={sexOpt}
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              sex: sexOpt,
                              pregnancy_status:
                                sexOpt === "Laki-laki"
                                  ? "Tidak Hamil / Menyusui"
                                  : form.pregnancy_status,
                            })
                          }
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
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[var(--ink)]">
                      Tipe diabetes
                    </label>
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
                      <label className="block text-xs font-medium text-[var(--ink)]">
                        Kehamilan / menyusui
                      </label>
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

                {/* Sliders + Numeric Inputs (No Nested Boxes) */}
                <div className="space-y-6 pt-6 border-t border-[var(--border)]">
                  {[
                    {
                      label: "Usia",
                      unit: "tahun",
                      min: 18,
                      max: 95,
                      numMin: 18,
                      numMax: 110,
                      step: 1,
                      value: form.age,
                      display: `${form.age} thn`,
                      onChange: (v: number) => setForm({ ...form, age: v }),
                    },
                    {
                      label: "Berat badan",
                      unit: "kg",
                      min: 30,
                      max: 160,
                      numMin: 25,
                      numMax: 350,
                      step: 0.5,
                      value: form.weight_kg,
                      display: `${formatNumber(form.weight_kg, 1)} kg`,
                      onChange: (v: number) => setForm({ ...form, weight_kg: v }),
                    },
                    {
                      label: "Tinggi badan",
                      unit: "cm",
                      min: 130,
                      max: 210,
                      numMin: 110,
                      numMax: 250,
                      step: 1,
                      value: form.height_cm,
                      display: `${formatNumber(form.height_cm, 0)} cm`,
                      onChange: (v: number) => setForm({ ...form, height_cm: v }),
                    },
                  ].map((field) => (
                    <div key={field.label} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className="sm:col-span-3 flex items-baseline justify-between sm:block">
                        <label className="text-sm text-[var(--ink)]">{field.label}</label>
                        <span className="sm:hidden font-mono tabular-nums text-xs text-[var(--ink-muted)]">
                          {field.display}
                        </span>
                      </div>
                      <div className="sm:col-span-6">
                        <input
                          type="range"
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          value={field.value}
                          onChange={(e) => field.onChange(Number(e.target.value))}
                          className="melimeal-range"
                          aria-label={`Slider ${field.label}`}
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <Input
                          type="number"
                          step={field.step}
                          min={field.numMin}
                          max={field.numMax}
                          value={field.value}
                          onChange={(e) =>
                            field.onChange(
                              Math.max(field.numMin, Math.min(field.numMax, Number(e.target.value) || field.numMin)),
                            )
                          }
                          className="font-mono tabular-nums text-right"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Collapsible Lab Values */}
                <div className="border-t border-[var(--border)] pt-5">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedLabs((v) => !v)}
                    className="w-full flex items-center justify-between text-left py-1 cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-medium text-[var(--ink)]">
                        Hasil laboratorium & lingkar pinggang (opsional)
                      </p>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                        HbA1c, GDP, GD2PP, eGFR, dan pilihan standar klasifikasi IMT
                      </p>
                    </div>
                    {showAdvancedLabs ? (
                      <ChevronUp className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
                    )}
                  </button>

                  {showAdvancedLabs && (
                    <div className="pt-5 space-y-5">
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        <div className="space-y-1">
                          <label className="block text-[11px] text-[var(--ink-muted)]">Pinggang (cm)</label>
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
                            placeholder="90"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[11px] text-[var(--ink-muted)]">HbA1c (%)</label>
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
                          <label className="block text-[11px] text-[var(--ink-muted)]">GDP (mg/dL)</label>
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
                          <label className="block text-[11px] text-[var(--ink-muted)]">GD2PP (mg/dL)</label>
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
                        <div className="space-y-1 col-span-2 sm:col-span-1">
                          <label className="block text-[11px] text-[var(--ink-muted)]">eGFR</label>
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

                      <div className="space-y-2">
                        <p className="text-xs text-[var(--ink-muted)]">Standar klasifikasi IMT</p>
                        <div className="flex flex-wrap gap-2">
                          {BMI_STANDARDS.map((std) => (
                            <OptionToggle
                              key={std.value}
                              label={std.label}
                              active={form.bmi_standard === std.value}
                              onClick={() =>
                                setForm({ ...form, bmi_standard: std.value as BmiStandard })
                              }
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-8">
                <div className="space-y-3">
                  <h2 className="text-sm font-medium text-[var(--ink)]">Aktivitas harian</h2>
                  <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
                    {ACTIVITY_OPTIONS.map((act) => {
                      const active = form.activity_level === act.value;
                      return (
                        <button
                          key={act.value}
                          type="button"
                          onClick={() => setForm({ ...form, activity_level: act.value })}
                          className="w-full flex items-baseline justify-between gap-4 py-3 text-left cursor-pointer"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p
                              className={cn(
                                "text-sm",
                                active ? "font-semibold text-[var(--accent)]" : "text-[var(--ink)]",
                              )}
                            >
                              {act.label}
                            </p>
                            <p className="text-xs text-[var(--ink-muted)]">{act.desc}</p>
                          </div>
                          <span
                            className={cn(
                              "h-2 w-2 rounded-full shrink-0 self-center",
                              active ? "bg-[var(--accent)]" : "bg-[var(--border)]",
                            )}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <h2 className="text-sm font-medium text-[var(--ink)]">Obat diabetes</h2>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                      Insulin dan sulfonilurea mengaktifkan distribusi karbohidrat merata 5 waktu makan.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {MEDICATION_OPTIONS.map((med) => (
                      <OptionToggle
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

                <div className="space-y-3">
                  <h2 className="text-sm font-medium text-[var(--ink)]">Kondisi penyerta</h2>
                  <div className="flex flex-wrap gap-2">
                    {COMORBIDITY_OPTIONS.map((com) => (
                      <OptionToggle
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-2.5">
                    <h2 className="text-sm font-medium text-[var(--ink)]">Alergi / pantangan</h2>
                    <div className="flex flex-wrap gap-2">
                      {ALLERGY_OPTIONS.map((al) => (
                        <OptionToggle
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
                  <div className="space-y-2.5">
                    <h2 className="text-sm font-medium text-[var(--ink)]">Preferensi makan</h2>
                    <div className="flex flex-wrap gap-2">
                      {DIET_PREF_OPTIONS.map((pref) => (
                        <OptionToggle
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
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--ink)]">
                    Catatan tambahan (opsional)
                  </label>
                  <Textarea
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Misalnya: bekerja shift malam atau menghindari makanan terlalu pedas"
                  />
                </div>
              </div>
            )}

            {/* Footer Controls */}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-6 border-t border-[var(--border)]">
              <Button
                type="button"
                variant="secondary"
                className="w-full sm:w-auto"
                disabled={step === 0 || saving}
                onClick={() => setStep(0)}
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Sebelumnya</span>
              </Button>

              {step === 0 ? (
                <Button type="button" className="w-full sm:w-auto" onClick={() => setStep(1)}>
                  <span>Lanjut ke langkah 2</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  className="w-full sm:w-auto"
                  onClick={handleSaveAndContinue}
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Menyusun menu...</span>
                    </>
                  ) : (
                    <>
                      <span>Simpan & susun menu</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* Live Preview Sidebar (Open Hairline Column) */}
          <aside className="lg:col-span-5 lg:border-l lg:border-[var(--border)] lg:pl-10 space-y-6 lg:sticky lg:top-8 min-w-0">
            <p className="text-xs text-[var(--ink-muted)]">Estimasi langsung</p>

            {preview ? (
              <div className="space-y-6">
                <div className="space-y-1.5">
                  <div className="flex items-baseline gap-2">
                    <span className="font-serif text-5xl font-normal tabular-nums text-[var(--accent)]">
                      {formatInt(preview.energy.target_kcal)}
                    </span>
                    <span className="text-sm text-[var(--ink-muted)]">kkal / hari</span>
                  </div>
                  <p className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                    {preview.energy.perkeni_group_code} · Mifflin{" "}
                    {formatInt(preview.energy.mifflin_tdee_kcal)} kkal
                  </p>
                </div>

                <dl className="divide-y divide-[var(--border)] border-y border-[var(--border)] text-sm">
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[var(--ink-muted)]">IMT</dt>
                    <dd className="font-mono tabular-nums text-[var(--ink)]">
                      {formatNumber(preview.anthropometry.bmi, 1)}{" "}
                      <span className="font-sans text-xs text-[var(--ink-muted)]">
                        ({preview.anthropometry.weight_status})
                      </span>
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[var(--ink-muted)]">Berat badan ideal</dt>
                    <dd className="font-mono tabular-nums text-[var(--ink)]">
                      {formatNumber(preview.anthropometry.bbi_kg, 1)} kg
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[var(--ink-muted)]">Target karbohidrat</dt>
                    <dd className="font-mono tabular-nums text-[var(--ink)]">
                      {formatInt(preview.nutrient_targets.carb_target_g)} g
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[var(--ink-muted)]">Rentang protein</dt>
                    <dd className="font-mono tabular-nums text-[var(--ink)]">
                      {formatInt(preview.nutrient_targets.protein_min_g)}–
                      {formatInt(preview.nutrient_targets.protein_max_g)} g
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[var(--ink-muted)]">Batas garam maksimal</dt>
                    <dd className="font-mono tabular-nums text-[var(--ink)]">
                      ≤ {formatInt(preview.nutrient_targets.sodium_max_mg)} mg
                    </dd>
                  </div>
                </dl>

                {preview.guardrails.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-[var(--ink-muted)]">Catatan klinis aktif</p>
                    <div className="flex flex-col gap-1.5">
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
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">
                Lengkapi angka valid untuk melihat estimasi kebutuhan gizi.
              </p>
            )}
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
