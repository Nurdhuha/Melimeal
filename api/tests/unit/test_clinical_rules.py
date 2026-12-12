"""Unit tests for comorbidity, medication, and contradictory input rules."""

import pytest

from app.domain.clinical_rules import derive_clinical_constraints
from app.domain.constants import DiabetesType


def test_contradictory_selections_raise_error():
    with pytest.raises(ValueError, match="Tidak Ada"):
        derive_clinical_constraints(
            target_kcal=1700,
            bbi_kg=55.0,
            diabetes_type=DiabetesType.T2DM,
            hba1c_pct=7.5,
            fbg_mg_dl=135,
            ppbg_mg_dl=190,
            egfr_ml_min=85,
            medications=[],
            comorbidities=["Tidak Ada"],
            allergies=["Tidak Ada", "Seafood"],
            dietary_preferences=["Normal"],
        )


def test_ckd_htn_cvd_and_insulin_rules_activate():
    c = derive_clinical_constraints(
        target_kcal=1700,
        bbi_kg=60.0,
        diabetes_type=DiabetesType.T2DM,
        hba1c_pct=8.4,
        fbg_mg_dl=160,
        ppbg_mg_dl=215,
        egfr_ml_min=48.0,
        medications=["Insulin"],
        comorbidities=["Hipertensi", "Kolesterol Tinggi", "Gangguan Ginjal"],
        allergies=["Seafood"],
        dietary_preferences=["Normal"],
    )
    assert c.ckd_protein_restricted is True
    assert c.protein_target_g == pytest.approx(48.0)  # 0.8 * 60
    assert c.sodium_max_mg == pytest.approx(1500.0)
    assert c.cholesterol_max_mg == pytest.approx(200.0)
    assert c.saturated_fat_max_g == pytest.approx((1700 * 0.07) / 9.0, abs=0.2)
    assert c.strict_insulin_carb_split is True
    assert c.target_weighted_gi_max == pytest.approx(50.0)
    assert "seafood" in c.excluded_allergens
    codes = {a.code for a in c.alerts}
    assert {"CKD_PROTEIN_CAP", "HTN_DASH_SODIUM", "CARDIO_LIPID_LIMIT", "HYPOGLYCEMIA_SCHEDULE", "STRICT_GLYCEMIC_LOAD"} <= codes
