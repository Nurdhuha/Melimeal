"""Patient clinical profile and metabolic assessment schemas."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.domain.constants import (
    ActivityLevel,
    BmiStandard,
    DiabetesType,
    PregnancyStatus,
    Sex,
)


class ProfileUpsertRequest(BaseModel):
    age: int = Field(ge=18, le=110)
    sex: Sex
    phone: str = Field(default="", max_length=32)
    address: str = Field(default="", max_length=500)
    weight_kg: float = Field(ge=25.0, le=350.0)
    height_cm: float = Field(ge=110.0, le=250.0)
    waist_cm: float | None = Field(default=None, ge=40.0, le=220.0)
    diabetes_type: DiabetesType = DiabetesType.T2DM
    hba1c_pct: float | None = Field(default=None, ge=3.5, le=20.0)
    fbg_mg_dl: float | None = Field(default=None, ge=30.0, le=900.0)
    ppbg_mg_dl: float | None = Field(default=None, ge=30.0, le=1000.0)
    egfr_ml_min: float | None = Field(default=None, ge=5.0, le=180.0)
    activity_level: ActivityLevel = ActivityLevel.MODERATE
    pregnancy_status: PregnancyStatus = PregnancyStatus.NONE
    bmi_standard: BmiStandard = BmiStandard.WHO_ASIA_PACIFIC
    medications: list[str] = Field(default_factory=lambda: ["Tanpa Obat (Modifikasi Gaya Hidup)"])
    comorbidities: list[str] = Field(default_factory=lambda: ["Tidak Ada"])
    allergies: list[str] = Field(default_factory=lambda: ["Tidak Ada"])
    dietary_preferences: list[str] = Field(default_factory=lambda: ["Normal"])
    notes: str = Field(default="", max_length=1000)

    @model_validator(mode="after")
    def validate_clinical_consistency(self):
        if self.sex == Sex.MALE and self.pregnancy_status != PregnancyStatus.NONE:
            raise ValueError("Status kehamilan atau menyusui hanya berlaku untuk pasien perempuan.")
        if "Tidak Ada" in self.allergies and len(self.allergies) > 1:
            raise ValueError("Pilihan pantangan 'Tidak Ada' tidak dapat dipilih bersamaan dengan alergi lain.")
        if "Tidak Ada" in self.comorbidities and len(self.comorbidities) > 1:
            raise ValueError("Pilihan komorbiditas 'Tidak Ada' tidak dapat dipilih bersamaan dengan kondisi lain.")
        if "Normal" in self.dietary_preferences and len(self.dietary_preferences) > 1:
            raise ValueError("Preferensi 'Normal' tidak dapat digabung dengan diet khusus lain.")
        return self


class AuditStepDTO(BaseModel):
    step: str
    formula: str
    kcal_delta: float
    running_kcal: float
    citation: str


class GuardrailAlertDTO(BaseModel):
    severity: Literal["info", "warning", "critical"]
    code: str
    title: str
    detail: str
    citation: str


class AnthropometryDTO(BaseModel):
    bmi: float
    bmi_standard: str
    bmi_category: str
    weight_status: str
    kemenkes_category: str
    who_global_category: str
    bbi_kg: float
    broca_reduction_applied: bool
    abw_kg: float | None
    waist_cm: float | None
    central_obesity_risk: bool | None
    citations: list[str]


class EnergyPrescriptionDTO(BaseModel):
    basal_kcal: float
    target_kcal: float
    perkeni_diet_tier_kcal: int
    perkeni_group_code: str
    mifflin_bmr_kcal: float
    mifflin_tdee_kcal: float
    mifflin_weight_basis_label: str
    safety_floor_applied: bool
    safety_floor_kcal: float
    audit_steps: list[AuditStepDTO]


class NutrientTargetsDTO(BaseModel):
    target_kcal: float
    carb_min_g: float
    carb_target_g: float
    carb_max_g: float
    protein_min_g: float
    protein_target_g: float
    protein_max_g: float
    fat_min_g: float
    fat_target_g: float
    fat_max_g: float
    fiber_min_g: float
    sodium_max_mg: float
    saturated_fat_max_g: float
    cholesterol_max_mg: float
    target_weighted_gi_max: float
    max_meal_gl: float
    strict_insulin_carb_split: bool
    ckd_protein_restricted: bool
    slot_carb_targets_g: dict[str, float]


class ClinicalAssessmentDTO(BaseModel):
    anthropometry: AnthropometryDTO
    energy: EnergyPrescriptionDTO
    nutrient_targets: NutrientTargetsDTO
    guardrails: list[GuardrailAlertDTO]


class ProfileResponse(BaseModel):
    id: str
    age: int
    sex: str
    phone: str
    address: str
    weight_kg: float
    height_cm: float
    waist_cm: float | None
    diabetes_type: str
    hba1c_pct: float | None
    fbg_mg_dl: float | None
    ppbg_mg_dl: float | None
    egfr_ml_min: float | None
    activity_level: str
    pregnancy_status: str
    bmi_standard: str
    medications: list[str]
    comorbidities: list[str]
    allergies: list[str]
    dietary_preferences: list[str]
    notes: str
    created_at: datetime
    assessment: ClinicalAssessmentDTO
