"""Constraint-based MILP meal plan optimizer and DBMP food swapper."""

import hashlib
import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp

from app.domain.clinical_rules import NutritionalConstraints
from app.domain.constants import MEAL_SLOTS, SLOT_ENERGY_SHARES
from app.domain.glycemic import (
    FoodNutritionLine,
    GlycemicMetrics,
    compute_glycemic_metrics,
    scale_food_item,
    summarize_dbmp_exchanges,
)

DATA_DIR = Path(__file__).resolve().parents[2] / "data"


@dataclass(frozen=True)
class MealSlotPlan:
    slot_name: str
    target_kcal: float
    actual_kcal: float
    carbs_g: float
    protein_g: float
    fat_g: float
    fiber_g: float
    sodium_mg: float
    glycemic: GlycemicMetrics
    items: tuple[FoodNutritionLine, ...]
    dbmp_summary: dict[str, float]


@dataclass(frozen=True)
class OptimizedMealPlan:
    slots: tuple[MealSlotPlan, ...]
    total_kcal: float
    total_carbs_g: float
    total_protein_g: float
    total_fat_g: float
    total_fiber_g: float
    total_saturated_fat_g: float
    total_cholesterol_mg: float
    total_sodium_mg: float
    daily_glycemic: GlycemicMetrics
    daily_dbmp_summary: dict[str, float]
    solver_status: str
    warnings: tuple[str, ...]


@dataclass(frozen=True)
class SwapCandidate:
    food_id: str
    name: str
    dbmp_group: str
    recommended_servings: float
    urt_label: str
    kcal: float
    carbs_g: float
    protein_g: float
    fat_g: float
    fiber_g: float
    sodium_mg: float
    gi_value: float
    gl_value: float
    delta_kcal: float
    delta_gl: float
    delta_sodium_mg: float
    safe_for_profile: bool


@lru_cache(maxsize=2)
def _load_default_foods() -> tuple[dict, ...]:
    with (DATA_DIR / "tkpi_foods.json").open("r", encoding="utf-8") as handle:
        return tuple(json.load(handle))


@lru_cache(maxsize=2)
def _load_default_tiers() -> tuple[dict, ...]:
    with (DATA_DIR / "perkeni_diet_groups.json").open("r", encoding="utf-8") as handle:
        return tuple(json.load(handle)["tiers"])


def load_foods_dataset(path: Path | None = None) -> list[dict]:
    if path is None:
        return list(_load_default_foods())
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def load_perkeni_tiers(path: Path | None = None) -> list[dict]:
    if path is None:
        return list(_load_default_tiers())
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)["tiers"]


def filter_safe_foods(foods: list[dict], constraints: NutritionalConstraints) -> list[dict]:
    """Exclude foods containing forbidden allergens or missing required diet tags."""
    safe: list[dict] = []
    for food in foods:
        food_allergens = set(food.get("allergens", []))
        if food_allergens & constraints.excluded_allergens:
            continue
        diet_tags = set(food.get("diet_tags", []))
        if constraints.required_diet_tags and not constraints.required_diet_tags.issubset(diet_tags):
            continue
        safe.append(food)
    return safe


def _portion_options(food: dict) -> tuple[float, ...]:
    group = food["dbmp_group"]
    if group == "karbohidrat":
        return (0.5, 1.0, 1.5, 2.0)
    if group in ("protein_hewani", "protein_nabati"):
        return (0.5, 1.0, 1.5)
    return (0.5, 1.0, 1.5)


def _deterministic_variety_cost(food_id: str, slot: str, variation_seed: int) -> float:
    digest = hashlib.sha256(f"{variation_seed}:{slot}:{food_id}".encode()).hexdigest()
    return (int(digest[:6], 16) / 0xFFFFFF) * 1.5


def optimize_daily_meal_plan(
    constraints: NutritionalConstraints,
    foods: list[dict] | None = None,
    variation_seed: int = 0,
) -> OptimizedMealPlan:
    """Solve a goal-programming MILP for a 5-slot daily diabetes menu."""
    all_foods = foods if foods is not None else load_foods_dataset()
    safe_foods = filter_safe_foods(all_foods, constraints)
    if not safe_foods:
        raise ValueError("Tidak ada bahan makanan yang memenuhi seluruh kombinasi alergi dan diet Anda.")

    # Build binary decision variables for (food, slot, serving_multiplier)
    options: list[tuple[dict, str, float]] = []
    pair_indices: dict[tuple[str, str], list[int]] = {}
    food_day_indices: dict[str, list[int]] = {}
    slot_indices: dict[str, list[int]] = {s: [] for s in MEAL_SLOTS}
    slot_group_indices: dict[tuple[str, str], list[int]] = {}

    for food in safe_foods:
        for slot in MEAL_SLOTS:
            if slot not in food["meal_slots"]:
                continue
            for mult in _portion_options(food):
                idx = len(options)
                options.append((food, slot, mult))
                pair_indices.setdefault((food["id"], slot), []).append(idx)
                food_day_indices.setdefault(food["id"], []).append(idx)
                slot_indices[slot].append(idx)
                slot_group_indices.setdefault((slot, food["dbmp_group"]), []).append(idx)

    n_bin = len(options)
    if n_bin == 0:
        raise ValueError("Kandidat menu tidak mencukupi untuk menyusun jadwal makan harian.")

    # Continuous slack variables for goal programming:
    # 0: kcal_pos, 1: kcal_neg
    # 2: carb_pos, 3: carb_neg
    # 4: prot_pos, 5: prot_neg
    # 6: fat_pos, 7: fat_neg
    # 8: fiber_def
    # 9..13: slot_kcal_pos[0..4], 14..18: slot_kcal_neg[0..4]
    # 19..23: slot_carb_pos[0..4], 24..28: slot_carb_neg[0..4]
    # 29..33: slot_gl_excess[0..4]
    n_slack = 34
    n_vars = n_bin + n_slack

    c = np.zeros(n_vars, dtype=float)
    integrality = np.zeros(n_vars, dtype=int)
    integrality[:n_bin] = 1
    lb = np.zeros(n_vars, dtype=float)
    ub = np.full(n_vars, np.inf, dtype=float)
    ub[:n_bin] = 1.0

    # Objective weights on binary variables: minimize Glycemic Load + preference variety jitter + tiny item count
    for idx, (food, slot, mult) in enumerate(options):
        gl = (food["gi_value"] * (food["net_carbs_g"] * mult)) / 100.0
        gi_penalty = 0.0
        if food["gi_value"] > constraints.target_weighted_gi_max and food["net_carbs_g"] > 5.0:
            gi_penalty = 4.0 * mult
        c[idx] = 0.35 * gl + gi_penalty + _deterministic_variety_cost(food["id"], slot, variation_seed) + 0.05

    # Objective weights on slack variables
    c[n_bin + 0] = 0.8   # kcal_pos
    c[n_bin + 1] = 0.8   # kcal_neg
    c[n_bin + 2] = 1.2   # carb_pos
    c[n_bin + 3] = 1.2   # carb_neg
    c[n_bin + 4] = 1.4   # prot_pos
    c[n_bin + 5] = 1.4   # prot_neg
    c[n_bin + 6] = 1.0   # fat_pos
    c[n_bin + 7] = 1.0   # fat_neg
    c[n_bin + 8] = 3.5   # fiber_def
    for s_i in range(5):
        c[n_bin + 9 + s_i] = 0.35
        c[n_bin + 14 + s_i] = 0.35
        c[n_bin + 19 + s_i] = 0.45 if constraints.strict_insulin_carb_split else 0.20
        c[n_bin + 24 + s_i] = 0.45 if constraints.strict_insulin_carb_split else 0.20
        c[n_bin + 29 + s_i] = 3.0

    rows: list[np.ndarray] = []
    row_lb: list[float] = []
    row_ub: list[float] = []

    def add_row(coeffs: dict[int, float], low: float, high: float) -> None:
        vec = np.zeros(n_vars, dtype=float)
        for k, v in coeffs.items():
            vec[k] = v
        rows.append(vec)
        row_lb.append(low)
        row_ub.append(high)

    # 1. At most 1 serving option per (food, slot)
    for idxs in pair_indices.values():
        add_row({i: 1.0 for i in idxs}, 0.0, 1.0)

    # 2. Daily uniqueness for primary foods (karbohidrat, protein_hewani, protein_nabati, sayuran_b, buah)
    for idxs in food_day_indices.values():
        food_obj = options[idxs[0]][0]
        max_day = 2.0 if food_obj["dbmp_group"] in ("minyak", "sayuran_a", "susu") else 1.0
        add_row({i: 1.0 for i in idxs}, 0.0, max_day)

    # 3. Structural slot constraints
    main_slots = ("Sarapan", "Makan Siang", "Makan Malam")
    snack_slots = ("Selingan Pagi", "Selingan Sore")

    for slot in main_slots:
        carb_idxs = slot_group_indices.get((slot, "karbohidrat"), [])
        if carb_idxs:
            add_row({i: 1.0 for i in carb_idxs}, 1.0, 1.0)

        prot_idxs = slot_group_indices.get((slot, "protein_hewani"), []) + slot_group_indices.get(
            (slot, "protein_nabati"), []
        )
        if prot_idxs:
            add_row({i: 1.0 for i in prot_idxs}, 1.0, 2.0)

        veg_idxs = slot_group_indices.get((slot, "sayuran_a"), []) + slot_group_indices.get(
            (slot, "sayuran_b"), []
        )
        if veg_idxs:
            add_row({i: 1.0 for i in veg_idxs}, 1.0, 2.0)

        extra_idxs = (
            slot_group_indices.get((slot, "buah"), [])
            + slot_group_indices.get((slot, "susu"), [])
            + slot_group_indices.get((slot, "minyak"), [])
        )
        if extra_idxs:
            add_row({i: 1.0 for i in extra_idxs}, 0.0, 2.0)

    for slot in snack_slots:
        s_idxs = slot_indices[slot]
        if s_idxs:
            add_row({i: 1.0 for i in s_idxs}, 1.0, 2.0)

    # 4. Daily energy goal + hard outer safety corridor (+/- 10%)
    kcal_coeffs = {i: options[i][0]["kcal"] * options[i][2] for i in range(n_bin)}
    add_row(kcal_coeffs, constraints.target_kcal * 0.90, constraints.target_kcal * 1.10)
    kcal_goal = dict(kcal_coeffs)
    kcal_goal[n_bin + 0] = -1.0
    kcal_goal[n_bin + 1] = 1.0
    add_row(kcal_goal, constraints.target_kcal, constraints.target_kcal)

    # 5. Daily macro goals + clinical bounds
    carb_coeffs = {i: options[i][0]["carbs_g"] * options[i][2] for i in range(n_bin)}
    add_row(carb_coeffs, constraints.carb_min_g * 0.92, constraints.carb_max_g * 1.08)
    carb_goal = dict(carb_coeffs)
    carb_goal[n_bin + 2] = -1.0
    carb_goal[n_bin + 3] = 1.0
    add_row(carb_goal, constraints.carb_target_g, constraints.carb_target_g)

    prot_coeffs = {i: options[i][0]["protein_g"] * options[i][2] for i in range(n_bin)}
    # Hard ceiling enforced strictly when CKD protein cap is active
    prot_hard_max = (
        constraints.protein_max_g
        if constraints.ckd_protein_restricted
        else constraints.protein_max_g * 1.12
    )
    add_row(prot_coeffs, constraints.protein_min_g * 0.88, prot_hard_max)
    prot_goal = dict(prot_coeffs)
    prot_goal[n_bin + 4] = -1.0
    prot_goal[n_bin + 5] = 1.0
    add_row(prot_goal, constraints.protein_target_g, constraints.protein_target_g)

    fat_coeffs = {i: options[i][0]["fat_g"] * options[i][2] for i in range(n_bin)}
    add_row(fat_coeffs, constraints.fat_min_g * 0.85, constraints.fat_max_g * 1.15)
    fat_goal = dict(fat_coeffs)
    fat_goal[n_bin + 6] = -1.0
    fat_goal[n_bin + 7] = 1.0
    add_row(fat_goal, constraints.fat_target_g, constraints.fat_target_g)

    # 6. Hard safety limits: sodium, saturated fat, cholesterol; soft goal for fiber
    sodium_coeffs = {i: options[i][0]["sodium_mg"] * options[i][2] for i in range(n_bin)}
    add_row(sodium_coeffs, 0.0, constraints.sodium_max_mg)

    sat_fat_coeffs = {i: options[i][0]["saturated_fat_g"] * options[i][2] for i in range(n_bin)}
    add_row(sat_fat_coeffs, 0.0, constraints.saturated_fat_max_g)

    chol_coeffs = {i: options[i][0]["cholesterol_mg"] * options[i][2] for i in range(n_bin)}
    add_row(chol_coeffs, 0.0, constraints.cholesterol_max_mg)

    fiber_coeffs = {i: options[i][0]["fiber_g"] * options[i][2] for i in range(n_bin)}
    fiber_coeffs[n_bin + 8] = 1.0
    add_row(fiber_coeffs, constraints.fiber_min_g, np.inf)

    # 7. Per-slot energy and carbohydrate distribution goals
    for s_i, slot in enumerate(MEAL_SLOTS):
        s_target_kcal = constraints.target_kcal * SLOT_ENERGY_SHARES[slot]
        s_kcal = {i: options[i][0]["kcal"] * options[i][2] for i in slot_indices[slot]}
        s_kcal[n_bin + 9 + s_i] = -1.0
        s_kcal[n_bin + 14 + s_i] = 1.0
        add_row(s_kcal, s_target_kcal, s_target_kcal)

        s_target_carb = constraints.slot_carb_targets_g[slot]
        s_carb = {i: options[i][0]["carbs_g"] * options[i][2] for i in slot_indices[slot]}
        s_carb[n_bin + 19 + s_i] = -1.0
        s_carb[n_bin + 24 + s_i] = 1.0
        add_row(s_carb, s_target_carb, s_target_carb)

        s_gl = {
            i: (options[i][0]["gi_value"] * (options[i][0]["net_carbs_g"] * options[i][2])) / 100.0
            for i in slot_indices[slot]
        }
        s_gl[n_bin + 29 + s_i] = -1.0
        add_row(s_gl, -np.inf, constraints.max_meal_gl)

    A = np.vstack(rows)
    res = milp(
        c=c,
        integrality=integrality,
        bounds=Bounds(lb, ub),
        constraints=LinearConstraint(A, np.array(row_lb), np.array(row_ub)),
        options={"time_limit": 0.8, "mip_rel_gap": 0.02},
    )

    warnings: list[str] = []
    if res.x is None or (not res.success and res.status != 1):
        return _greedy_fallback_plan(constraints, safe_foods, variation_seed)

    selected_by_slot: dict[str, list[FoodNutritionLine]] = {s: [] for s in MEAL_SLOTS}
    for idx in range(n_bin):
        if res.x[idx] > 0.5:
            food, slot, mult = options[idx]
            selected_by_slot[slot].append(scale_food_item(food, mult))

    return _assemble_plan(
        selected_by_slot=selected_by_slot,
        constraints=constraints,
        solver_status="MILP_OPTIMAL",
        warnings=warnings,
    )


def _greedy_fallback_plan(
    constraints: NutritionalConstraints,
    safe_foods: list[dict],
    variation_seed: int,
) -> OptimizedMealPlan:
    """Deterministic constraint-respecting fallback when strict MILP bounds cannot all coexist."""
    selected_by_slot: dict[str, list[FoodNutritionLine]] = {s: [] for s in MEAL_SLOTS}
    used_primary_ids: set[str] = set()
    running_sodium = 0.0
    running_protein = 0.0
    running_chol = 0.0

    def pick_best(slot: str, groups: tuple[str, ...]) -> FoodNutritionLine | None:
        nonlocal running_sodium, running_protein, running_chol
        candidates = [
            f
            for f in safe_foods
            if f["dbmp_group"] in groups and slot in f["meal_slots"] and f["id"] not in used_primary_ids
        ]
        if not candidates:
            candidates = [f for f in safe_foods if f["dbmp_group"] in groups and slot in f["meal_slots"]]
        if not candidates:
            return None

        candidates.sort(
            key=lambda f: (
                f["gi_value"],
                f["sodium_mg"],
                _deterministic_variety_cost(f["id"], slot, variation_seed),
            )
        )
        for food in candidates:
            for mult in (1.0, 0.5):
                line = scale_food_item(food, mult)
                if running_sodium + line.sodium_mg > constraints.sodium_max_mg:
                    continue
                if constraints.ckd_protein_restricted and (
                    running_protein + line.protein_g > constraints.protein_max_g
                ):
                    continue
                if running_chol + line.cholesterol_mg > constraints.cholesterol_max_mg:
                    continue
                running_sodium += line.sodium_mg
                running_protein += line.protein_g
                running_chol += line.cholesterol_mg
                if food["dbmp_group"] not in ("minyak", "sayuran_a"):
                    used_primary_ids.add(food["id"])
                return line
        return None

    for slot in ("Sarapan", "Makan Siang", "Makan Malam"):
        for group_tuple in (
            ("karbohidrat",),
            ("protein_hewani", "protein_nabati"),
            ("sayuran_b", "sayuran_a"),
        ):
            line = pick_best(slot, group_tuple)
            if line:
                selected_by_slot[slot].append(line)

    for slot in ("Selingan Pagi", "Selingan Sore"):
        line = pick_best(slot, ("buah", "susu", "protein_nabati"))
        if line:
            selected_by_slot[slot].append(line)

    warnings = [
        "Sebagian target makro dilonggarkan secara otomatis oleh mode cadangan karena kombinasi batasan klinis sangat ketat."
    ]
    return _assemble_plan(
        selected_by_slot=selected_by_slot,
        constraints=constraints,
        solver_status="FALLBACK_HEURISTIC",
        warnings=warnings,
    )


def _assemble_plan(
    selected_by_slot: dict[str, list[FoodNutritionLine]],
    constraints: NutritionalConstraints,
    solver_status: str,
    warnings: list[str],
) -> OptimizedMealPlan:
    slot_plans: list[MealSlotPlan] = []
    all_lines: list[FoodNutritionLine] = []

    for slot in MEAL_SLOTS:
        items = selected_by_slot[slot]
        all_lines.extend(items)
        gly = compute_glycemic_metrics(items, daily=False)
        slot_plans.append(
            MealSlotPlan(
                slot_name=slot,
                target_kcal=round(constraints.target_kcal * SLOT_ENERGY_SHARES[slot], 1),
                actual_kcal=round(sum(x.kcal for x in items), 1),
                carbs_g=round(sum(x.carbs_g for x in items), 1),
                protein_g=round(sum(x.protein_g for x in items), 1),
                fat_g=round(sum(x.fat_g for x in items), 1),
                fiber_g=round(sum(x.fiber_g for x in items), 1),
                sodium_mg=round(sum(x.sodium_mg for x in items), 1),
                glycemic=gly,
                items=tuple(items),
                dbmp_summary=summarize_dbmp_exchanges(items),
            )
        )

    daily_glycemic = compute_glycemic_metrics(all_lines, daily=True)
    total_kcal = round(sum(x.kcal for x in all_lines), 1)
    total_carbs = round(sum(x.carbs_g for x in all_lines), 1)
    total_protein = round(sum(x.protein_g for x in all_lines), 1)
    total_fat = round(sum(x.fat_g for x in all_lines), 1)
    total_fiber = round(sum(x.fiber_g for x in all_lines), 1)
    total_sat_fat = round(sum(x.saturated_fat_g for x in all_lines), 1)
    total_chol = round(sum(x.cholesterol_mg for x in all_lines), 1)
    total_sodium = round(sum(x.sodium_mg for x in all_lines), 1)

    if total_fiber < constraints.fiber_min_g:
        warnings.append(
            f"Serat harian ({total_fiber:.1f} g) sedikit di bawah target optimal ({constraints.fiber_min_g:.1f} g); "
            "Anda dapat menambah porsi sayuran A."
        )

    return OptimizedMealPlan(
        slots=tuple(slot_plans),
        total_kcal=total_kcal,
        total_carbs_g=total_carbs,
        total_protein_g=total_protein,
        total_fat_g=total_fat,
        total_fiber_g=total_fiber,
        total_saturated_fat_g=total_sat_fat,
        total_cholesterol_mg=total_chol,
        total_sodium_mg=total_sodium,
        daily_glycemic=daily_glycemic,
        daily_dbmp_summary=summarize_dbmp_exchanges(all_lines),
        solver_status=solver_status,
        warnings=tuple(warnings),
    )


def find_swap_candidates(
    current_line: FoodNutritionLine,
    slot_name: str,
    constraints: NutritionalConstraints,
    foods: list[dict] | None = None,
    current_daily_sodium_mg: float = 0.0,
    current_daily_protein_g: float = 0.0,
    current_daily_chol_mg: float = 0.0,
) -> list[SwapCandidate]:
    """Find safe same-DBMP-group food alternatives with serving size matched to current kcal."""
    all_foods = foods if foods is not None else load_foods_dataset()
    safe_foods = filter_safe_foods(all_foods, constraints)

    candidates: list[SwapCandidate] = []
    for food in safe_foods:
        if food["id"] == current_line.food_id:
            continue
        if food["dbmp_group"] != current_line.dbmp_group:
            continue
        if slot_name not in food["meal_slots"]:
            continue

        # Choose discrete serving multiplier closest to current item's kcal (or carbs for carb items)
        possible_mults = _portion_options(food)
        best_mult = min(
            possible_mults,
            key=lambda m: abs(food["kcal"] * m - current_line.kcal)
            + (0.5 * abs(food["carbs_g"] * m - current_line.carbs_g) if food["dbmp_group"] == "karbohidrat" else 0.0),
        )
        scaled = scale_food_item(food, best_mult)

        new_sodium = current_daily_sodium_mg - current_line.sodium_mg + scaled.sodium_mg
        new_protein = current_daily_protein_g - current_line.protein_g + scaled.protein_g
        new_chol = current_daily_chol_mg - current_line.cholesterol_mg + scaled.cholesterol_mg

        safe_for_profile = (
            new_sodium <= constraints.sodium_max_mg
            and new_chol <= constraints.cholesterol_max_mg
            and (not constraints.ckd_protein_restricted or new_protein <= constraints.protein_max_g)
        )

        candidates.append(
            SwapCandidate(
                food_id=scaled.food_id,
                name=scaled.name,
                dbmp_group=scaled.dbmp_group,
                recommended_servings=scaled.servings,
                urt_label=scaled.urt_label,
                kcal=scaled.kcal,
                carbs_g=scaled.carbs_g,
                protein_g=scaled.protein_g,
                fat_g=scaled.fat_g,
                fiber_g=scaled.fiber_g,
                sodium_mg=scaled.sodium_mg,
                gi_value=scaled.gi_value,
                gl_value=scaled.gl_value,
                delta_kcal=round(scaled.kcal - current_line.kcal, 1),
                delta_gl=round(scaled.gl_value - current_line.gl_value, 1),
                delta_sodium_mg=round(scaled.sodium_mg - current_line.sodium_mg, 1),
                safe_for_profile=safe_for_profile,
            )
        )

    candidates.sort(key=lambda c: (not c.safe_for_profile, c.gi_value, abs(c.delta_kcal)))
    return candidates
