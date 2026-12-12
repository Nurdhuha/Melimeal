"""Longitudinal tracking and consultation message repository."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import ConsultationMessage, ProgressLog


def list_progress_logs(db: Session, user_id: str, limit: int = 100) -> list[ProgressLog]:
    stmt = (
        select(ProgressLog)
        .where(ProgressLog.user_id == user_id)
        .order_by(ProgressLog.recorded_date.desc(), ProgressLog.created_at.desc())
        .limit(limit)
    )
    rows = list(db.scalars(stmt).all())
    rows.reverse()
    return rows


def create_progress_log(db: Session, user_id: str, data: dict) -> ProgressLog:
    entry = ProgressLog(user_id=user_id, **data)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def delete_progress_log(db: Session, log_id: str, user_id: str) -> bool:
    stmt = select(ProgressLog).where(ProgressLog.id == log_id, ProgressLog.user_id == user_id)
    entry = db.scalar(stmt)
    if entry is None:
        return False
    db.delete(entry)
    db.commit()
    return True


def list_consult_messages(db: Session, user_id: str, limit: int = 60) -> list[ConsultationMessage]:
    stmt = (
        select(ConsultationMessage)
        .where(ConsultationMessage.user_id == user_id)
        .order_by(ConsultationMessage.created_at.desc())
        .limit(limit)
    )
    rows = list(db.scalars(stmt).all())
    rows.reverse()
    return rows


def add_consult_message(
    db: Session,
    *,
    user_id: str,
    role: str,
    content: str,
    citations: list[str] | None = None,
    red_flag_detected: bool = False,
    mode: str = "deterministic_kb",
) -> ConsultationMessage:
    msg = ConsultationMessage(
        user_id=user_id,
        role=role,
        content=content,
        citations=citations or [],
        red_flag_detected=red_flag_detected,
        mode=mode,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return msg
