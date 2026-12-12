"""Patient clinical profile endpoints."""

from fastapi import APIRouter, status

from app.api.deps import CurrentUser, DbSession
from app.core.errors import ApiError
from app.repositories import profile_repo
from app.schemas.patient import ProfileResponse, ProfileUpsertRequest
from app.services import assessment_service

router = APIRouter(prefix="/profile", tags=["Patient Profile"])


@router.get("", response_model=ProfileResponse)
def get_profile(current_user: CurrentUser, db: DbSession) -> ProfileResponse:
    profile = profile_repo.get_active_profile(db, current_user.id)
    if profile is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND,
            "PROFILE_NOT_FOUND",
            "Profil klinis belum diisi.",
        )
    return assessment_service.profile_to_response(profile)


@router.put("", response_model=ProfileResponse)
def upsert_profile(
    payload: ProfileUpsertRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> ProfileResponse:
    assessment_service.compute_clinical_bundle_from_request(payload)

    data = payload.model_dump()
    data["sex"] = payload.sex.value
    data["diabetes_type"] = payload.diabetes_type.value
    data["activity_level"] = payload.activity_level.value
    data["pregnancy_status"] = payload.pregnancy_status.value
    data["bmi_standard"] = payload.bmi_standard.value

    saved = profile_repo.create_active_profile(db, current_user.id, data)
    return assessment_service.profile_to_response(saved)
