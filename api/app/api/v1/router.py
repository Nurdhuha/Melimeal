"""API v1 router aggregation."""

from fastapi import APIRouter

from app.api.v1 import auth, consult, health, meal_plans, nutrition, profile, tracking

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(profile.router)
api_router.include_router(nutrition.router)
api_router.include_router(meal_plans.router)
api_router.include_router(tracking.router)
api_router.include_router(consult.router)
