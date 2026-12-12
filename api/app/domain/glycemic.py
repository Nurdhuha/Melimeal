"""Glycemic Index (GI), Glycemic Load (GL), and DBMP exchange summary calculators."""

from dataclasses import dataclass

from app.domain.constants import CITATIONS


@dataclass(frozen=True)
class FoodNutritionLine:
    food_id: str
    name: str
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


@dataclass(frozen=True)
class GlycemicMetrics:
    weighted_gi: float
    gi_category: str
    total_gl: float
    gl_category: str
    total_net_carbs_g: float
    citation: str


def classify_gi(gi: float) -> str:
    if gi <= 55.0:
        return "Rendah"
    if gi < 70.0:
        return "Sedang"
    return "Tinggi"


def classify_meal_gl(gl: float) -> str:
    if gl <= 10.0:
        return "Rendah"
    if gl < 20.0:
        return "Sedang"
    return "Tinggi"


def classify_daily_gl(gl: float) -> str:
    if gl <= 80.0:
        return "Rendah"
    if gl < 120.0:
        return "Sedang"
    return "Tinggi"


def compute_glycemic_metrics(
    lines: list[FoodNutritionLine],
    *,
    daily: bool = False,
) -> GlycemicMetrics:
    """Compute carbohydrate-weighted GI and cumulative GL for a meal slot or full day."""
    total_net_carbs = sum(item.net_carbs_g for item in lines)
    total_gl = sum(item.gl_value for item in lines)

    if total_net_carbs > 0.0:
        weighted_gi = sum(item.gi_value * item.net_carbs_g for item in lines) / total_net_carbs
    else:
        weighted_gi = 0.0

    weighted_gi_round = round(weighted_gi, 1)
    total_gl_round = round(total_gl, 1)

    return GlycemicMetrics(
        weighted_gi=weighted_gi_round,
        gi_category=classify_gi(weighted_gi_round) if total_net_carbs > 0 else "Minimal Karbohidrat",
        total_gl=total_gl_round,
        gl_category=classify_daily_gl(total_gl_round) if daily else classify_meal_gl(total_gl_round),
        total_net_carbs_g=round(total_net_carbs, 1),
        citation=CITATIONS["SYDNEY_GI"],
    )


def scale_food_item(food: dict, servings: float) -> FoodNutritionLine:
    """Scale a TKPI food dictionary by serving multiplier with consistent URT formatting."""
    grams = round(food["serving_grams"] * servings, 1)
    net_carbs = round(food["net_carbs_g"] * servings, 1)
    gl_val = round((food["gi_value"] * (food["net_carbs_g"] * servings)) / 100.0, 1)
    urt = food["urt_label"] if servings == 1.0 else f"{servings:g}× ({food['urt_label']})"

    return FoodNutritionLine(
        food_id=food["id"],
        name=food["name"],
        dbmp_group=food["dbmp_group"],
        servings=servings,
        grams=grams,
        urt_label=urt,
        kcal=round(food["kcal"] * servings, 1),
        carbs_g=round(food["carbs_g"] * servings, 1),
        fiber_g=round(food["fiber_g"] * servings, 1),
        net_carbs_g=net_carbs,
        protein_g=round(food["protein_g"] * servings, 1),
        fat_g=round(food["fat_g"] * servings, 1),
        saturated_fat_g=round(food["saturated_fat_g"] * servings, 1),
        cholesterol_mg=round(food["cholesterol_mg"] * servings, 1),
        sodium_mg=round(food["sodium_mg"] * servings, 1),
        gi_value=round(food["gi_value"], 1),
        gl_value=gl_val,
        source_ref=food.get("source_ref", CITATIONS["KEMENKES_TKPI"]),
    )


def summarize_dbmp_exchanges(lines: list[FoodNutritionLine]) -> dict[str, float]:
    """Sum serving counts across the 8 canonical Indonesian DBMP exchange groups."""
    groups = {
        "Karbohidrat": 0.0,
        "Protein Hewani": 0.0,
        "Protein Nabati": 0.0,
        "Sayuran A": 0.0,
        "Sayuran B": 0.0,
        "Buah": 0.0,
        "Susu": 0.0,
        "Minyak": 0.0,
    }
    key_to_label = {
        "karbohidrat": "Karbohidrat",
        "protein_hewani": "Protein Hewani",
        "protein_nabati": "Protein Nabati",
        "sayuran_a": "Sayuran A",
        "sayuran_b": "Sayuran B",
        "buah": "Buah",
        "susu": "Susu",
        "minyak": "Minyak",
    }
    for line in lines:
        label = key_to_label.get(line.dbmp_group)
        if label:
            groups[label] = round(groups[label] + line.servings, 2)
    return groups
