"""Normalized 3NF relational models for users, patient profiles, meal plans, logs, and chat."""

import uuid
from datetime import UTC, date, datetime

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


def _utc_now() -> datetime:
    return datetime.now(UTC)


def _uuid_str() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    username: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utc_now, onupdate=_utc_now, nullable=False
    )

    profiles: Mapped[list["PatientProfile"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    meal_plans: Mapped[list["MealPlan"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    progress_logs: Mapped[list["ProgressLog"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    consultation_messages: Mapped[list["ConsultationMessage"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class PatientProfile(Base):
    __tablename__ = "patient_profiles"
    __table_args__ = (
        CheckConstraint("age >= 18 AND age <= 110", name="ck_profile_adult_age"),
        CheckConstraint("weight_kg >= 25 AND weight_kg <= 350", name="ck_profile_weight"),
        CheckConstraint("height_cm >= 110 AND height_cm <= 250", name="ck_profile_height"),
        Index(
            "uq_patient_profiles_one_active_per_user",
            "user_id",
            unique=True,
            sqlite_where=text("is_active = 1"),
            postgresql_where=text("is_active IS TRUE"),
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    age: Mapped[int] = mapped_column(Integer, nullable=False)
    sex: Mapped[str] = mapped_column(String(20), nullable=False)
    phone: Mapped[str] = mapped_column(String(32), default="", nullable=False)
    address: Mapped[str] = mapped_column(Text, default="", nullable=False)
    weight_kg: Mapped[float] = mapped_column(Float, nullable=False)
    height_cm: Mapped[float] = mapped_column(Float, nullable=False)
    waist_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    diabetes_type: Mapped[str] = mapped_column(String(40), nullable=False)
    hba1c_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    fbg_mg_dl: Mapped[float | None] = mapped_column(Float, nullable=True)
    ppbg_mg_dl: Mapped[float | None] = mapped_column(Float, nullable=True)
    egfr_ml_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    activity_level: Mapped[str] = mapped_column(String(32), nullable=False)
    pregnancy_status: Mapped[str] = mapped_column(String(40), nullable=False)
    bmi_standard: Mapped[str] = mapped_column(String(32), default="who_asia_pacific", nullable=False)
    medications: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    comorbidities: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    allergies: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    dietary_preferences: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, nullable=False)

    user: Mapped["User"] = relationship(back_populates="profiles")
    meal_plans: Mapped[list["MealPlan"]] = relationship(
        back_populates="profile", cascade="all, delete-orphan"
    )


class MealPlan(Base):
    __tablename__ = "meal_plans"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    profile_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("patient_profiles.id", ondelete="CASCADE"), index=True, nullable=False
    )
    target_kcal: Mapped[float] = mapped_column(Float, nullable=False)
    perkeni_group_code: Mapped[str] = mapped_column(String(48), nullable=False)
    target_carbs_g: Mapped[float] = mapped_column(Float, nullable=False)
    target_protein_g: Mapped[float] = mapped_column(Float, nullable=False)
    target_fat_g: Mapped[float] = mapped_column(Float, nullable=False)
    target_fiber_g: Mapped[float] = mapped_column(Float, nullable=False)
    max_sodium_mg: Mapped[float] = mapped_column(Float, nullable=False)
    actual_kcal: Mapped[float] = mapped_column(Float, nullable=False)
    actual_carbs_g: Mapped[float] = mapped_column(Float, nullable=False)
    actual_protein_g: Mapped[float] = mapped_column(Float, nullable=False)
    actual_fat_g: Mapped[float] = mapped_column(Float, nullable=False)
    actual_fiber_g: Mapped[float] = mapped_column(Float, nullable=False)
    actual_sodium_mg: Mapped[float] = mapped_column(Float, nullable=False)
    actual_saturated_fat_g: Mapped[float] = mapped_column(Float, nullable=False)
    actual_cholesterol_mg: Mapped[float] = mapped_column(Float, nullable=False)
    predicted_daily_gi: Mapped[float] = mapped_column(Float, nullable=False)
    predicted_daily_gl: Mapped[float] = mapped_column(Float, nullable=False)
    solver_status: Mapped[str] = mapped_column(String(32), nullable=False)
    calculation_audit: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    active_guardrails: Mapped[list[dict]] = mapped_column(JSON, default=list, nullable=False)
    warnings: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utc_now, index=True, nullable=False
    )

    user: Mapped["User"] = relationship(back_populates="meal_plans")
    profile: Mapped["PatientProfile"] = relationship(back_populates="meal_plans")
    items: Mapped[list["MealPlanItem"]] = relationship(
        back_populates="meal_plan", cascade="all, delete-orphan", order_by="MealPlanItem.sort_order"
    )


class MealPlanItem(Base):
    __tablename__ = "meal_plan_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    meal_plan_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("meal_plans.id", ondelete="CASCADE"), index=True, nullable=False
    )
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    slot_name: Mapped[str] = mapped_column(String(32), nullable=False)
    food_id: Mapped[str] = mapped_column(String(64), nullable=False)
    food_name: Mapped[str] = mapped_column(String(160), nullable=False)
    dbmp_group: Mapped[str] = mapped_column(String(32), nullable=False)
    servings: Mapped[float] = mapped_column(Float, nullable=False)
    grams: Mapped[float] = mapped_column(Float, nullable=False)
    urt_label: Mapped[str] = mapped_column(String(120), nullable=False)
    kcal: Mapped[float] = mapped_column(Float, nullable=False)
    carbs_g: Mapped[float] = mapped_column(Float, nullable=False)
    fiber_g: Mapped[float] = mapped_column(Float, nullable=False)
    net_carbs_g: Mapped[float] = mapped_column(Float, nullable=False)
    protein_g: Mapped[float] = mapped_column(Float, nullable=False)
    fat_g: Mapped[float] = mapped_column(Float, nullable=False)
    saturated_fat_g: Mapped[float] = mapped_column(Float, nullable=False)
    cholesterol_mg: Mapped[float] = mapped_column(Float, nullable=False)
    sodium_mg: Mapped[float] = mapped_column(Float, nullable=False)
    gi_value: Mapped[float] = mapped_column(Float, nullable=False)
    gl_value: Mapped[float] = mapped_column(Float, nullable=False)
    source_ref: Mapped[str] = mapped_column(String(160), nullable=False)

    meal_plan: Mapped["MealPlan"] = relationship(back_populates="items")


class ProgressLog(Base):
    __tablename__ = "progress_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    recorded_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    weight_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    fbg_mg_dl: Mapped[float | None] = mapped_column(Float, nullable=True)
    ppbg_mg_dl: Mapped[float | None] = mapped_column(Float, nullable=True)
    hba1c_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, nullable=False)

    user: Mapped["User"] = relationship(back_populates="progress_logs")


class ConsultationMessage(Base):
    __tablename__ = "consultation_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    role: Mapped[str] = mapped_column(String(16), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    citations: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    red_flag_detected: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    mode: Mapped[str] = mapped_column(String(32), default="deterministic_kb", nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utc_now, index=True, nullable=False
    )

    user: Mapped["User"] = relationship(back_populates="consultation_messages")
