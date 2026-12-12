"""Shared clinical assessment builder for patient profiles and stateless previews."""

from dataclasses import dataclass

from app.db.models import PatientProfile
from app.domain.anthropometry import AnthropometryResult, assess_anthropometry
from app.domain.clinical_rules import NutritionalConstraints, derive_clinical_constraints
from app.domain.constants import (
    ActivityLevel,
    BmiStandard,
    DiabetesType,
    PregnancyStatus,
    Sex,
)
from app.domain.energy import EnergyPrescription, calculate_energy_prescription
from app.schemas.patient import (
    AnthropometryDTO,
    AuditStepDTO,
    ClinicalAssessmentDTO,
    EnergyPrescriptionDTO,
    GuardrailAlertDTO,
    NutrientTargetsDTO,
    ProfileResponse,
    ProfileUpsertRequest,
)


@dataclass(frozen=True)
class ComputedClinicalBundle:
    anthropometry: AnthropometryResult
    energy: EnergyPrescription
    constraints: NutritionalConstraints
    dto: ClinicalAssessmentDTO


def compute_clinical_bundle_from_request(req: ProfileUpsertRequest) -> ComputedClinicalBundle:
    anthro = assess_anthropometry(
        weight_kg=req.weight_kg,
        height_cm=req.height_cm,
        sex=req.sex,
        waist_cm=req.waist_cm,
        bmi_standard=req.bmi_standard,
    )
    energy = calculate_energy_prescription(
        age=req.age,
        sex=req.sex,
        weight_kg=req.weight_kg,
        height_cm=req.height_cm,
        activity_level=req.activity_level,
        anthropometry=anthro,
        pregnancy_status=req.pregnancy_status,
    )
    constraints = derive_clinical_constraints(
        target_kcal=energy.target_kcal,
        bbi_kg=anthro.bbi_kg,
        diabetes_type=req.diabetes_type,
        hba1c_pct=req.hba1c_pct,
        fbg_mg_dl=req.fbg_mg_dl,
        ppbg_mg_dl=req.ppbg_mg_dl,
        egfr_ml_min=req.egfr_ml_min,
        medications=req.medications,
        comorbidities=req.comorbidities,
        allergies=req.allergies,
        dietary_preferences=req.dietary_preferences,
    )

    dto = ClinicalAssessmentDTO(
        anthropometry=AnthropometryDTO(
            bmi=anthro.bmi,
            bmi_standard=anthro.bmi_standard.value,
            bmi_category=anthro.bmi_category,
            weight_status=anthro.weight_status.value,
            kemenkes_category=anthro.kemenkes_category,
            who_global_category=anthro.who_global_category,
            bbi_kg=anthro.bbi_kg,
            broca_reduction_applied=anthro.broca_reduction_applied,
            abw_kg=anthro.abw_kg,
            waist_cm=anthro.waist_cm,
            central_obesity_risk=anthro.central_obesity_risk,
            citations=list(anthro.citations),
        ),
        energy=EnergyPrescriptionDTO(
            basal_kcal=energy.basal_kcal,
            target_kcal=energy.target_kcal,
            perkeni_diet_tier_kcal=energy.perkeni_diet_tier_kcal,
            perkeni_group_code=energy.perkeni_group_code,
            mifflin_bmr_kcal=energy.mifflin_bmr_kcal,
            mifflin_tdee_kcal=energy.mifflin_tdee_kcal,
            mifflin_weight_basis_label=energy.mifflin_weight_basis_label,
            safety_floor_applied=energy.safety_floor_applied,
            safety_floor_kcal=energy.safety_floor_kcal,
            audit_steps=[
                AuditStepDTO(
                    step=s.step,
                    formula=s.formula,
                    kcal_delta=s.kcal_delta,
                    running_kcal=s.running_kcal,
                    citation=s.citation,
                )
                for s in energy.audit_steps
            ],
        ),
        nutrient_targets=NutrientTargetsDTO(
            target_kcal=constraints.target_kcal,
            carb_min_g=constraints.carb_min_g,
            carb_target_g=constraints.carb_target_g,
            carb_max_g=constraints.carb_max_g,
            protein_min_g=constraints.protein_min_g,
            protein_target_g=constraints.protein_target_g,
            protein_max_g=constraints.protein_max_g,
            fat_min_g=constraints.fat_min_g,
            fat_target_g=constraints.fat_target_g,
            fat_max_g=constraints.fat_max_g,
            fiber_min_g=constraints.fiber_min_g,
            sodium_max_mg=constraints.sodium_max_mg,
            saturated_fat_max_g=constraints.saturated_fat_max_g,
            cholesterol_max_mg=constraints.cholesterol_max_mg,
            target_weighted_gi_max=constraints.target_weighted_gi_max,
            max_meal_gl=constraints.max_meal_gl,
            strict_insulin_carb_split=constraints.strict_insulin_carb_split,
            ckd_protein_restricted=constraints.ckd_protein_restricted,
            slot_carb_targets_g=constraints.slot_carb_targets_g,
        ),
        guardrails=[
            GuardrailAlertDTO(
                severity=a.severity,
                code=a.code,
                title=a.title,
                detail=a.detail,
                citation=a.citation,
            )
            for a in constraints.alerts
        ],
    )
    return ComputedClinicalBundle(
        anthropometry=anthro,
        energy=energy,
        constraints=constraints,
        dto=dto,
    )


def profile_model_to_request(profile: PatientProfile) -> ProfileUpsertRequest:
    return ProfileUpsertRequest(
        age=profile.age,
        sex=Sex(profile.sex),
        phone=profile.phone,
        address=profile.address,
        weight_kg=profile.weight_kg,
        height_cm=profile.height_cm,
        waist_cm=profile.waist_cm,
        diabetes_type=DiabetesType(profile.diabetes_type),
        hba1c_pct=profile.hba1c_pct,
        fbg_mg_dl=profile.fbg_mg_dl,
        ppbg_mg_dl=profile.ppbg_mg_dl,
        egfr_ml_min=profile.egfr_ml_min,
        activity_level=ActivityLevel(profile.activity_level),
        pregnancy_status=PregnancyStatus(profile.pregnancy_status),
        bmi_standard=BmiStandard(profile.bmi_standard),
        medications=profile.medications,
        comorbidities=profile.comorbidities,
        allergies=profile.allergies,
        dietary_preferences=profile.dietary_preferences,
        notes=profile.notes,
    )


def profile_to_response(profile: PatientProfile) -> ProfileResponse:
    req = profile_model_to_request(profile)
    bundle = compute_clinical_bundle_from_request(req)
    return ProfileResponse(
        id=profile.id,
        age=profile.age,
        sex=profile.sex,
        phone=profile.phone,
        address=profile.address,
        weight_kg=profile.weight_kg,
        height_cm=profile.height_cm,
        waist_cm=profile.waist_cm,
        diabetes_type=profile.diabetes_type,
        hba1c_pct=profile.hba1c_pct,
        fbg_mg_dl=profile.fbg_mg_dl,
        ppbg_mg_dl=profile.ppbg_mg_dl,
        egfr_ml_min=profile.egfr_ml_min,
        activity_level=profile.activity_level,
        pregnancy_status=profile.pregnancy_status,
        bmi_standard=profile.bmi_standard,
        medications=profile.medications,
        comorbidities=profile.comorbidities,
        allergies=profile.allergies,
        dietary_preferences=profile.dietary_preferences,
        notes=profile.notes,
        created_at=profile.created_at,
        assessment=bundle.dto,
    )
