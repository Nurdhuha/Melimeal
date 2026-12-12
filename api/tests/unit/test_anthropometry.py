"""Unit tests for anthropometric assessment and Broca stature rules."""

import pytest

from app.domain.anthropometry import assess_anthropometry, calculate_broca_bbi_kg
from app.domain.constants import BmiStandard, Sex, WeightStatus


def test_broca_bbi_applies_reduction_above_threshold():
    bbi_male, applied_m = calculate_broca_bbi_kg(170.0, Sex.MALE)
    assert applied_m is True
    assert bbi_male == pytest.approx(63.0)

    bbi_female, applied_f = calculate_broca_bbi_kg(160.0, Sex.FEMALE)
    assert applied_f is True
    assert bbi_female == pytest.approx(54.0)


def test_broca_bbi_omits_reduction_for_short_stature():
    bbi_male, applied_m = calculate_broca_bbi_kg(158.0, Sex.MALE)
    assert applied_m is False
    assert bbi_male == pytest.approx(58.0)

    bbi_female, applied_f = calculate_broca_bbi_kg(148.0, Sex.FEMALE)
    assert applied_f is False
    assert bbi_female == pytest.approx(48.0)


@pytest.mark.parametrize(
    ("weight_kg", "height_cm", "expected_status", "expected_cat"),
    [
        (45.0, 160.0, WeightStatus.UNDERWEIGHT, "Berat Badan Kurang"),
        (56.0, 160.0, WeightStatus.NORMAL, "Berat Badan Normal"),
        (61.0, 160.0, WeightStatus.OVERWEIGHT, "Berat Badan Berlebih (Berisiko)"),
        (70.0, 160.0, WeightStatus.OBESE, "Obesitas Tingkat I"),
        (80.0, 160.0, WeightStatus.OBESE, "Obesitas Tingkat II"),
    ],
)
def test_asia_pacific_bmi_consistency(weight_kg, height_cm, expected_status, expected_cat):
    res = assess_anthropometry(
        weight_kg=weight_kg,
        height_cm=height_cm,
        sex=Sex.FEMALE,
        waist_cm=84.0,
        bmi_standard=BmiStandard.WHO_ASIA_PACIFIC,
    )
    assert res.weight_status == expected_status
    assert res.bmi_category == expected_cat
    assert res.central_obesity_risk is True


def test_abw_computed_when_bmi_at_or_above_30():
    res = assess_anthropometry(weight_kg=85.0, height_cm=165.0, sex=Sex.MALE, waist_cm=96.0)
    assert res.bmi >= 30.0
    assert res.abw_kg is not None
    assert res.abw_kg == pytest.approx(res.bbi_kg + 0.25 * (85.0 - res.bbi_kg), abs=0.05)
