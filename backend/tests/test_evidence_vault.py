import uuid
from starlette.testclient import TestClient
from app.main import app

MINIMAL_PNG = (
    b"\x89PNG\r\n\x1a\n"
    b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    b"\x00\x00\x00\x0cIDATx\x9cc\xf8\xff\xff?\x00\x05\xfe\x02\xfeA\xe2&\x05"
    b"\x00\x00\x00\x00IEND\xaeB`\x82"
)


def _register_user(client: TestClient) -> str:
    tag = uuid.uuid4().hex[:8]
    res = client.post(
        "/api/v1/auth/register",
        json={"email": f"u_{tag}@example.com", "username": f"u_{tag}", "password": "VaultPass123"},
    )
    assert res.status_code == 201
    return res.json()["access_token"]


def test_evidence_upload_sha256_integrity_and_isolation():
    with TestClient(app) as client:
        owner_token = _register_user(client)
        other_token = _register_user(client)

        # 1. Create investigation
        inv_res = client.post(
            "/api/v1/investigations",
            headers={"Authorization": f"Bearer {owner_token}"},
            json={"title": "Suspicious Login Screenshot", "case_type": "screenshot"},
        )
        assert inv_res.status_code == 201
        inv_id = inv_res.json()["id"]

        # 2. Reject executable / mismatched file disguised as PNG
        bad_upload = client.post(
            f"/api/v1/investigations/{inv_id}/evidence/upload",
            headers={"Authorization": f"Bearer {owner_token}"},
            data={"evidence_type": "screenshot"},
            files={"file": ("../../evil.png", b"MZ\x90\x00FAKE_EXE_PAYLOAD", "image/png")},
        )
        assert bad_upload.status_code == 415

        # 3. Upload valid PNG with path traversal filename -> stored safely with UUID
        good_upload = client.post(
            f"/api/v1/investigations/{inv_id}/evidence/upload",
            headers={"Authorization": f"Bearer {owner_token}"},
            data={"evidence_type": "screenshot"},
            files={"file": ("../../capture.png", MINIMAL_PNG, "image/png")},
        )
        assert good_upload.status_code == 201
        ev = good_upload.json()
        assert len(ev["sha256_hex"]) == 64
        assert ".." not in ev["stored_rel_path"]
        ev_id = ev["id"]

        # 4. Verify cryptographic SHA-256 integrity
        verify_res = client.get(
            f"/api/v1/evidence/{ev_id}/verify",
            headers={"Authorization": f"Bearer {owner_token}"},
        )
        assert verify_res.status_code == 200
        assert verify_res.json()["intact"] is True

        # 5. Another user cannot access or verify this evidence (404 isolation)
        unauth_verify = client.get(
            f"/api/v1/evidence/{ev_id}/verify",
            headers={"Authorization": f"Bearer {other_token}"},
        )
        assert unauth_verify.status_code == 404