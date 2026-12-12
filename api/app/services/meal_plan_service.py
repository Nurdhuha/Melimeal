"""Meal plan generation, serialization, and DBMP swap orchestration service."""

from fastapi import status
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.db.models import MealPlan, MealPlanItem, PatientProfile
from app.domain.constants import MEAL_SLOTS, SLOT_ENERGY_SHARES
from app.domain.glycemic import (
    FoodNutritionLine,
    compute_glycemic_metrics,
    scale_food_item,
    summarize_dbmp_exchanges,
)
from app.domain.optimizer import (
    find_swap_candidates,
    load_foods_dataset,
    load_perkeni_tiers,
    optimize_daily_meal_plan,
)
from app.repositories import meal_plan_repo, profile_repo
from app.schemas.meal_plan import (
    GlycemicMetricsDTO,
    MealPlanItemDTO,
    MealPlanResponse,
    MealSlotDTO,
    SwapCandidateDTO,
    SwapItemRequest,
)
from app.schemas.patient import GuardrailAlertDTO
from app.services.assessment_service import (
    compute_clinical_bundle_from_request,
    profile_model_to_request,
)


def _get_perkeni_slots_for_tier(tier_kcal: int) -> list[dict]:
    tiers = load_perkeni_tiers()
    for tier in tiers:
        if tier["kcal"] == tier_kcal:
            return tier["slots"]
    return tiers[0]["slots"]


def _item_model_to_line(item: MealPlanItem) -> FoodNutritionLine:
    return FoodNutritionLine(
        food_id=item.food_id,
        name=item.food_name,
        dbmp_group=item.dbmp_group,
        servings=item.servings,
        grams=item.grams,
        urt_label=item.urt_label,
        kcal=item.kcal,
        carbs_g=item.carbs_g,
        fiber_g=item.fiber_g,
        net_carbs_g=item.net_carbs_g,
        protein_g=item.protein_g,
        fat_g=item.fat_g,
        saturated_fat_g=item.saturated_fat_g,
        cholesterol_mg=item.cholesterol_mg,
        sodium_mg=item.sodium_mg,
        gi_value=item.gi_value,
        gl_value=item.gl_value,
        source_ref=item.source_ref,
    )


def serialize_meal_plan(plan: MealPlan) -> MealPlanResponse:
    items_by_slot: dict[str, list[MealPlanItem]] = {slot: [] for slot in MEAL_SLOTS}
    for item in plan.items:
        items_by_slot.setdefault(item.slot_name, []).append(item)

    all_lines = [_item_model_to_line(i) for i in plan.items]
    daily_gly = compute_glycemic_metrics(all_lines, daily=True)
    daily_dbmp = summarize_dbmp_exchanges(all_lines)
    tier_kcal = plan.calculation_audit.get("energy", {}).get("perkeni_diet_tier_kcal", 1700)

    slot_dtos: list[MealSlotDTO] = []
    for slot in MEAL_SLOTS:
        slot_models = items_by_slot.get(slot, [])
        slot_lines = [_item_model_to_line(m) for m in slot_models]
        slot_gly = compute_glycemic_metrics(slot_lines, daily=False)
        slot_dtos.append(
            MealSlotDTO(
                slot_name=slot,
                target_kcal=round(plan.target_kcal * SLOT_ENERGY_SHARES[slot], 1),
                actual_kcal=round(sum(x.kcal for x in slot_lines), 1),
                carbs_g=round(sum(x.carbs_g for x in slot_lines), 1),
                protein_g=round(sum(x.protein_g for x in slot_lines), 1),
                fat_g=round(sum(x.fat_g for x in slot_lines), 1),
                fiber_g=round(sum(x.fiber_g for x in slot_lines), 1),
                sodium_mg=round(sum(x.sodium_mg for x in slot_lines), 1),
                glycemic=GlycemicMetricsDTO(
                    weighted_gi=slot_gly.weighted_gi,
                    gi_category=slot_gly.gi_category,
                    total_gl=slot_gly.total_gl,
                    gl_category=slot_gly.gl_category,
                    total_net_carbs_g=slot_gly.total_net_carbs_g,
                    citation=slot_gly.citation,
                ),
                items=[
                    MealPlanItemDTO(
                        id=m.id,
                        slot_name=m.slot_name,
                        food_id=m.food_id,
                        food_name=m.food_name,
                        dbmp_group=m.dbmp_group,
                        servings=m.servings,
                        grams=m.grams,
                        urt_label=m.urt_label,
                        kcal=m.kcal,
                        carbs_g=m.carbs_g,
                        fiber_g=m.fiber_g,
                        net_carbs_g=m.net_carbs_g,
                        protein_g=m.protein_g,
                        fat_g=m.fat_g,
                        saturated_fat_g=m.saturated_fat_g,
                        cholesterol_mg=m.cholesterol_mg,
                        sodium_mg=m.sodium_mg,
                        gi_value=m.gi_value,
                        gl_value=m.gl_value,
                        source_ref=m.source_ref,
                    )
                    for m in slot_models
                ],
                dbmp_summary=summarize_dbmp_exchanges(slot_lines),
            )
        )

    return MealPlanResponse(
        id=plan.id,
        profile_id=plan.profile_id,
        target_kcal=plan.target_kcal,
        perkeni_group_code=plan.perkeni_group_code,
        target_carbs_g=plan.target_carbs_g,
        target_protein_g=plan.target_protein_g,
        target_fat_g=plan.target_fat_g,
        target_fiber_g=plan.target_fiber_g,
        max_sodium_mg=plan.max_sodium_mg,
        actual_kcal=plan.actual_kcal,
        actual_carbs_g=plan.actual_carbs_g,
        actual_protein_g=plan.actual_protein_g,
        actual_fat_g=plan.actual_fat_g,
        actual_fiber_g=plan.actual_fiber_g,
        actual_sodium_mg=plan.actual_sodium_mg,
        actual_saturated_fat_g=plan.actual_saturated_fat_g,
        actual_cholesterol_mg=plan.actual_cholesterol_mg,
        daily_glycemic=GlycemicMetricsDTO(
            weighted_gi=daily_gly.weighted_gi,
            gi_category=daily_gly.gi_category,
            total_gl=daily_gly.total_gl,
            gl_category=daily_gly.gl_category,
            total_net_carbs_g=daily_gly.total_net_carbs_g,
            citation=daily_gly.citation,
        ),
        daily_dbmp_summary=daily_dbmp,
        perkeni_reference_slots=_get_perkeni_slots_for_tier(tier_kcal),
        solver_status=plan.solver_status,
        calculation_audit=plan.calculation_audit,
        active_guardrails=[GuardrailAlertDTO(**g) for g in plan.active_guardrails],
        warnings=plan.warnings,
        slots=slot_dtos,
        created_at=plan.created_at,
    )


def _require_profile(db: Session, user_id: str) -> PatientProfile:
    profile = profile_repo.get_active_profile(db, user_id)
    if profile is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND,
            "PROFILE_NOT_FOUND",
            "Profil klinis pasien belum dilengkapi. Silakan isi pengkajian klinis terlebih dahulu.",
        )
    return profile


def generate_and_persist_plan(
    db: Session,
    user_id: str,
    variation_seed: int = 0,
) -> MealPlanResponse:
    profile = _require_profile(db, user_id)
    bundle = compute_clinical_bundle_from_request(profile_model_to_request(profile))
    optimized = optimize_daily_meal_plan(bundle.constraints, variation_seed=variation_seed)

    plan_model = MealPlan(
        user_id=user_id,
        profile_id=profile.id,
        target_kcal=bundle.energy.target_kcal,
        perkeni_group_code=bundle.energy.perkeni_group_code,
        target_carbs_g=bundle.constraints.carb_target_g,
        target_protein_g=bundle.constraints.protein_target_g,
        target_fat_g=bundle.constraints.fat_target_g,
        target_fiber_g=bundle.constraints.fiber_min_g,
        max_sodium_mg=bundle.constraints.sodium_max_mg,
        actual_kcal=optimized.total_kcal,
        actual_carbs_g=optimized.total_carbs_g,
        actual_protein_g=optimized.total_protein_g,
        actual_fat_g=optimized.total_fat_g,
        actual_fiber_g=optimized.total_fiber_g,
        actual_sodium_mg=optimized.total_sodium_mg,
        actual_saturated_fat_g=optimized.total_saturated_fat_g,
        actual_cholesterol_mg=optimized.total_cholesterol_mg,
        predicted_daily_gi=optimized.daily_glycemic.weighted_gi,
        predicted_daily_gl=optimized.daily_glycemic.total_gl,
        solver_status=optimized.solver_status,
        calculation_audit=bundle.dto.model_dump(),
        active_guardrails=[g.model_dump() for g in bundle.dto.guardrails],
        warnings=list(optimized.warnings),
    )

    items: list[MealPlanItem] = []
    sort_idx = 0
    for slot in optimized.slots:
        for line in slot.items:
            items.append(
                MealPlanItem(
                    sort_order=sort_idx,
                    slot_name=slot.slot_name,
                    food_id=line.food_id,
                    food_name=line.name,
                    dbmp_group=line.dbmp_group,
                    servings=line.servings,
                    grams=line.grams,
                    urt_label=line.urt_label,
                    kcal=line.kcal,
                    carbs_g=line.carbs_g,
                    fiber_g=line.fiber_g,
                    net_carbs_g=line.net_carbs_g,
                    protein_g=line.protein_g,
                    fat_g=line.fat_g,
                    saturated_fat_g=line.saturated_fat_g,
                    cholesterol_mg=line.cholesterol_mg,
                    sodium_mg=line.sodium_mg,
                    gi_value=line.gi_value,
                    gl_value=line.gl_value,
                    source_ref=line.source_ref,
                )
            )
            sort_idx += 1

    saved = meal_plan_repo.save_meal_plan(db, plan_model, items)
    return serialize_meal_plan(saved)


def get_latest_plan_for_user(db: Session, user_id: str) -> MealPlanResponse:
    plan = meal_plan_repo.get_latest_meal_plan(db, user_id)
    if plan is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND,
            "MEAL_PLAN_NOT_FOUND",
            "Belum ada rencana menu harian. Buat rekomendasi menu terlebih dahulu.",
        )
    return serialize_meal_plan(plan)


def get_swap_candidates_for_item(
    db: Session,
    user_id: str,
    plan_id: str,
    item_id: str,
) -> list[SwapCandidateDTO]:
    plan = meal_plan_repo.get_meal_plan_by_id(db, plan_id, user_id)
    if plan is None:
        raise ApiError(status.HTTP_404_NOT_FOUND, "MEAL_PLAN_NOT_FOUND", "Rencana menu tidak ditemukan.")

    target_item = next((i for i in plan.items if i.id == item_id), None)
    if target_item is None:
        raise ApiError(status.HTTP_404_NOT_FOUND, "ITEM_NOT_FOUND", "Item makanan tidak ditemukan.")

    profile = _require_profile(db, user_id)
    bundle = compute_clinical_bundle_from_request(profile_model_to_request(profile))

    candidates = find_swap_candidates(
        current_line=_item_model_to_line(target_item),
        slot_name=target_item.slot_name,
        constraints=bundle.constraints,
        current_daily_sodium_mg=plan.actual_sodium_mg,
        current_daily_protein_g=plan.actual_protein_g,
        current_daily_chol_mg=plan.actual_cholesterol_mg,
    )
    return [
        SwapCandidateDTO(
            food_id=c.food_id,
            name=c.name,
            dbmp_group=c.dbmp_group,
            recommended_servings=c.recommended_servings,
            urt_label=c.urt_label,
            kcal=c.kcal,
            carbs_g=c.carbs_g,
            protein_g=c.protein_g,
            fat_g=c.fat_g,
            fiber_g=c.fiber_g,
            sodium_mg=c.sodium_mg,
            gi_value=c.gi_value,
            gl_value=c.gl_value,
            delta_kcal=c.delta_kcal,
            delta_gl=c.delta_gl,
            delta_sodium_mg=c.delta_sodium_mg,
            safe_for_profile=c.safe_for_profile,
        )
        for c in candidates
    ]


def apply_food_swap(
    db: Session,
    user_id: str,
    plan_id: str,
    payload: SwapItemRequest,
) -> MealPlanResponse:
    plan = meal_plan_repo.get_meal_plan_by_id(db, plan_id, user_id)
    if plan is None:
        raise ApiError(status.HTTP_404_NOT_FOUND, "MEAL_PLAN_NOT_FOUND", "Rencana menu tidak ditemukan.")

    target_item = next((i for i in plan.items if i.id == payload.item_id), None)
    if target_item is None:
        raise ApiError(status.HTTP_404_NOT_FOUND, "ITEM_NOT_FOUND", "Item makanan tidak ditemukan.")

    foods = {f["id"]: f for f in load_foods_dataset()}
    replacement_food = foods.get(payload.replacement_food_id)
    if replacement_food is None:
        raise ApiError(status.HTTP_404_NOT_FOUND, "FOOD_NOT_FOUND", "Makanan pengganti tidak ditemukan.")

    profile = _require_profile(db, user_id)
    bundle = compute_clinical_bundle_from_request(profile_model_to_request(profile))
    constraints = bundle.constraints

    if set(replacement_food.get("allergens", [])) & constraints.excluded_allergens:
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "ALLERGEN_CONFLICT",
            "Makanan pengganti mengandung pantangan atau alergen profil Anda.",
        )
    if constraints.required_diet_tags and not constraints.required_diet_tags.issubset(
        set(replacement_food.get("diet_tags", []))
    ):
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "DIET_TAG_CONFLICT",
            "Makanan pengganti tidak sesuai preferensi diet Anda.",
        )

    scaled = scale_food_item(replacement_food, payload.servings)
    new_sodium = plan.actual_sodium_mg - target_item.sodium_mg + scaled.sodium_mg
    new_protein = plan.actual_protein_g - target_item.protein_g + scaled.protein_g
    new_chol = plan.actual_cholesterol_mg - target_item.cholesterol_mg + scaled.cholesterol_mg

    if new_sodium > constraints.sodium_max_mg + 0.5:
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "SODIUM_LIMIT_EXCEEDED",
            f"Penukaran ini melebihi batas natrium harian ({constraints.sodium_max_mg:.0f} mg).",
        )
    if constraints.ckd_protein_restricted and new_protein > constraints.protein_max_g + 0.5:
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "CKD_PROTEIN_LIMIT_EXCEEDED",
            f"Penukaran ini melebihi batas protein ginjal ({constraints.protein_max_g:.1f} g/hari).",
        )
    if new_chol > constraints.cholesterol_max_mg + 0.5:
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "CHOLESTEROL_LIMIT_EXCEEDED",
            f"Penukaran ini melebihi batas kolesterol harian ({constraints.cholesterol_max_mg:.0f} mg).",
        )

    target_item.food_id = scaled.food_id
    target_item.food_name = scaled.name
    target_item.dbmp_group = scaled.dbmp_group
    target_item.servings = scaled.servings
    target_item.grams = scaled.grams
    target_item.urt_label = scaled.urt_label
    target_item.kcal = scaled.kcal
    target_item.carbs_g = scaled.carbs_g
    target_item.fiber_g = scaled.fiber_g
    target_item.net_carbs_g = scaled.net_carbs_g
    target_item.protein_g = scaled.protein_g
    target_item.fat_g = scaled.fat_g
    target_item.saturated_fat_g = scaled.saturated_fat_g
    target_item.cholesterol_mg = scaled.cholesterol_mg
    target_item.sodium_mg = scaled.sodium_mg
    target_item.gi_value = scaled.gi_value
    target_item.gl_value = scaled.gl_value
    target_item.source_ref = scaled.source_ref

    all_lines = [_item_model_to_line(i) for i in plan.items]
    daily_gly = compute_glycemic_metrics(all_lines, daily=True)
    plan.actual_kcal = round(sum(x.kcal for x in all_lines), 1)
    plan.actual_carbs_g = round(sum(x.carbs_g for x in all_lines), 1)
    plan.actual_protein_g = round(sum(x.protein_g for x in all_lines), 1)
    plan.actual_fat_g = round(sum(x.fat_g for x in all_lines), 1)
    plan.actual_fiber_g = round(sum(x.fiber_g for x in all_lines), 1)
    plan.actual_sodium_mg = round(sum(x.sodium_mg for x in all_lines), 1)
    plan.actual_saturated_fat_g = round(sum(x.saturated_fat_g for x in all_lines), 1)
    plan.actual_cholesterol_mg = round(sum(x.cholesterol_mg for x in all_lines), 1)
    plan.predicted_daily_gi = daily_gly.weighted_gi
    plan.predicted_daily_gl = daily_gly.total_gl

    updated = meal_plan_repo.commit_meal_plan_changes(db, plan)
    return serialize_meal_plan(updated)
