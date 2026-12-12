"""Longitudinal weight and glycemic progress tracking endpoints."""

from fastapi import APIRouter, status

from app.api.deps import CurrentUser, DbSession
from app.core.errors import ApiError
from app.repositories import tracking_repo
from app.schemas.tracking import ProgressLogCreate, ProgressLogResponse

router = APIRouter(prefix="/tracking", tags=["Tracking"])


@router.get("/logs", response_model=list[ProgressLogResponse])
def get_logs(current_user: CurrentUser, db: DbSession) -> list[ProgressLogResponse]:
    logs = tracking_repo.list_progress_logs(db, current_user.id)
    return [
        ProgressLogResponse(
            id=entry.id,
            recorded_date=entry.recorded_date,
            weight_kg=entry.weight_kg,
            fbg_mg_dl=entry.fbg_mg_dl,
            ppbg_mg_dl=entry.ppbg_mg_dl,
            hba1c_pct=entry.hba1c_pct,
            notes=entry.notes,
            created_at=entry.created_at,
        )
        for entry in logs
    ]


@router.post("/logs", response_model=ProgressLogResponse, status_code=status.HTTP_201_CREATED)
def create_log(
    payload: ProgressLogCreate,
    current_user: CurrentUser,
    db: DbSession,
) -> ProgressLogResponse:
    entry = tracking_repo.create_progress_log(db, current_user.id, payload.model_dump())
    return ProgressLogResponse(
        id=entry.id,
        recorded_date=entry.recorded_date,
        weight_kg=entry.weight_kg,
        fbg_mg_dl=entry.fbg_mg_dl,
        ppbg_mg_dl=entry.ppbg_mg_dl,
        hba1c_pct=entry.hba1c_pct,
        notes=entry.notes,
        created_at=entry.created_at,
    )


@router.delete("/logs/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_log(log_id: str, current_user: CurrentUser, db: DbSession) -> None:
    deleted = tracking_repo.delete_progress_log(db, log_id, current_user.id)
    if not deleted:
        raise ApiError(
            status.HTTP_404_NOT_FOUND,
            "LOG_NOT_FOUND",
            "Catatan pemantauan tidak ditemukan.",
        )
