import type {
  ActivityLevel,
  BmiStandard,
  DiabetesType,
  PregnancyStatus,
  ProfilePayload,
} from "@/lib/types";

export const DIABETES_TYPES: DiabetesType[] = [
  "Diabetes Melitus Tipe 2",
  "Prediabetes",
  "Diabetes Melitus Tipe 1",
  "Diabetes Melitus Gestasional",
];

export const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string; desc: string }[] = [
  { value: "Sangat Rendah", label: "Sangat Rendah (+10%)", desc: "Tirah baring atau mobilitas sangat terbatas" },
  { value: "Rendah", label: "Rendah (+20%)", desc: "Pekerja kantor, guru, ibu rumah tangga ringan" },
  { value: "Sedang", label: "Sedang (+30%)", desc: "Aktivitas harian aktif, jalan kaki teratur" },
  { value: "Tinggi", label: "Tinggi (+40%)", desc: "Pekerja fisik lapangan, olahraga intens" },
  { value: "Sangat Tinggi", label: "Sangat Tinggi (+50%)", desc: "Atlet atau pekerja fisik sangat berat" },
];

export const PREGNANCY_OPTIONS: PregnancyStatus[] = [
  "Tidak Hamil / Menyusui",
  "Hamil Trimester 1",
  "Hamil Trimester 2",
  "Hamil Trimester 3",
  "Menyusui 0-6 Bulan",
  "Menyusui 7-12 Bulan",
];

export const BMI_STANDARDS: { value: BmiStandard; label: string; note: string }[] = [
  {
    value: "who_asia_pacific",
    label: "WHO Asia-Pacific (2000)",
    note: "Normal 18,5–22,9 | Berisiko 23,0–24,9 | Obesitas ≥ 25,0",
  },
  {
    value: "kemenkes_ri",
    label: "Kemenkes RI (PMK 41/2014)",
    note: "Normal 18,5–25,0 | Gemuk Ringan 25,1–27,0 | Gemuk Berat > 27,0",
  },
  {
    value: "who_global",
    label: "WHO Global",
    note: "Normal 18,5–24,9 | Overweight 25,0–29,9 | Obese ≥ 30,0",
  },
];

export const MEDICATION_OPTIONS = [
  "Tanpa Obat (Modifikasi Gaya Hidup)",
  "Metformin",
  "Insulin",
  "Sulfonilurea (Glimepirid/Glibenklamid)",
  "SGLT2 Inhibitor / GLP-1 RA / DPP-4i",
];

export const COMORBIDITY_OPTIONS = [
  "Tidak Ada",
  "Hipertensi",
  "Kolesterol Tinggi",
  "Penyakit Jantung",
  "Gangguan Ginjal",
];

export const ALLERGY_OPTIONS = [
  "Tidak Ada",
  "Seafood",
  "Daging Merah",
  "Kacang-kacangan",
  "Dairy",
  "Telur",
  "Gluten",
];

export const DIET_PREF_OPTIONS = [
  "Normal",
  "Rendah Karbohidrat",
  "Vegetarian",
  "Vegan",
  "Bebas Gluten",
];

export interface ClinicalPreset {
  id: string;
  label: string;
  badge: string;
  summary: string;
  payload: ProfilePayload;
}

export const DEFAULT_PROFILE_FORM: ProfilePayload = {
  age: 48,
  sex: "Laki-laki",
  phone: "",
  address: "",
  weight_kg: 72,
  height_cm: 168,
  waist_cm: 91,
  diabetes_type: "Diabetes Melitus Tipe 2",
  hba1c_pct: 7.4,
  fbg_mg_dl: 136,
  ppbg_mg_dl: 178,
  egfr_ml_min: 88,
  activity_level: "Sedang",
  pregnancy_status: "Tidak Hamil / Menyusui",
  bmi_standard: "who_asia_pacific",
  medications: ["Metformin"],
  comorbidities: ["Tidak Ada"],
  allergies: ["Tidak Ada"],
  dietary_preferences: ["Normal"],
  notes: "",
};

export const CLINICAL_PRESETS: ClinicalPreset[] = [
  {
    id: "t2dm-standard",
    label: "Dewasa DM Tipe 2",
    badge: "Populer",
    summary: "Pria 48 thn • 72 kg / 168 cm • Metformin",
    payload: DEFAULT_PROFILE_FORM,
  },
  {
    id: "prediabetes-active",
    label: "Prediabetes & Kontrol BB",
    badge: "Ringan",
    summary: "Wanita 38 thn • 69 kg / 158 cm • Gaya hidup sehat",
    payload: {
      ...DEFAULT_PROFILE_FORM,
      age: 38,
      sex: "Perempuan",
      weight_kg: 69,
      height_cm: 158,
      waist_cm: 85,
      diabetes_type: "Prediabetes",
      hba1c_pct: 6.1,
      fbg_mg_dl: 112,
      ppbg_mg_dl: 148,
      egfr_ml_min: 98,
      activity_level: "Rendah",
      medications: ["Tanpa Obat (Modifikasi Gaya Hidup)"],
      comorbidities: ["Tidak Ada"],
    },
  },
  {
    id: "t2dm-htn",
    label: "DM + Hipertensi (DASH)",
    badge: "Na ≤1500mg",
    summary: "Pria 56 thn • 78 kg / 167 cm • Pembatasan garam",
    payload: {
      ...DEFAULT_PROFILE_FORM,
      age: 56,
      sex: "Laki-laki",
      weight_kg: 78,
      height_cm: 167,
      waist_cm: 95,
      diabetes_type: "Diabetes Melitus Tipe 2",
      hba1c_pct: 8.0,
      fbg_mg_dl: 148,
      ppbg_mg_dl: 196,
      egfr_ml_min: 76,
      activity_level: "Rendah",
      medications: ["Metformin"],
      comorbidities: ["Hipertensi"],
    },
  },
  {
    id: "insulin-split",
    label: "DM + Terapi Insulin",
    badge: "Karbo 5x",
    summary: "Wanita 52 thn • 64 kg / 160 cm • Cegah hipoglikemia",
    payload: {
      ...DEFAULT_PROFILE_FORM,
      age: 52,
      sex: "Perempuan",
      weight_kg: 64,
      height_cm: 160,
      waist_cm: 82,
      diabetes_type: "Diabetes Melitus Tipe 2",
      hba1c_pct: 8.4,
      fbg_mg_dl: 158,
      ppbg_mg_dl: 210,
      egfr_ml_min: 84,
      activity_level: "Sedang",
      medications: ["Insulin", "Metformin"],
      comorbidities: ["Tidak Ada"],
    },
  },
];

export function toggleExclusiveOption(
  current: string[],
  item: string,
  exclusiveValue: string,
): string[] {
  if (item === exclusiveValue) {
    return [exclusiveValue];
  }
  const withoutExclusive = current.filter((x) => x !== exclusiveValue);
  const exists = withoutExclusive.includes(item);
  const next = exists
    ? withoutExclusive.filter((x) => x !== item)
    : [...withoutExclusive, item];
  return next.length === 0 ? [exclusiveValue] : next;
}
