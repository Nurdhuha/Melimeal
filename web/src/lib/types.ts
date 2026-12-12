export type Sex = "Laki-laki" | "Perempuan";

export type DiabetesType =
  | "Prediabetes"
  | "Diabetes Melitus Tipe 1"
  | "Diabetes Melitus Tipe 2"
  | "Diabetes Melitus Gestasional";

export type ActivityLevel =
  | "Sangat Rendah"
  | "Rendah"
  | "Sedang"
  | "Tinggi"
  | "Sangat Tinggi";

export type PregnancyStatus =
  | "Tidak Hamil / Menyusui"
  | "Hamil Trimester 1"
  | "Hamil Trimester 2"
  | "Hamil Trimester 3"
  | "Menyusui 0-6 Bulan"
  | "Menyusui 7-12 Bulan";

export type BmiStandard = "who_asia_pacific" | "kemenkes_ri" | "who_global";

export interface UserDTO {
  id: string;
  username: string;
  email: string;
  full_name: string;
  created_at: string;
  has_profile: boolean;
}

export interface ProfilePayload {
  age: number;
  sex: Sex;
  phone: string;
  address: string;
  weight_kg: number;
  height_cm: number;
  waist_cm: number | null;
  diabetes_type: DiabetesType;
  hba1c_pct: number | null;
  fbg_mg_dl: number | null;
  ppbg_mg_dl: number | null;
  egfr_ml_min: number | null;
  activity_level: ActivityLevel;
  pregnancy_status: PregnancyStatus;
  bmi_standard: BmiStandard;
  medications: string[];
  comorbidities: string[];
  allergies: string[];
  dietary_preferences: string[];
  notes: string;
}

export interface AuditStepDTO {
  step: string;
  formula: string;
  kcal_delta: number;
  running_kcal: number;
  citation: string;
}

export interface GuardrailAlertDTO {
  severity: "info" | "warning" | "critical";
  code: string;
  title: string;
  detail: string;
  citation: string;
}

export interface AnthropometryDTO {
  bmi: number;
  bmi_standard: BmiStandard;
  bmi_category: string;
  weight_status: string;
  kemenkes_category: string;
  who_global_category: string;
  bbi_kg: number;
  broca_reduction_applied: boolean;
  abw_kg: number | null;
  waist_cm: number | null;
  central_obesity_risk: boolean | null;
  citations: string[];
}

export interface EnergyPrescriptionDTO {
  basal_kcal: number;
  target_kcal: number;
  perkeni_diet_tier_kcal: number;
  perkeni_group_code: string;
  mifflin_bmr_kcal: number;
  mifflin_tdee_kcal: number;
  mifflin_weight_basis_label: string;
  safety_floor_applied: boolean;
  safety_floor_kcal: number;
  audit_steps: AuditStepDTO[];
}

export interface NutrientTargetsDTO {
  target_kcal: number;
  carb_min_g: number;
  carb_target_g: number;
  carb_max_g: number;
  protein_min_g: number;
  protein_target_g: number;
  protein_max_g: number;
  fat_min_g: number;
  fat_target_g: number;
  fat_max_g: number;
  fiber_min_g: number;
  sodium_max_mg: number;
  saturated_fat_max_g: number;
  cholesterol_max_mg: number;
  target_weighted_gi_max: number;
  max_meal_gl: number;
  strict_insulin_carb_split: boolean;
  ckd_protein_restricted: boolean;
  slot_carb_targets_g: Record<string, number>;
}

export interface ClinicalAssessmentDTO {
  anthropometry: AnthropometryDTO;
  energy: EnergyPrescriptionDTO;
  nutrient_targets: NutrientTargetsDTO;
  guardrails: GuardrailAlertDTO[];
}

export interface ProfileResponse extends ProfilePayload {
  id: string;
  created_at: string;
  assessment: ClinicalAssessmentDTO;
}

export interface GlycemicMetricsDTO {
  weighted_gi: number;
  gi_category: string;
  total_gl: number;
  gl_category: string;
  total_net_carbs_g: number;
  citation: string;
}

export interface MealPlanItemDTO {
  id: string;
  slot_name: string;
  food_id: string;
  food_name: string;
  dbmp_group: string;
  servings: number;
  grams: number;
  urt_label: string;
  kcal: number;
  carbs_g: number;
  fiber_g: number;
  net_carbs_g: number;
  protein_g: number;
  fat_g: number;
  saturated_fat_g: number;
  cholesterol_mg: number;
  sodium_mg: number;
  gi_value: number;
  gl_value: number;
  source_ref: string;
}

export interface MealSlotDTO {
  slot_name: string;
  target_kcal: number;
  actual_kcal: number;
  carbs_g: number;
  protein_g: number;
  fat_g: number;
  fiber_g: number;
  sodium_mg: number;
  glycemic: GlycemicMetricsDTO;
  items: MealPlanItemDTO[];
  dbmp_summary: Record<string, number>;
}

export interface MealPlanResponse {
  id: string;
  profile_id: string;
  target_kcal: number;
  perkeni_group_code: string;
  target_carbs_g: number;
  target_protein_g: number;
  target_fat_g: number;
  target_fiber_g: number;
  max_sodium_mg: number;
  actual_kcal: number;
  actual_carbs_g: number;
  actual_protein_g: number;
  actual_fat_g: number;
  actual_fiber_g: number;
  actual_sodium_mg: number;
  actual_saturated_fat_g: number;
  actual_cholesterol_mg: number;
  daily_glycemic: GlycemicMetricsDTO;
  daily_dbmp_summary: Record<string, number>;
  perkeni_reference_slots: Record<string, string | number>[];
  solver_status: string;
  calculation_audit: ClinicalAssessmentDTO;
  active_guardrails: GuardrailAlertDTO[];
  warnings: string[];
  slots: MealSlotDTO[];
  created_at: string;
}

export interface SwapCandidateDTO {
  food_id: string;
  name: string;
  dbmp_group: string;
  recommended_servings: number;
  urt_label: string;
  kcal: number;
  carbs_g: number;
  protein_g: number;
  fat_g: number;
  fiber_g: number;
  sodium_mg: number;
  gi_value: number;
  gl_value: number;
  delta_kcal: number;
  delta_gl: number;
  delta_sodium_mg: number;
  safe_for_profile: boolean;
}

export interface ProgressLogDTO {
  id: string;
  recorded_date: string;
  weight_kg: number | null;
  fbg_mg_dl: number | null;
  ppbg_mg_dl: number | null;
  hba1c_pct: number | null;
  notes: string;
  created_at: string;
}

export interface ConsultMessageDTO {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: string[];
  red_flag_detected: boolean;
  mode: string;
  created_at: string;
}
