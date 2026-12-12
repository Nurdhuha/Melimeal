"""Patient profile repository."""

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.db.models import PatientProfile


def get_active_profile(db: Session, user_id: str) -> PatientProfile | None:
    stmt = (
        select(PatientProfile)
        .where(PatientProfile.user_id == user_id, PatientProfile.is_active.is_(True))
        .order_by(PatientProfile.created_at.desc())
        .limit(1)
    )
    return db.scalar(stmt)


def create_active_profile(db: Session, user_id: str, data: dict) -> PatientProfile:
    db.execute(
        update(PatientProfile)
        .where(PatientProfile.user_id == user_id, PatientProfile.is_active.is_(True))
        .values(is_active=False)
    )
    profile = PatientProfile(user_id=user_id, is_active=True, **data)
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile
