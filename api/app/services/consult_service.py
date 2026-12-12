"""Patient-aware clinical consultation orchestration service."""

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.models import User
from app.domain.consultant import PatientClinicalContext, generate_consultation_reply
from app.repositories import meal_plan_repo, profile_repo, tracking_repo
from app.schemas.consult import ConsultMessageResponse
from app.services.assessment_service import (
    compute_clinical_bundle_from_request,
    profile_model_to_request,
)


def ask_consultation(db: Session, user: User, question: str) -> ConsultMessageResponse:
    settings = get_settings()
    profile = profile_repo.get_active_profile(db, user.id)
    latest_plan = meal_plan_repo.get_latest_meal_plan(db, user.id)

    ctx = PatientClinicalContext(
        full_name=user.full_name,
        diabetes_type=profile.diabetes_type if profile else "Diabetes Melitus Tipe 2",
        hba1c_pct=profile.hba1c_pct if profile else None,
        fbg_mg_dl=profile.fbg_mg_dl if profile else None,
        comorbidities=tuple(profile.comorbidities) if profile else (),
        medications=tuple(profile.medications) if profile else (),
        allergies=tuple(profile.allergies) if profile else (),
    )
    if profile:
        bundle = compute_clinical_bundle_from_request(profile_model_to_request(profile))
        ctx = PatientClinicalContext(
            full_name=user.full_name,
            diabetes_type=profile.diabetes_type,
            bmi=bundle.anthropometry.bmi,
            bmi_category=bundle.anthropometry.bmi_category,
            bbi_kg=bundle.anthropometry.bbi_kg,
            target_kcal=latest_plan.target_kcal if latest_plan else bundle.energy.target_kcal,
            perkeni_group=bundle.energy.perkeni_group_code,
            hba1c_pct=profile.hba1c_pct,
            fbg_mg_dl=profile.fbg_mg_dl,
            comorbidities=tuple(profile.comorbidities),
            medications=tuple(profile.medications),
            allergies=tuple(profile.allergies),
        )

    tracking_repo.add_consult_message(
        db,
        user_id=user.id,
        role="user",
        content=question.strip(),
    )
    reply = generate_consultation_reply(
        question.strip(),
        ctx,
        openai_api_key=settings.openai_api_key,
        llm_base_url=settings.llm_base_url,
        llm_model=settings.llm_model,
    )
    assistant_msg = tracking_repo.add_consult_message(
        db,
        user_id=user.id,
        role="assistant",
        content=reply.answer,
        citations=list(reply.citations),
        red_flag_detected=reply.red_flag_detected,
        mode=reply.mode,
    )
    return ConsultMessageResponse(
        id=assistant_msg.id,
        role=assistant_msg.role,
        content=assistant_msg.content,
        citations=assistant_msg.citations,
        red_flag_detected=assistant_msg.red_flag_detected,
        mode=assistant_msg.mode,
        created_at=assistant_msg.created_at,
    )
