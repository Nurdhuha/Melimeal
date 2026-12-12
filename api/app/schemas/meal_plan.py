"""Meal plan, DBMP exchange matrix, and food swapper schemas."""

from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.patient import GuardrailAlertDTO


class MealPlanGenerateRequest(BaseModel):
    variation_seed: int = Field(default=0, ge=0, le=100000)


class MealPlanItemDTO(BaseModel):
    id: str
    slot_name: str
    food_id: str
    food_name: str
    dbmp_group: str
    servings: float
    grams: float
    urt_label: str
    kcal: float
    carbs_g: float
    fiber_g: float
    net_carbs_g: float
    protein_g: float
    fat_g: float
    saturated_fat_g: float
    cholesterol_mg: float
    sodium_mg: float
    gi_value: float
    gl_value: float
    source_ref: str


class GlycemicMetricsDTO(BaseModel):
    weighted_gi: float
    gi_category: str
    total_gl: float
    gl_category: str
    total_net_carbs_g: float
    citation: str


class MealSlotDTO(BaseModel):
    slot_name: str
    target_kcal: float
    actual_kcal: float
    carbs_g: float
    protein_g: float
    fat_g: float
    fiber_g: float
    sodium_mg: float
    glycemic: GlycemicMetricsDTO
    items: list[MealPlanItemDTO]
    dbmp_summary: dict[str, float]


class MealPlanResponse(BaseModel):
    id: str
    profile_id: str
    target_kcal: float
    perkeni_group_code: str
    target_carbs_g: float
    target_protein_g: float
    target_fat_g: float
    target_fiber_g: float
    max_sodium_mg: float
    actual_kcal: float
    actual_carbs_g: float
    actual_protein_g: float
    actual_fat_g: float
    actual_fiber_g: float
    actual_sodium_mg: float
    actual_saturated_fat_g: float
    actual_cholesterol_mg: float
    daily_glycemic: GlycemicMetricsDTO
    daily_dbmp_summary: dict[str, float]
    perkeni_reference_slots: list[dict]
    solver_status: str
    calculation_audit: dict
    active_guardrails: list[GuardrailAlertDTO]
    warnings: list[str]
    slots: list[MealSlotDTO]
    created_at: datetime


class SwapCandidateDTO(BaseModel):
    food_id: str
    name: str
    dbmp_group: str
    recommended_servings: float
    urt_label: str
    kcal: float
    carbs_g: float
    protein_g: float
    fat_g: float
    fiber_g: float
    sodium_mg: float
    gi_value: float
    gl_value: float
    delta_kcal: float
    delta_gl: float
    delta_sodium_mg: float
    safe_for_profile: bool


class SwapItemRequest(BaseModel):
    item_id: str
    replacement_food_id: str
    servings: float = Field(gt=0.0, le=5.0)
