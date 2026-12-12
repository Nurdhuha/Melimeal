"""Clinical constants, enumerations, and guideline references for Melimeal."""

from enum import StrEnum


class Sex(StrEnum):
    MALE = "Laki-laki"
    FEMALE = "Perempuan"


class DiabetesType(StrEnum):
    PREDIABETES = "Prediabetes"
    T1DM = "Diabetes Melitus Tipe 1"
    T2DM = "Diabetes Melitus Tipe 2"
    GESTATIONAL = "Diabetes Melitus Gestasional"


class ActivityLevel(StrEnum):
    VERY_LOW = "Sangat Rendah"
    LOW = "Rendah"
    MODERATE = "Sedang"
    HIGH = "Tinggi"
    VERY_HIGH = "Sangat Tinggi"


class PregnancyStatus(StrEnum):
    NONE = "Tidak Hamil / Menyusui"
    PREGNANT_T1 = "Hamil Trimester 1"
    PREGNANT_T2 = "Hamil Trimester 2"
    PREGNANT_T3 = "Hamil Trimester 3"
    LACTATING_0_6M = "Menyusui 0-6 Bulan"
    LACTATING_7_12M = "Menyusui 7-12 Bulan"


class BmiStandard(StrEnum):
    WHO_ASIA_PACIFIC = "who_asia_pacific"
    KEMENKES_RI = "kemenkes_ri"
    WHO_GLOBAL = "who_global"


class WeightStatus(StrEnum):
    UNDERWEIGHT = "Kurang"
    NORMAL = "Normal"
    OVERWEIGHT = "Berlebih"
    OBESE = "Obesitas"


MEAL_SLOTS: tuple[str, ...] = (
    "Sarapan",
    "Selingan Pagi",
    "Makan Siang",
    "Selingan Sore",
    "Makan Malam",
)

SLOT_ENERGY_SHARES: dict[str, float] = {
    "Sarapan": 0.20,
    "Selingan Pagi": 0.10,
    "Makan Siang": 0.30,
    "Selingan Sore": 0.15,
    "Makan Malam": 0.25,
}

PERKENI_ACTIVITY_ADDONS: dict[ActivityLevel, float] = {
    ActivityLevel.VERY_LOW: 0.10,
    ActivityLevel.LOW: 0.20,
    ActivityLevel.MODERATE: 0.30,
    ActivityLevel.HIGH: 0.40,
    ActivityLevel.VERY_HIGH: 0.50,
}

MIFFLIN_PAL_FACTORS: dict[ActivityLevel, float] = {
    ActivityLevel.VERY_LOW: 1.20,
    ActivityLevel.LOW: 1.375,
    ActivityLevel.MODERATE: 1.55,
    ActivityLevel.HIGH: 1.725,
    ActivityLevel.VERY_HIGH: 1.90,
}

PERKENI_WEIGHT_ADJUSTMENTS: dict[WeightStatus, float] = {
    WeightStatus.UNDERWEIGHT: 0.20,
    WeightStatus.NORMAL: 0.00,
    WeightStatus.OVERWEIGHT: -0.20,
    WeightStatus.OBESE: -0.30,
}

PREGNANCY_KCAL_ADDONS: dict[PregnancyStatus, float] = {
    PregnancyStatus.NONE: 0.0,
    PregnancyStatus.PREGNANT_T1: 180.0,
    PregnancyStatus.PREGNANT_T2: 300.0,
    PregnancyStatus.PREGNANT_T3: 300.0,
    PregnancyStatus.LACTATING_0_6M: 330.0,
    PregnancyStatus.LACTATING_7_12M: 400.0,
}

PERKENI_DIET_TIERS: tuple[int, ...] = (1100, 1300, 1500, 1700, 1900, 2100, 2300, 2500)

ALLERGY_CANONICAL_MAP: dict[str, str] = {
    "Seafood": "seafood",
    "Daging Merah": "red_meat",
    "Kacang-kacangan": "nuts",
    "Dairy": "dairy",
    "Telur": "egg",
    "Gluten": "gluten",
    "Tidak Ada": "none",
}

DIET_PREF_OPTIONS: tuple[str, ...] = (
    "Normal",
    "Rendah Karbohidrat",
    "Vegetarian",
    "Vegan",
    "Bebas Gluten",
)

COMORBIDITY_OPTIONS: tuple[str, ...] = (
    "Tidak Ada",
    "Hipertensi",
    "Kolesterol Tinggi",
    "Penyakit Jantung",
    "Gangguan Ginjal",
)

MEDICATION_OPTIONS: tuple[str, ...] = (
    "Tanpa Obat (Modifikasi Gaya Hidup)",
    "Metformin",
    "Insulin",
    "Sulfonilurea (Glimepirid/Glibenklamid)",
    "SGLT2 Inhibitor / GLP-1 RA / DPP-4i",
)

CITATIONS: dict[str, str] = {
    "PERKENI_2021": "PERKENI (2021/2024). Pedoman Pengelolaan dan Pencegahan Diabetes Melitus Tipe 2 Dewasa di Indonesia.",
    "WHO_AP_2000": "WHO/IASO/IOTF (2000). The Asia-Pacific Perspective: Redefining Obesity and Its Treatment.",
    "KEMENKES_TKPI": "Kementerian Kesehatan RI (2020). Tabel Komposisi Pangan Indonesia (TKPI) & Daftar Bahan Makanan Penukar (DBMP).",
    "ADA_2024": "American Diabetes Association (2024). Standards of Care in Diabetes — Facilitating Positive Health Behaviors and Well-being.",
    "KDIGO_2022": "KDIGO (2022). Clinical Practice Guideline for Diabetes Management in Chronic Kidney Disease.",
    "SYDNEY_GI": "Atkinson FS et al. (2021). International Tables of Glycemic Index and Glycemic Load Values (University of Sydney).",
}
