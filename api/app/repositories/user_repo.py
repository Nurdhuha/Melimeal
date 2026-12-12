"""User repository."""

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.db.models import User


def get_user_by_id(db: Session, user_id: str) -> User | None:
    return db.get(User, user_id)


def get_user_by_username_or_email(db: Session, identifier: str) -> User | None:
    clean = identifier.strip().lower()
    stmt = select(User).where(or_(User.username == clean, User.email == clean))
    return db.scalar(stmt)


def get_user_by_username(db: Session, username: str) -> User | None:
    return db.scalar(select(User).where(User.username == username.strip().lower()))


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.scalar(select(User).where(User.email == email.strip().lower()))


def create_user(
    db: Session,
    *,
    username: str,
    email: str,
    full_name: str,
    password_hash: str,
) -> User:
    user = User(
        username=username,
        email=email,
        full_name=full_name,
        password_hash=password_hash,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def update_user_full_name(db: Session, user: User, full_name: str) -> User:
    user.full_name = full_name
    db.commit()
    db.refresh(user)
    return user
