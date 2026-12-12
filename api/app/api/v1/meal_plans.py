"""Meal plan generation and DBMP food swapping endpoints."""

from fastapi import APIRouter, Query

from app.api.deps import CurrentUser, DbSession
from app.core.rate_limit import rate_limit
from app.schemas.meal_plan import (
    MealPlanGenerateRequest,
    MealPlanResponse,
    SwapCandidateDTO,
    SwapItemRequest,
)
from app.services import meal_plan_service

router = APIRouter(prefix="/meal-plans", tags=["Meal Plans"])


@router.post(
    "/generate",
    response_model=MealPlanResponse,
    dependencies=[rate_limit("meal_plan_generate", max_requests=15, window_seconds=60)],
)
def generate_meal_plan(
    current_user: CurrentUser,
    db: DbSession,
    payload: MealPlanGenerateRequest | None = None,
) -> MealPlanResponse:
    seed = payload.variation_seed if payload else 0
    return meal_plan_service.generate_and_persist_plan(db, current_user.id, variation_seed=seed)


@router.get("/latest", response_model=MealPlanResponse)
def get_latest_meal_plan(current_user: CurrentUser, db: DbSession) -> MealPlanResponse:
    return meal_plan_service.get_latest_plan_for_user(db, current_user.id)


@router.get("/{plan_id}/swap-candidates", response_model=list[SwapCandidateDTO])
def list_swap_candidates(
    plan_id: str,
    current_user: CurrentUser,
    db: DbSession,
    item_id: str = Query(...),
) -> list[SwapCandidateDTO]:
    return meal_plan_service.get_swap_candidates_for_item(db, current_user.id, plan_id, item_id)


@router.post("/{plan_id}/swap", response_model=MealPlanResponse)
def swap_meal_item(
    plan_id: str,
    payload: SwapItemRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> MealPlanResponse:
    return meal_plan_service.apply_food_swap(db, current_user.id, plan_id, payload)
