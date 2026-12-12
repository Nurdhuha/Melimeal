"""End-to-end API integration and security regression tests."""

from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

from app.core.rate_limit import rate_limiter
from app.db.base import Base
from app.db.models import PatientProfile, User
from app.db.session import build_engine, get_db
from app.main import create_app
from app.repositories import tracking_repo, user_repo
from app.schemas.auth import RegisterRequest
from app.services import auth_service


@pytest.fixture
def test_db(tmp_path):
    rate_limiter.reset()
    db_file = tmp_path / "test_melimeal.db"
    test_engine = build_engine(f"sqlite:///{db_file.as_posix()}")
    Base.metadata.create_all(bind=test_engine)
    TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    yield TestSessionLocal
    test_engine.dispose()


@pytest.fixture
def client(test_db):
    app = create_app()

    def override_get_db():
        db = test_db()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c


def test_full_patient_clinical_journey(client: TestClient):
    # 1. Health check
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    # 2. Unauthorized access rejected with RFC 7807 error payload
    unauth = client.get("/api/v1/profile")
    assert unauth.status_code == 401
    assert unauth.json()["success"] is False
    assert unauth.json()["error"]["code"] == "UNAUTHORIZED"

    # 3. Register new user -> sets HTTP-only auth cookie
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "username": "budisantoso",
            "email": "budi@example.com",
            "full_name": "Budi Santoso",
            "password": "PasswordKuat123!",
        },
    )
    assert reg.status_code == 201
    assert reg.json()["username"] == "budisantoso"
    assert reg.json()["has_profile"] is False

    # 4. Save clinical patient profile (T2DM + Hypertension + Seafood allergy + Insulin)
    profile_payload = {
        "age": 52,
        "sex": "Laki-laki",
        "phone": "08123456789",
        "address": "Bandung",
        "weight_kg": 78.0,
        "height_cm": 168.0,
        "waist_cm": 94.0,
        "diabetes_type": "Diabetes Melitus Tipe 2",
        "hba1c_pct": 8.2,
        "fbg_mg_dl": 152.0,
        "ppbg_mg_dl": 205.0,
        "egfr_ml_min": 82.0,
        "activity_level": "Sedang",
        "pregnancy_status": "Tidak Hamil / Menyusui",
        "bmi_standard": "who_asia_pacific",
        "medications": ["Metformin", "Insulin"],
        "comorbidities": ["Hipertensi"],
        "allergies": ["Seafood"],
        "dietary_preferences": ["Normal"],
        "notes": "Sering aktivitas pagi",
    }
    prof_res = client.put("/api/v1/profile", json=profile_payload)
    assert prof_res.status_code == 200
    prof_data = prof_res.json()
    assert prof_data["assessment"]["anthropometry"]["bbi_kg"] == pytest.approx(61.2)
    assert prof_data["assessment"]["nutrient_targets"]["sodium_max_mg"] == pytest.approx(1500.0)
    assert prof_data["assessment"]["nutrient_targets"]["strict_insulin_carb_split"] is True

    # 5. Generate MILP-optimized meal plan
    plan_res = client.post("/api/v1/meal-plans/generate", json={"variation_seed": 1})
    assert plan_res.status_code == 200
    plan = plan_res.json()
    assert len(plan["slots"]) == 5
    assert plan["actual_sodium_mg"] <= 1500.5
    plan_id = plan["id"]

    # 6. Inspect swap candidates & apply food swap on lunch carb
    lunch = next(s for s in plan["slots"] if s["slot_name"] == "Makan Siang")
    carb_item = next(i for i in lunch["items"] if i["dbmp_group"] == "karbohidrat")
    cand_res = client.get(f"/api/v1/meal-plans/{plan_id}/swap-candidates?item_id={carb_item['id']}")
    assert cand_res.status_code == 200
    candidates = [c for c in cand_res.json() if c["safe_for_profile"]]
    assert len(candidates) >= 1

    chosen = candidates[0]
    swap_res = client.post(
        f"/api/v1/meal-plans/{plan_id}/swap",
        json={
            "item_id": carb_item["id"],
            "replacement_food_id": chosen["food_id"],
            "servings": chosen["recommended_servings"],
        },
    )
    assert swap_res.status_code == 200
    swapped_plan = swap_res.json()
    swapped_lunch = next(s for s in swapped_plan["slots"] if s["slot_name"] == "Makan Siang")
    assert any(i["food_id"] == chosen["food_id"] for i in swapped_lunch["items"])

    # 7. Log longitudinal tracking entries
    log_res = client.post(
        "/api/v1/tracking/logs",
        json={
            "recorded_date": "2026-12-10",
            "weight_kg": 77.4,
            "fbg_mg_dl": 134.0,
            "ppbg_mg_dl": 178.0,
            "hba1c_pct": 7.9,
            "notes": "Hari ke-7 diet teratur",
        },
    )
    assert log_res.status_code == 201
    logs_list = client.get("/api/v1/tracking/logs")
    assert logs_list.status_code == 200
    assert len(logs_list.json()) == 1

    # 8. Patient-aware clinical consultation
    consult_res = client.post(
        "/api/v1/consult/messages",
        json={"question": "Bagaimana porsi nasi merah dan natrium untuk saya?"},
    )
    assert consult_res.status_code == 200
    reply = consult_res.json()
    assert "Hipertensi" in reply["content"]
    assert len(reply["citations"]) >= 1

    # 9. Logout clears session
    logout_res = client.post("/api/v1/auth/logout")
    assert logout_res.status_code == 204
    assert client.get("/api/v1/auth/me").status_code == 401


def test_rate_limiting_and_csrf_origin_protection(client: TestClient):
    # CSRF origin guard rejects untrusted origin when cookie is present
    client.post(
        "/api/v1/auth/register",
        json={
            "username": "csrftest",
            "email": "csrf@example.com",
            "full_name": "CSRF Tester",
            "password": "PasswordKuat123!",
        },
    )
    bad_origin = client.post(
        "/api/v1/consult/messages",
        headers={"Origin": "https://evil.example.com"},
        json={"question": "Halo?"},
    )
    assert bad_origin.status_code == 403
    assert bad_origin.json()["error"]["code"] == "CSRF_ORIGIN_FORBIDDEN"

    # Auth login rate limit trips after 10 attempts in 60s
    for _ in range(10):
        res = client.post(
            "/api/v1/auth/login",
            json={"username_or_email": "nonexistent", "password": "wrong"},
        )
        assert res.status_code == 401
    limited = client.post(
        "/api/v1/auth/login",
        json={"username_or_email": "nonexistent", "password": "wrong"},
    )
    assert limited.status_code == 429
    assert limited.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"


def test_newest_tracking_and_consult_records_returned(test_db):
    db = test_db()
    try:
        user = user_repo.create_user(
            db,
            username="historyuser",
            email="history@example.com",
            full_name="History User",
            password_hash="hashed",
        )
        for day in range(1, 6):
            tracking_repo.create_progress_log(
                db,
                user.id,
                {"recorded_date": date(2026, 12, day), "weight_kg": 70.0 + day, "notes": f"d{day}"},
            )
            tracking_repo.add_consult_message(db, user_id=user.id, role="user", content=f"msg-{day}")

        latest_logs = tracking_repo.list_progress_logs(db, user.id, limit=3)
        assert [x.notes for x in latest_logs] == ["d3", "d4", "d5"]

        latest_msgs = tracking_repo.list_consult_messages(db, user.id, limit=3)
        assert [m.content for m in latest_msgs] == ["msg-3", "msg-4", "msg-5"]
    finally:
        db.close()


def test_integrity_error_handled_and_single_active_profile_enforced(test_db, monkeypatch):
    db = test_db()
    try:
        user_repo.create_user(
            db,
            username="racetest",
            email="race@example.com",
            full_name="Race User",
            password_hash="hashed",
        )
        # Simulate TOCTOU race bypassing pre-check
        monkeypatch.setattr(user_repo, "get_user_by_username", lambda *_a: None)
        monkeypatch.setattr(user_repo, "get_user_by_email", lambda *_a: None)
        with pytest.raises(Exception) as exc_info:
            auth_service.register_user(
                db,
                RegisterRequest(
                    username="racetest",
                    email="race@example.com",
                    full_name="Race User",
                    password="PasswordKuat123!",
                ),
            )
        assert exc_info.value.status_code == 409

        # Partial unique index rejects two simultaneously active profiles for same user
        user = db.query(User).filter(User.username == "racetest").one()
        p1 = PatientProfile(
            user_id=user.id,
            age=40,
            sex="Laki-laki",
            weight_kg=70.0,
            height_cm=170.0,
            diabetes_type="Diabetes Melitus Tipe 2",
            activity_level="Sedang",
            pregnancy_status="Tidak Hamil / Menyusui",
            is_active=True,
        )
        p2 = PatientProfile(
            user_id=user.id,
            age=41,
            sex="Laki-laki",
            weight_kg=71.0,
            height_cm=170.0,
            diabetes_type="Diabetes Melitus Tipe 2",
            activity_level="Sedang",
            pregnancy_status="Tidak Hamil / Menyusui",
            is_active=True,
        )
        db.add_all([p1, p2])
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()
    finally:
        db.close()


def test_unhandled_exception_returns_structured_500_json():
    app = create_app()

    @app.get("/api/v1/_boom")
    def boom():
        raise RuntimeError("unexpected failure")

    with TestClient(app, raise_server_exceptions=False) as c:
        res = c.get("/api/v1/_boom")
        assert res.status_code == 500
        body = res.json()
        assert body["success"] is False
        assert body["error"]["code"] == "INTERNAL_ERROR"


def test_zero_login_guest_session_lifecycle(client: TestClient):
    # First call initializes a guest workspace automatically
    g1 = client.post("/api/v1/auth/guest")
    assert g1.status_code == 200
    guest1 = g1.json()
    assert guest1["username"].startswith("guest_")
    assert guest1["has_profile"] is False

    # Calling again reuses the existing guest session idempotently
    g2 = client.post("/api/v1/auth/guest")
    assert g2.status_code == 200
    assert g2.json()["id"] == guest1["id"]

    # Update optional display name without registration
    renamed = client.patch("/api/v1/auth/me", json={"full_name": "Ibu Sari"})
    assert renamed.status_code == 200
    assert renamed.json()["full_name"] == "Ibu Sari"

    # Password login against an anonymous guest account fails cleanly with 401
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"username_or_email": guest1["username"], "password": "any-password"},
    )
    assert bad_login.status_code == 401

    # Save profile & generate meal plan directly as guest
    prof = client.put(
        "/api/v1/profile",
        json={
            "age": 46,
            "sex": "Perempuan",
            "phone": "",
            "address": "",
            "weight_kg": 62.0,
            "height_cm": 156.0,
            "waist_cm": None,
            "diabetes_type": "Prediabetes",
            "hba1c_pct": None,
            "fbg_mg_dl": None,
            "ppbg_mg_dl": None,
            "egfr_ml_min": None,
            "activity_level": "Sedang",
            "pregnancy_status": "Tidak Hamil / Menyusui",
            "bmi_standard": "who_asia_pacific",
            "medications": ["Tanpa Obat (Modifikasi Gaya Hidup)"],
            "comorbidities": ["Tidak Ada"],
            "allergies": ["Tidak Ada"],
            "dietary_preferences": ["Normal"],
            "notes": "",
        },
    )
    assert prof.status_code == 200
    assert client.post("/api/v1/auth/guest").json()["has_profile"] is True

    # Reset guest issues a clean new anonymous workspace
    reset = client.post("/api/v1/auth/guest/reset")
    assert reset.status_code == 200
    assert reset.json()["id"] != guest1["id"]
    assert reset.json()["has_profile"] is False
