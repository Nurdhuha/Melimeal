"""PERKENI 2021/2024 and Mifflin-St Jeor energy expenditure calculator with audit trail."""

from dataclasses import dataclass

from app.domain.anthropometry import AnthropometryResult
from app.domain.constants import (
    CITATIONS,
    MIFFLIN_PAL_FACTORS,
    PERKENI_ACTIVITY_ADDONS,
    PERKENI_DIET_TIERS,
    PERKENI_WEIGHT_ADJUSTMENTS,
    PREGNANCY_KCAL_ADDONS,
    ActivityLevel,
    PregnancyStatus,
    Sex,
)


@dataclass(frozen=True)
class AuditStep:
    step: str
    formula: str
    kcal_delta: float
    running_kcal: float
    citation: str


@dataclass(frozen=True)
class EnergyPrescription:
    basal_kcal: float
    target_kcal: float
    perkeni_diet_tier_kcal: int
    perkeni_group_code: str
    mifflin_bmr_kcal: float
    mifflin_tdee_kcal: float
    mifflin_weight_basis_label: str
    safety_floor_applied: bool
    safety_floor_kcal: float
    audit_steps: tuple[AuditStep, ...]


def get_age_adjustment_pct(age: int) -> float:
    if age < 40:
        return 0.0
    if age < 60:
        return -0.05
    if age < 70:
        return -0.10
    return -0.20


def map_perkeni_diet_tier(target_kcal: float) -> tuple[int, str]:
    nearest = min(PERKENI_DIET_TIERS, key=lambda tier: abs(tier - target_kcal))
    roman_map = {
        1100: "I",
        1300: "II",
        1500: "III",
        1700: "IV",
        1900: "V",
        2100: "VI",
        2300: "VII",
        2500: "VIII",
    }
    return nearest, f"Diet DM {roman_map[nearest]} ({nearest} kkal)"


def calculate_energy_prescription(
    age: int,
    sex: Sex,
    weight_kg: float,
    height_cm: float,
    activity_level: ActivityLevel,
    anthropometry: AnthropometryResult,
    pregnancy_status: PregnancyStatus = PregnancyStatus.NONE,
) -> EnergyPrescription:
    """Calculate individualized daily energy target using PERKENI T2DM + Mifflin-St Jeor reference."""
    if age < 18 or age > 110:
        raise ValueError("Kalkulator klinis dewasa mendukung rentang usia 18 sampai 110 tahun.")

    if sex == Sex.MALE and pregnancy_status != PregnancyStatus.NONE:
        raise ValueError("Status kehamilan atau menyusui hanya berlaku untuk pasien perempuan.")

    basal_rate = 30.0 if sex == Sex.MALE else 25.0
    basal_kcal = basal_rate * anthropometry.bbi_kg

    age_pct = get_age_adjustment_pct(age)
    age_delta = basal_kcal * age_pct

    act_pct = PERKENI_ACTIVITY_ADDONS[activity_level]
    act_delta = basal_kcal * act_pct

    is_pregnant_or_lactating = pregnancy_status != PregnancyStatus.NONE
    weight_pct = 0.0 if is_pregnant_or_lactating else PERKENI_WEIGHT_ADJUSTMENTS[anthropometry.weight_status]
    weight_delta = basal_kcal * weight_pct

    preg_addon = PREGNANCY_KCAL_ADDONS[pregnancy_status]

    running = basal_kcal
    audit: list[AuditStep] = [
        AuditStep(
            step="Energi Basal PERKENI",
            formula=f"{basal_rate:.0f} kkal/kg BBI × {anthropometry.bbi_kg:.2f} kg BBI",
            kcal_delta=round(basal_kcal, 1),
            running_kcal=round(running, 1),
            citation=CITATIONS["PERKENI_2021"],
        )
    ]

    running += age_delta
    audit.append(
        AuditStep(
            step=f"Koreksi Usia ({age} tahun)",
            formula=f"{age_pct * 100:+.0f}% × {basal_kcal:.1f} kkal",
            kcal_delta=round(age_delta, 1),
            running_kcal=round(running, 1),
            citation=CITATIONS["PERKENI_2021"],
        )
    )

    running += act_delta
    audit.append(
        AuditStep(
            step=f"Koreksi Aktivitas ({activity_level.value})",
            formula=f"{act_pct * 100:+.0f}% × {basal_kcal:.1f} kkal",
            kcal_delta=round(act_delta, 1),
            running_kcal=round(running, 1),
            citation=CITATIONS["PERKENI_2021"],
        )
    )

    running += weight_delta
    weight_note = (
        "Defisit ditiadakan (kehamilan/menyusui)"
        if is_pregnant_or_lactating
        else f"Status {anthropometry.weight_status.value} ({anthropometry.bmi_category})"
    )
    audit.append(
        AuditStep(
            step=f"Koreksi Berat Badan ({weight_note})",
            formula=f"{weight_pct * 100:+.0f}% × {basal_kcal:.1f} kkal",
            kcal_delta=round(weight_delta, 1),
            running_kcal=round(running, 1),
            citation=CITATIONS["PERKENI_2021"],
        )
    )

    if preg_addon > 0:
        running += preg_addon
        audit.append(
            AuditStep(
                step=f"Tambahan Energi ({pregnancy_status.value})",
                formula=f"+{preg_addon:.0f} kkal/hari",
                kcal_delta=round(preg_addon, 1),
                running_kcal=round(running, 1),
                citation=CITATIONS["PERKENI_2021"],
            )
        )

    floor_kcal = 1800.0 if is_pregnant_or_lactating else (1200.0 if sex == Sex.MALE else 1000.0)
    floor_applied = running < floor_kcal
    final_kcal = max(running, floor_kcal)
    if floor_applied:
        audit.append(
            AuditStep(
                step="Batas Keamanan Kalori Minimum",
                formula=f"Dinaikkan ke batas aman minimum {floor_kcal:.0f} kkal/hari",
                kcal_delta=round(floor_kcal - running, 1),
                running_kcal=round(final_kcal, 1),
                citation=CITATIONS["PERKENI_2021"],
            )
        )

    # Secondary Mifflin-St Jeor comparison
    if anthropometry.abw_kg is not None:
        mifflin_weight = anthropometry.abw_kg
        weight_basis_label = f"Adjusted Body Weight ({mifflin_weight:.1f} kg)"
    else:
        mifflin_weight = weight_kg
        weight_basis_label = f"Berat Aktual ({mifflin_weight:.1f} kg)"

    sex_offset = 5.0 if sex == Sex.MALE else -161.0
    mifflin_bmr = 10.0 * mifflin_weight + 6.25 * height_cm - 5.0 * age + sex_offset
    pal = MIFFLIN_PAL_FACTORS[activity_level]
    mifflin_tdee = mifflin_bmr * pal + preg_addon

    tier_kcal, group_code = map_perkeni_diet_tier(final_kcal)

    return EnergyPrescription(
        basal_kcal=round(basal_kcal, 1),
        target_kcal=round(final_kcal, 1),
        perkeni_diet_tier_kcal=tier_kcal,
        perkeni_group_code=group_code,
        mifflin_bmr_kcal=round(mifflin_bmr, 1),
        mifflin_tdee_kcal=round(mifflin_tdee, 1),
        mifflin_weight_basis_label=weight_basis_label,
        safety_floor_applied=floor_applied,
        safety_floor_kcal=floor_kcal,
        audit_steps=tuple(audit),
    )
