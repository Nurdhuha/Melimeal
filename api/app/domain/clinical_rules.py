"""Clinical comorbidity, medication, glycemic, and dietary safety rule engine."""

from dataclasses import dataclass
from typing import Literal

from app.domain.constants import (
    ALLERGY_CANONICAL_MAP,
    CITATIONS,
    DIET_PREF_OPTIONS,
    SLOT_ENERGY_SHARES,
    DiabetesType,
)


@dataclass(frozen=True)
class ClinicalGuardrailAlert:
    severity: Literal["info", "warning", "critical"]
    code: str
    title: str
    detail: str
    citation: str


@dataclass(frozen=True)
class NutritionalConstraints:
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
    excluded_allergens: frozenset[str]
    required_diet_tags: frozenset[str]
    strict_insulin_carb_split: bool
    ckd_protein_restricted: bool
    slot_carb_targets_g: dict[str, float]
    alerts: tuple[ClinicalGuardrailAlert, ...]


def validate_dietary_selections(
    allergies: list[str],
    dietary_preferences: list[str],
    comorbidities: list[str],
) -> tuple[list[str], list[str], list[str]]:
    """Validate and normalize allergies, dietary preferences, and comorbidities."""
    if "Tidak Ada" in allergies and len(allergies) > 1:
        raise ValueError("Pilihan pantangan 'Tidak Ada' tidak dapat digabungkan dengan alergi lain.")
    if "Tidak Ada" in comorbidities and len(comorbidities) > 1:
        raise ValueError("Pilihan komorbiditas 'Tidak Ada' tidak dapat digabungkan dengan kondisi lain.")
    if "Normal" in dietary_preferences and len(dietary_preferences) > 1:
        raise ValueError("Preferensi diet 'Normal' tidak dapat digabungkan dengan diet khusus lain.")

    for pref in dietary_preferences:
        if pref not in DIET_PREF_OPTIONS:
            raise ValueError(f"Preferensi diet tidak dikenal: {pref}")

    norm_allergies = [a for a in allergies if a != "Tidak Ada"]
    norm_comorbidities = [c for c in comorbidities if c != "Tidak Ada"]
    norm_prefs = [p for p in dietary_preferences if p != "Normal"]
    return norm_allergies, norm_prefs, norm_comorbidities


def derive_clinical_constraints(
    target_kcal: float,
    bbi_kg: float,
    diabetes_type: DiabetesType,
    hba1c_pct: float | None,
    fbg_mg_dl: float | None,
    ppbg_mg_dl: float | None,
    egfr_ml_min: float | None,
    medications: list[str],
    comorbidities: list[str],
    allergies: list[str],
    dietary_preferences: list[str],
) -> NutritionalConstraints:
    """Derive safe nutrient intervals, hard exclusions, and clinical alerts."""
    norm_allergies, norm_prefs, norm_comorbidities = validate_dietary_selections(
        allergies, dietary_preferences, comorbidities
    )

    alerts: list[ClinicalGuardrailAlert] = []
    excluded_allergens: set[str] = set()
    for a in norm_allergies:
        canonical = ALLERGY_CANONICAL_MAP.get(a, a.lower())
        if canonical != "none":
            excluded_allergens.add(canonical)

    required_diet_tags: set[str] = set()
    if "Vegan" in norm_prefs:
        required_diet_tags.add("vegan")
        excluded_allergens.update({"dairy", "egg", "seafood", "red_meat"})
    elif "Vegetarian" in norm_prefs:
        required_diet_tags.add("vegetarian")
        excluded_allergens.update({"seafood", "red_meat"})

    if "Bebas Gluten" in norm_prefs:
        excluded_allergens.add("gluten")

    # Determine CKD status
    has_ckd = "Gangguan Ginjal" in norm_comorbidities or (
        egfr_ml_min is not None and egfr_ml_min < 60.0
    )

    # Determine carbohydrate targets
    low_carb_pref = "Rendah Karbohidrat" in norm_prefs
    if low_carb_pref:
        carb_pct_min = 0.45
        carb_pct_target = 0.47
        carb_pct_max = 0.52
        alerts.append(
            ClinicalGuardrailAlert(
                severity="info",
                code="LOW_CARB_ADAPTED",
                title="Karbohidrat Disesuaikan (45–52% Energi)",
                detail=(
                    "Proporsi karbohidrat diturunkan ke batas bawah aman (minimal 130 g/hari "
                    "untuk kebutuhan glukosa otak dan pencegahan ketosis)."
                ),
                citation=CITATIONS["ADA_2024"],
            )
        )
    else:
        carb_pct_min = 0.45
        carb_pct_target = 0.55
        carb_pct_max = 0.60

    carb_min_g = max(130.0, round((target_kcal * carb_pct_min) / 4.0, 1))
    carb_target_g = max(carb_min_g, round((target_kcal * carb_pct_target) / 4.0, 1))
    carb_max_g = max(carb_target_g + 10.0, round((target_kcal * carb_pct_max) / 4.0, 1))

    # Protein bounds (CKD override protects glomerular filtration)
    if has_ckd:
        ckd_cap_g = round(0.8 * bbi_kg, 1)
        protein_target_g = ckd_cap_g
        protein_min_g = round(max(0.65 * bbi_kg, ckd_cap_g * 0.85), 1)
        protein_max_g = round(ckd_cap_g * 1.05, 1)
        alerts.append(
            ClinicalGuardrailAlert(
                severity="critical",
                code="CKD_PROTEIN_CAP",
                title="Pembatasan Protein Ginjal (≤ 0,8 g/kg BBI/hari)",
                detail=(
                    f"Protein harian dibatasi hingga ±{ckd_cap_g:.1f} g/hari dan natrium ≤ 2.000 mg/hari "
                    "sesuai pedoman CKD non-dialisis. Wajib konfirmasi nilai kalium & fosfor dengan dokter/ahli gizi."
                ),
                citation=CITATIONS["KDIGO_2022"],
            )
        )
    else:
        protein_min_g = round((target_kcal * 0.14) / 4.0, 1)
        protein_target_g = round((target_kcal * 0.18) / 4.0, 1)
        protein_max_g = round((target_kcal * 0.22) / 4.0, 1)

    # Fat, saturated fat, and cholesterol bounds
    has_dyslipidemia_or_cvd = (
        "Kolesterol Tinggi" in norm_comorbidities or "Penyakit Jantung" in norm_comorbidities
    )
    fat_min_g = round((target_kcal * 0.20) / 9.0, 1)
    fat_target_g = round((target_kcal * 0.25) / 9.0, 1)
    fat_max_g = round((target_kcal * (0.30 if (low_carb_pref or has_ckd) else 0.28)) / 9.0, 1)

    if has_dyslipidemia_or_cvd:
        saturated_fat_max_g = round((target_kcal * 0.07) / 9.0, 1)
        cholesterol_max_mg = 200.0
        alerts.append(
            ClinicalGuardrailAlert(
                severity="warning",
                code="CARDIO_LIPID_LIMIT",
                title="Proteksi Kardiovaskular & Dislipidemia",
                detail=(
                    f"Lemak jenuh dibatasi < 7% kalori (≤ {saturated_fat_max_g:.1f} g/hari) dan "
                    "kolesterol < 200 mg/hari dengan prioritas asam lemak tak jenuh serta serat larut."
                ),
                citation=CITATIONS["ADA_2024"],
            )
        )
    else:
        saturated_fat_max_g = round((target_kcal * 0.10) / 9.0, 1)
        cholesterol_max_mg = 300.0

    # Sodium bounds
    has_hypertension = "Hipertensi" in norm_comorbidities
    if has_hypertension:
        sodium_max_mg = 1500.0
        alerts.append(
            ClinicalGuardrailAlert(
                severity="warning",
                code="HTN_DASH_SODIUM",
                title="Target Natrium Ketat DASH (≤ 1.500 mg/hari)",
                detail=(
                    "Komorbid hipertensi mengaktifkan batas natrium ketat ≤ 1.500 mg/hari. "
                    "Hindari kecap manis/asin berlebih, kaldu instan, dan makanan olahan."
                ),
                citation=CITATIONS["ADA_2024"],
            )
        )
    elif has_ckd or "Penyakit Jantung" in norm_comorbidities:
        sodium_max_mg = 2000.0
    else:
        sodium_max_mg = 2300.0

    # Fiber target (scaled conservatively so smaller kcal diets remain solvable)
    fiber_min_g = round(min(28.0, max(18.0, (target_kcal / 1000.0) * 14.0)), 1)

    # Medications & hypoglycemia risk
    has_hypo_med = any(
        "Insulin" in med or "Sulfonilurea" in med for med in medications
    ) or diabetes_type == DiabetesType.T1DM
    if has_hypo_med:
        alerts.append(
            ClinicalGuardrailAlert(
                severity="warning",
                code="HYPOGLYCEMIA_SCHEDULE",
                title="Jadwal Karbohidrat Konsisten (Terapi Insulin / Sulfonilurea)",
                detail=(
                    "Distribusi karbohidrat dibagi konsisten pada 3 makan utama + 2 selingan. "
                    "Jangan melewatkan jam makan dan siapkan penanganan Aturan 15-15 bila glukosa < 70 mg/dL."
                ),
                citation=CITATIONS["PERKENI_2021"],
            )
        )

    # Glycemic control tightening
    hyperglycemic = (
        (hba1c_pct is not None and hba1c_pct >= 8.0)
        or (fbg_mg_dl is not None and fbg_mg_dl >= 130.0)
        or (ppbg_mg_dl is not None and ppbg_mg_dl >= 180.0)
    )
    if hyperglycemic:
        target_weighted_gi_max = 50.0
        max_meal_gl = 16.0
        alerts.append(
            ClinicalGuardrailAlert(
                severity="warning",
                code="STRICT_GLYCEMIC_LOAD",
                title="Prioritas Indeks Glikemik Rendah (GI ≤ 50, GL/Makan ≤ 16)",
                detail=(
                    "Nilai HbA1c/glukosa Anda berada di atas target PERKENI (<7%, GDP 80–130, GD2PP <180). "
                    "Optimizer memprioritaskan sumber karbohidrat ber-IG rendah dan tinggi serat."
                ),
                citation=CITATIONS["PERKENI_2021"],
            )
        )
    else:
        target_weighted_gi_max = 55.0
        max_meal_gl = 20.0

    if diabetes_type == DiabetesType.GESTATIONAL:
        alerts.append(
            ClinicalGuardrailAlert(
                severity="info",
                code="GDM_MONITORING",
                title="Pemantauan Diabetes Gestasional",
                detail=(
                    "Kebutuhan energi kehamilan tidak diturunkan untuk penurunan berat badan; "
                    "fokus pada distribusi karbohidrat merata dan pemantauan glukosa 1–2 jam pasca makan."
                ),
                citation=CITATIONS["ADA_2024"],
            )
        )

    slot_carb_targets_g = {
        slot: round(carb_target_g * share, 1)
        for slot, share in SLOT_ENERGY_SHARES.items()
    }

    return NutritionalConstraints(
        target_kcal=target_kcal,
        carb_min_g=carb_min_g,
        carb_target_g=carb_target_g,
        carb_max_g=carb_max_g,
        protein_min_g=protein_min_g,
        protein_target_g=protein_target_g,
        protein_max_g=protein_max_g,
        fat_min_g=fat_min_g,
        fat_target_g=fat_target_g,
        fat_max_g=fat_max_g,
        fiber_min_g=fiber_min_g,
        sodium_max_mg=sodium_max_mg,
        saturated_fat_max_g=saturated_fat_max_g,
        cholesterol_max_mg=cholesterol_max_mg,
        target_weighted_gi_max=target_weighted_gi_max,
        max_meal_gl=max_meal_gl,
        excluded_allergens=frozenset(excluded_allergens),
        required_diet_tags=frozenset(required_diet_tags),
        strict_insulin_carb_split=has_hypo_med,
        ckd_protein_restricted=has_ckd,
        slot_carb_targets_g=slot_carb_targets_g,
        alerts=tuple(alerts),
    )
