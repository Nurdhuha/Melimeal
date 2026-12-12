"""Patient-aware clinical consultation endpoints."""

from fastapi import APIRouter

from app.api.deps import CurrentUser, DbSession
from app.core.rate_limit import rate_limit
from app.repositories import tracking_repo
from app.schemas.consult import ConsultMessageResponse, ConsultQuestionRequest
from app.services import consult_service

router = APIRouter(prefix="/consult", tags=["Clinical Consultation"])


@router.get("/messages", response_model=list[ConsultMessageResponse])
def list_messages(current_user: CurrentUser, db: DbSession) -> list[ConsultMessageResponse]:
    messages = tracking_repo.list_consult_messages(db, current_user.id)
    return [
        ConsultMessageResponse(
            id=m.id,
            role=m.role,
            content=m.content,
            citations=m.citations,
            red_flag_detected=m.red_flag_detected,
            mode=m.mode,
            created_at=m.created_at,
        )
        for m in messages
    ]


@router.post(
    "/messages",
    response_model=ConsultMessageResponse,
    dependencies=[rate_limit("consult_ask", max_requests=20, window_seconds=60)],
)
def send_question(
    payload: ConsultQuestionRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> ConsultMessageResponse:
    return consult_service.ask_consultation(db, current_user, payload.question)
