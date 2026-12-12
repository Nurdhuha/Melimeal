"""Evidence-based anthropometric assessment (BMI, Broca BBI, ABW, Waist Risk)."""

from dataclasses import dataclass

from app.domain.constants import CITATIONS, BmiStandard, Sex, WeightStatus


@dataclass(frozen=True)
class AnthropometryResult:
    bmi: float
    bmi_standard: BmiStandard
    bmi_category: str
    weight_status: WeightStatus
    kemenkes_category: str
    who_global_category: str
    bbi_kg: float
    broca_reduction_applied: bool
    abw_kg: float | None
    waist_cm: float | None
    central_obesity_risk: bool | None
    citations: tuple[str, ...]


def classify_bmi_asia_pacific(bmi: float) -> tuple[str, WeightStatus]:
    if bmi < 18.5:
        return "Berat Badan Kurang", WeightStatus.UNDERWEIGHT
    if bmi < 23.0:
        return "Berat Badan Normal", WeightStatus.NORMAL
    if bmi < 25.0:
        return "Berat Badan Berlebih (Berisiko)", WeightStatus.OVERWEIGHT
    if bmi < 30.0:
        return "Obesitas Tingkat I", WeightStatus.OBESE
    return "Obesitas Tingkat II", WeightStatus.OBESE


def classify_bmi_kemenkes(bmi: float) -> tuple[str, WeightStatus]:
    if bmi < 18.5:
        return "Kurus (Berat Badan Kurang)", WeightStatus.UNDERWEIGHT
    if bmi <= 25.0:
        return "Normal", WeightStatus.NORMAL
    if bmi <= 27.0:
        return "Gemuk Ringan (Overweight)", WeightStatus.OVERWEIGHT
    return "Gemuk Berat (Obesitas)", WeightStatus.OBESE


def classify_bmi_who_global(bmi: float) -> tuple[str, WeightStatus]:
    if bmi < 18.5:
        return "Underweight", WeightStatus.UNDERWEIGHT
    if bmi < 25.0:
        return "Normal", WeightStatus.NORMAL
    if bmi < 30.0:
        return "Overweight", WeightStatus.OVERWEIGHT
    return "Obese", WeightStatus.OBESE


def calculate_broca_bbi_kg(height_cm: float, sex: Sex) -> tuple[float, bool]:
    """Calculate PERKENI/Broca Ideal Body Weight (BBI) with short-stature exceptions.

    For males < 160 cm and females < 150 cm, the 0.9 multiplier is omitted per PERKENI.
    """
    if height_cm < 110.0 or height_cm > 250.0:
        raise ValueError("Tinggi badan dewasa harus berada antara 110 cm dan 250 cm.")

    raw = height_cm - 100.0
    apply_reduction = (sex == Sex.MALE and height_cm >= 160.0) or (
        sex == Sex.FEMALE and height_cm >= 150.0
    )
    bbi = raw * 0.9 if apply_reduction else raw
    return round(bbi, 2), apply_reduction


def assess_anthropometry(
    weight_kg: float,
    height_cm: float,
    sex: Sex,
    waist_cm: float | None = None,
    bmi_standard: BmiStandard = BmiStandard.WHO_ASIA_PACIFIC,
) -> AnthropometryResult:
    """Compute BMI, unified weight status, Broca BBI, ABW, and central obesity risk."""
    if weight_kg < 25.0 or weight_kg > 350.0:
        raise ValueError("Berat badan dewasa harus berada antara 25 kg dan 350 kg.")

    height_m = height_cm / 100.0
    bmi_exact = weight_kg / (height_m**2)
    bmi = round(bmi_exact, 2)

    ap_label, ap_status = classify_bmi_asia_pacific(bmi_exact)
    kem_label, kem_status = classify_bmi_kemenkes(bmi_exact)
    who_label, who_status = classify_bmi_who_global(bmi_exact)

    if bmi_standard == BmiStandard.WHO_ASIA_PACIFIC:
        bmi_category, weight_status = ap_label, ap_status
    elif bmi_standard == BmiStandard.KEMENKES_RI:
        bmi_category, weight_status = kem_label, kem_status
    else:
        bmi_category, weight_status = who_label, who_status

    bbi_kg, broca_reduction_applied = calculate_broca_bbi_kg(height_cm, sex)

    abw_kg: float | None = None
    if bmi_exact >= 30.0:
        abw_kg = round(bbi_kg + 0.25 * (weight_kg - bbi_kg), 2)

    central_obesity_risk: bool | None = None
    if waist_cm is not None:
        if waist_cm < 40.0 or waist_cm > 220.0:
            raise ValueError("Lingkar pinggang harus berada antara 40 cm dan 220 cm.")
        threshold = 90.0 if sex == Sex.MALE else 80.0
        central_obesity_risk = waist_cm >= threshold

    return AnthropometryResult(
        bmi=bmi,
        bmi_standard=bmi_standard,
        bmi_category=bmi_category,
        weight_status=weight_status,
        kemenkes_category=kem_label,
        who_global_category=who_label,
        bbi_kg=bbi_kg,
        broca_reduction_applied=broca_reduction_applied,
        abw_kg=abw_kg,
        waist_cm=waist_cm,
        central_obesity_risk=central_obesity_risk,
        citations=(CITATIONS["WHO_AP_2000"], CITATIONS["PERKENI_2021"]),
    )
