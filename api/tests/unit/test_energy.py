"""Unit tests for PERKENI 2021/2024 and Mifflin-St Jeor energy prescription."""

import pytest

from app.domain.anthropometry import assess_anthropometry
from app.domain.constants import ActivityLevel, PregnancyStatus, Sex
from app.domain.energy import calculate_energy_prescription


def test_perkeni_reference_patient_math():
    # 52y Male, 168 cm, 78 kg (BMI = 27.6 -> Obesitas I under Asia-Pacific)
    anthro = assess_anthropometry(weight_kg=78.0, height_cm=168.0, sex=Sex.MALE)
    assert anthro.bbi_kg == pytest.approx(61.2)

    energy = calculate_energy_prescription(
        age=52,
        sex=Sex.MALE,
        weight_kg=78.0,
        height_cm=168.0,
        activity_level=ActivityLevel.MODERATE,
        anthropometry=anthro,
    )
    # Basal = 30 * 61.2 = 1836
    # Age 52 -> -5%, Activity Moderate -> +30%, Obese -> -30% => net 1 + (-0.05 + 0.30 - 0.30) = 0.95
    assert energy.basal_kcal == pytest.approx(1836.0)
    assert energy.target_kcal == pytest.approx(1836.0 * 0.95, abs=0.2)
    assert energy.perkeni_diet_tier_kcal == 1700
    assert len(energy.audit_steps) == 4


def test_safety_floor_prevents_dangerous_deficit():
    # Elderly short obese female, very low activity
    anthro = assess_anthropometry(weight_kg=66.0, height_cm=145.0, sex=Sex.FEMALE)
    energy = calculate_energy_prescription(
        age=75,
        sex=Sex.FEMALE,
        weight_kg=66.0,
        height_cm=145.0,
        activity_level=ActivityLevel.VERY_LOW,
        anthropometry=anthro,
    )
    assert energy.safety_floor_applied is True
    assert energy.target_kcal == pytest.approx(1000.0)


def test_pregnancy_suspends_deficit_and_adds_increment():
    anthro = assess_anthropometry(weight_kg=76.0, height_cm=158.0, sex=Sex.FEMALE)
    energy = calculate_energy_prescription(
        age=31,
        sex=Sex.FEMALE,
        weight_kg=76.0,
        height_cm=158.0,
        activity_level=ActivityLevel.LOW,
        anthropometry=anthro,
        pregnancy_status=PregnancyStatus.PREGNANT_T2,
    )
    # Basal = 25 * (58 * 0.9 = 52.2) = 1305; +20% act, 0% weight + 300 T2 = 1866
    assert energy.target_kcal == pytest.approx(1305.0 * 1.2 + 300.0, abs=0.5)


def test_pediatric_age_rejected():
    anthro = assess_anthropometry(weight_kg=50.0, height_cm=155.0, sex=Sex.FEMALE)
    with pytest.raises(ValueError, match="18"):
        calculate_energy_prescription(
            age=15,
            sex=Sex.FEMALE,
            weight_kg=50.0,
            height_cm=155.0,
            activity_level=ActivityLevel.MODERATE,
            anthropometry=anthro,
        )
