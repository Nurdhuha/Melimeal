"""Meal plan and item repository."""

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db.models import MealPlan, MealPlanItem


def get_latest_meal_plan(db: Session, user_id: str) -> MealPlan | None:
    stmt = (
        select(MealPlan)
        .options(selectinload(MealPlan.items))
        .where(MealPlan.user_id == user_id)
        .order_by(MealPlan.created_at.desc())
        .limit(1)
    )
    return db.scalar(stmt)


def get_meal_plan_by_id(db: Session, plan_id: str, user_id: str) -> MealPlan | None:
    stmt = (
        select(MealPlan)
        .options(selectinload(MealPlan.items))
        .where(MealPlan.id == plan_id, MealPlan.user_id == user_id)
    )
    return db.scalar(stmt)


def save_meal_plan(db: Session, meal_plan: MealPlan, items: list[MealPlanItem]) -> MealPlan:
    meal_plan.items = items
    db.add(meal_plan)
    db.commit()
    db.refresh(meal_plan)
    return get_meal_plan_by_id(db, meal_plan.id, meal_plan.user_id) or meal_plan


def commit_meal_plan_changes(db: Session, meal_plan: MealPlan) -> MealPlan:
    db.add(meal_plan)
    db.commit()
    db.refresh(meal_plan)
    return get_meal_plan_by_id(db, meal_plan.id, meal_plan.user_id) or meal_plan
