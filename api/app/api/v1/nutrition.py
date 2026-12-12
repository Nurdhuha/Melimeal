"""Clinical nutrition calculation preview and reference dataset endpoints."""

from fastapi import APIRouter

from app.core.rate_limit import rate_limit
from app.domain.constants import CITATIONS
from app.domain.optimizer import load_foods_dataset
from app.schemas.patient import ClinicalAssessmentDTO, ProfileUpsertRequest
from app.services.assessment_service import compute_clinical_bundle_from_request

router = APIRouter(prefix="/nutrition", tags=["Clinical Nutrition"])


@router.post(
    "/calculate-preview",
    response_model=ClinicalAssessmentDTO,
    dependencies=[rate_limit("nutrition_preview", max_requests=60, window_seconds=60)],
)
def preview_clinical_calculation(payload: ProfileUpsertRequest) -> ClinicalAssessmentDTO:
    """Stateless preview for the clinical intake wizard and interactive methodology demo."""
    bundle = compute_clinical_bundle_from_request(payload)
    return bundle.dto


@router.get("/citations")
def get_scientific_citations() -> dict:
    foods = load_foods_dataset()
    return {
        "guidelines": CITATIONS,
        "food_dataset_count": len(foods),
    }
