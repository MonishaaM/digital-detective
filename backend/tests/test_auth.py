import uuid
from starlette.testclient import TestClient
from app.core.security import hash_password, verify_password, validate_registration_input
from app.main import app


def test_password_hashing_and_verification():
    hashed = hash_password("CyberSec2026!")
    assert hashed.startswith("pbkdf2_sha256$600000$")
    assert verify_password("CyberSec2026!", hashed) is True
    assert verify_password("WrongPass123", hashed) is False


def test_registration_validation_rules():
    assert validate_registration_input("bad-email", "analyst1", "StrongPass1") is not None
    assert validate_registration_input("a@b.com", "ab", "StrongPass1") is not None
    assert validate_registration_input("a@b.com", "analyst1", "short1") is not None
    assert validate_registration_input("a@b.com", "analyst1", "NoNumbersHere") is not None
    assert validate_registration_input("a@b.com", "analyst1", "ValidPass123") is None


def test_register_login_and_me_flow():
    suffix = uuid.uuid4().hex[:8]
    email = f"detective_{suffix}@example.com"
    username = f"detective_{suffix}"
    password = "Investigate2026"

    with TestClient(app) as client:
        # 1. Register
        reg_res = client.post(
            "/api/v1/auth/register",
            json={"email": email, "username": username, "password": password},
        )
        assert reg_res.status_code == 201
        token = reg_res.json()["access_token"]

        # 2. Protected /me with valid JWT
        me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert me_res.status_code == 200
        assert me_res.json()["email"] == email

        # 3. Protected /me without JWT fails with 401
        unauth_res = client.get("/api/v1/auth/me")
        assert unauth_res.status_code == 401

        # 4. Login with wrong password fails with 401
        bad_login = client.post("/api/v1/auth/login", json={"email": email, "password": "WrongPassword99"})
        assert bad_login.status_code == 401

        # 5. Login with valid password succeeds
        ok_login = client.post("/api/v1/auth/login", json={"email": email, "password": password})
        assert ok_login.status_code == 200
        assert "access_token" in ok_login.json()