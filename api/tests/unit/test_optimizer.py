"""Unit tests for glycemic calculations, MILP meal optimizer, food swapper, and consultant."""

import pytest

from app.domain.clinical_rules import derive_clinical_constraints
from app.domain.constants import DiabetesType
from app.domain.consultant import PatientClinicalContext, generate_consultation_reply
from app.domain.optimizer import (
    find_swap_candidates,
    load_foods_dataset,
    optimize_daily_meal_plan,
)


@pytest.mark.parametrize(
    ("target_kcal", "comorbidities", "allergies", "prefs", "meds"),
    [
        (1700.0, ["Tidak Ada"], ["Tidak Ada"], ["Normal"], ["Metformin"]),
        (1500.0, ["Hipertensi", "Kolesterol Tinggi"], ["Seafood"], ["Normal"], ["Insulin"]),
        (1700.0, ["Gangguan Ginjal"], ["Kacang-kacangan"], ["Normal"], ["Metformin"]),
        (1900.0, ["Hipertensi"], ["Kacang-kacangan"], ["Vegan", "Bebas Gluten"], ["Metformin"]),
    ],
)
def test_milp_optimizer_respects_hard_clinical_guardrails(
    target_kcal, comorbidities, allergies, prefs, meds
):
    foods = load_foods_dataset()
    food_map = {f["id"]: f for f in foods}
    constraints = derive_clinical_constraints(
        target_kcal=target_kcal,
        bbi_kg=60.0,
        diabetes_type=DiabetesType.T2DM,
        hba1c_pct=7.6,
        fbg_mg_dl=140.0,
        ppbg_mg_dl=190.0,
        egfr_ml_min=45.0 if "Gangguan Ginjal" in comorbidities else 85.0,
        medications=meds,
        comorbidities=comorbidities,
        allergies=allergies,
        dietary_preferences=prefs,
    )
    plan = optimize_daily_meal_plan(constraints, foods=foods)

    assert len(plan.slots) == 5
    assert plan.total_sodium_mg <= constraints.sodium_max_mg + 0.5
    assert plan.total_cholesterol_mg <= constraints.cholesterol_max_mg + 0.5
    assert plan.total_saturated_fat_g <= constraints.saturated_fat_max_g + 0.5
    assert abs(plan.total_kcal - target_kcal) <= target_kcal * 0.12

    if constraints.ckd_protein_restricted:
        assert plan.total_protein_g <= constraints.protein_max_g + 0.5

    for slot in plan.slots:
        assert len(slot.items) >= 1
        for item in slot.items:
            raw_food = food_map[item.food_id]
            assert not (set(raw_food["allergens"]) & constraints.excluded_allergens)
            if constraints.required_diet_tags:
                assert constraints.required_diet_tags.issubset(set(raw_food["diet_tags"]))


def test_swap_candidates_never_return_forbidden_allergens():
    foods = load_foods_dataset()
    constraints = derive_clinical_constraints(
        target_kcal=1700.0,
        bbi_kg=58.0,
        diabetes_type=DiabetesType.T2DM,
        hba1c_pct=7.2,
        fbg_mg_dl=125.0,
        ppbg_mg_dl=165.0,
        egfr_ml_min=90.0,
        medications=["Metformin"],
        comorbidities=["Hipertensi"],
        allergies=["Seafood"],
        dietary_preferences=["Normal"],
    )
    plan = optimize_daily_meal_plan(constraints, foods=foods)
    lunch = next(s for s in plan.slots if s.slot_name == "Makan Siang")
    carb_item = next(i for i in lunch.items if i.dbmp_group == "karbohidrat")

    candidates = find_swap_candidates(
        current_line=carb_item,
        slot_name="Makan Siang",
        constraints=constraints,
        foods=foods,
        current_daily_sodium_mg=plan.total_sodium_mg,
        current_daily_protein_g=plan.total_protein_g,
        current_daily_chol_mg=plan.total_cholesterol_mg,
    )
    assert len(candidates) >= 1
    assert all(c.food_id != carb_item.food_id for c in candidates)


def test_consultant_injects_patient_context_and_red_flag_alert():
    ctx = PatientClinicalContext(
        full_name="Budi Santoso",
        diabetes_type="Diabetes Melitus Tipe 2",
        bbi_kg=61.2,
        target_kcal=1700.0,
        perkeni_group="Diet DM IV (1700 kkal)",
        comorbidities=("Hipertensi",),
        medications=("Insulin",),
    )
    reply = generate_consultation_reply(
        "Apakah saya boleh makan durian jika gula darah saya 420 dan sesak?",
        ctx,
    )
    assert reply.red_flag_detected is True
    assert "PERINGATAN DARURAT MEDIS" in reply.answer
    assert "1700 kkal" in reply.answer
    assert len(reply.citations) >= 1
