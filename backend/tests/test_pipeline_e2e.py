import uuid
from starlette.testclient import TestClient
from app.main import app


def test_end_to_end_multi_evidence_correlation_and_report():
    tag = uuid.uuid4().hex[:8]
    with TestClient(app) as client:
        reg = client.post(
            "/api/v1/auth/register",
            json={"email": f"lead_{tag}@example.com", "username": f"lead_{tag}", "password": "Forensics2026"},
        )
        assert reg.status_code == 201
        headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

        # 1. Create multi-evidence phishing investigation
        inv_res = client.post(
            "/api/v1/investigations",
            headers=headers,
            json={"title": "Invoice Phishing Campaign Case", "case_type": "multi_evidence"},
        )
        assert inv_res.status_code == 201
        inv_id = inv_res.json()["id"]

        # 2. Attach direct URL evidence
        shared_url = "http://xn--paypa1-verify.tk/login"
        url_ev = client.post(
            f"/api/v1/investigations/{inv_id}/evidence/url",
            headers=headers,
            json={"url": shared_url},
        )
        assert url_ev.status_code == 201

        # 3. Attach malicious PDF containing the exact same URL + /JavaScript
        malicious_pdf = (
            b"%PDF-1.7\n1 0 obj\n<< /Type /Catalog /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >>\nendobj\n"
            b"2 0 obj\n(Click http://xn--paypa1-verify.tk/login to confirm payment)\nendobj\n%%EOF"
        )
        pdf_ev = client.post(
            f"/api/v1/investigations/{inv_id}/evidence/upload",
            headers=headers,
            data={"evidence_type": "pdf"},
            files={"file": ("invoice_lure.pdf", malicious_pdf, "application/pdf")},
        )
        assert pdf_ev.status_code == 201

        # 4. Run full deterministic analysis & correlation pipeline
        run_res = client.post(f"/api/v1/investigations/{inv_id}/analyze?live_dns=false", headers=headers)
        assert run_res.status_code == 200
        summary = run_res.json()
        assert summary["risk_assessment"]["risk_level"] in {"HIGH", "CRITICAL"}
        assert summary["risk_assessment"]["numeric_score"] >= 75
        assert summary["correlations_count"] >= 1

        # 5. Fetch complete case dossier & export SHA-256 signed Markdown report
        results_res = client.get(f"/api/v1/investigations/{inv_id}/results", headers=headers)
        assert results_res.status_code == 200
        dossier = results_res.json()
        assert len(dossier["findings"]) >= 4
        assert len(dossier["correlations"]) >= 1

        report_res = client.get(f"/api/v1/investigations/{inv_id}/report?format=markdown", headers=headers)
        assert report_res.status_code == 200
        rep = report_res.json()
        assert len(rep["sha256_hex"]) == 64
        assert "Invoice Phishing Campaign Case" in rep["content"]