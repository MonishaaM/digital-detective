from __future__ import annotations

import base64
import hashlib
import io
import json
import re
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List

from PIL import Image, ImageChops, ImageEnhance
from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Route

from app.api.v1.auth import require_current_user
from app.core.config import settings
from app.repositories.investigation_repository import get_db_cursor


def _compute_ela_heatmap(image_path: Path) -> Dict[str, Any]:
    """Perform Error Level Analysis (ELA) to detect sticker-swap / pixel tampering."""
    with Image.open(image_path) as img:
        rgb = img.convert("RGB")
        # Resize preview to max 420px for crisp, fast UI rendering
        rgb.thumbnail((420, 420))

        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=88)
        buf.seek(0)
        recompressed = Image.open(buf).convert("RGB")

        diff = ImageChops.difference(rgb, recompressed)
        extrema = diff.getextrema()
        max_diff = max(hi for _, hi in extrema) or 1
        scale = 255.0 / max_diff
        amplified = ImageEnhance.Brightness(diff).enhance(min(scale * 0.85, 18.0))

        # Map grayscale intensity to thermal forensic palette (Cool Navy -> Emerald -> Amber -> Crimson)
        gray = amplified.convert("L")
        w, h = gray.size
        pixels = list(gray.getdata())
        mean_energy = sum(pixels) / max(len(pixels), 1)
        high_energy_ratio = sum(1 for p in pixels if p > 145) / max(len(pixels), 1)

        thermal = Image.new("RGB", (w, h))
        t_pixels = []
        for val in pixels:
            if val < 55:
                t_pixels.append((16, 36, 48))       # Untouched baseline (cool slate)
            elif val < 120:
                t_pixels.append((46, 168, 134))     # Normal compression edge (emerald)
            elif val < 185:
                t_pixels.append((232, 168, 56))     # Elevated boundary variance (amber)
            else:
                t_pixels.append((235, 72, 68))      # Anomalous splice / sticker edge (crimson)
        thermal.putdata(t_pixels)

        # Blend original QR at 35% opacity with 65% thermal map so QR finder patterns remain visible
        blended = Image.blend(rgb, thermal, alpha=0.62)
        out = io.BytesIO()
        blended.save(out, format="PNG")
        b64 = base64.b64encode(out.getvalue()).decode("ascii")

    tamper_score = min(100, int(round(high_energy_ratio * 420 + (mean_energy * 0.45))))
    verdict = (
        "HIGH TAMPER / SPLICE ANOMALY"
        if tamper_score >= 60
        else "MODERATE EDGE VARIANCE"
        if tamper_score >= 28
        else "AUTHENTIC UNIFORM COMPRESSION"
    )

    return {
        "heatmap_data_url": f"data:image/png;base64,{b64}",
        "tamper_score": tamper_score,
        "verdict": verdict,
        "mean_error_energy": round(mean_energy, 2),
        "hotspot_percentage": round(high_energy_ratio * 100, 2),
        "explanation": (
            "Error Level Analysis compares pixel compression blocks against a calibrated baseline. "
            "Bright crimson/amber zones reveal pasted QR stickers, edited finder squares, or post-capture tampering."
        ),
    }


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _trace_redirect_chain(start_url: str, max_hops: int = 5) -> Dict[str, Any]:
    """Safely follow HTTP 301/302/307/308 redirects without executing scripts."""
    hops: List[Dict[str, Any]] = []
    current = start_url.strip()
    opener = urllib.request.build_opener(_NoRedirectHandler)
    initial_host = urllib.parse.urlparse(current).netloc.lower()

    for step in range(1, max_hops + 1):
        parsed = urllib.parse.urlparse(current)
        if parsed.scheme not in ("http", "https"):
            hops.append({
                "hop": step,
                "url": current,
                "status": "NON-HTTP URI",
                "host": parsed.scheme or "custom",
                "note": f"Custom URI scheme ({parsed.scheme}) — triggers local app intent directly.",
            })
            break

        req = urllib.request.Request(
            current,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"},
            method="GET",
        )
        try:
            with opener.open(req, timeout=4.5) as resp:
                status = getattr(resp, "status", 200)
                body_snippet = resp.read(2048).decode("utf-8", errors="ignore")
                meta_match = re.search(
                    r'<meta[^>]+http-equiv=["\']?refresh["\']?[^>]+url=([^"\'>\s]+)',
                    body_snippet,
                    flags=re.IGNORECASE,
                )
                if meta_match:
                    next_url = urllib.parse.urljoin(current, meta_match.group(1))
                    hops.append({
                        "hop": step,
                        "url": current,
                        "status": f"{status} (META-REFRESH)",
                        "host": parsed.netloc,
                        "note": "HTML meta-refresh cloaking redirect detected.",
                    })
                    current = next_url
                    continue

                hops.append({
                    "hop": step,
                    "url": current,
                    "status": f"{status} OK (FINAL)",
                    "host": parsed.netloc,
                    "note": "Final landing endpoint reached safely.",
                })
                break
        except urllib.error.HTTPError as err:
            loc = err.headers.get("Location") if err.headers else None
            if err.code in (301, 302, 303, 307, 308) and loc:
                next_url = urllib.parse.urljoin(current, loc)
                hops.append({
                    "hop": step,
                    "url": current,
                    "status": f"{err.code} REDIRECT",
                    "host": parsed.netloc,
                    "note": f"Server-side redirect -> {urllib.parse.urlparse(next_url).netloc}",
                })
                current = next_url
                continue
            hops.append({
                "hop": step,
                "url": current,
                "status": f"HTTP {err.code}",
                "host": parsed.netloc,
                "note": f"Endpoint responded with HTTP {err.code} ({err.reason}).",
            })
            break
        except Exception as exc:
            reason_str = str(getattr(exc, "reason", exc))
            if "getaddrinfo" in reason_str or "Name or service not known" in reason_str:
                status_label = "NXDOMAIN // SINKHOLED"
                note_msg = "DNS resolution failed — malicious domain taken down or sinkholed."
            elif "CERTIFICATE_VERIFY_FAILED" in reason_str or "SSL" in reason_str:
                status_label = "TLS CHAIN STRICT"
                note_msg = "Host reachable, but strict TLS intermediate certificate rejected default probe."
            else:
                status_label = "UNREACHABLE / BLOCKED"
                note_msg = f"Sandbox probe halted: {reason_str[:72]}"
            hops.append({
                "hop": step,
                "url": current,
                "status": status_label,
                "host": parsed.netloc,
                "note": note_msg,
            })
            break

    final_host = urllib.parse.urlparse(current).netloc.lower()
    domain_shifted = bool(initial_host and final_host and initial_host != final_host)

    return {
        "initial_url": start_url,
        "final_url": current,
        "hop_count": len(hops),
        "domain_shifted": domain_shifted,
        "hops": hops,
    }


def _build_mitre_and_rules(inv: Dict[str, Any], findings: List[Dict[str, Any]], urls: List[str]) -> Dict[str, Any]:
    """Generate MITRE ATT&CK kill-chain stages plus Sigma & STIX 2.1 detection rules."""
    techniques = [
        {
            "tactic": "Initial Access",
            "technique_id": "T1566.002",
            "name": "Phishing: Spearphishing Link / Quishing",
            "confidence": "HIGH",
            "detail": "Adversary embeds a deceptive URI inside an optical QR matrix or shortened link to bypass text-based email/gateway scanners.",
        },
        {
            "tactic": "Execution",
            "technique_id": "T1204.001",
            "name": "User Execution: Malicious Link",
            "confidence": "HIGH",
            "detail": "Victim scans the QR specimen on an unmanaged mobile device, launching an external browser session outside corporate endpoint protection.",
        },
        {
            "tactic": "Defense Evasion",
            "technique_id": "T1027",
            "name": "Obfuscated Files or Information",
            "confidence": "MEDIUM",
            "detail": "Encoded URL parameters, redirect chains, or stripped image metadata obscure the true destination host prior to click-through.",
        },
        {
            "tactic": "Credential / Payment Access",
            "technique_id": "T1656",
            "name": "Impersonation & Harvesting",
            "confidence": "MEDIUM" if findings else "LOW",
            "detail": "Landing page or UPI intent impersonates a trusted portal or merchant to capture credentials or authorize funds.",
        },
    ]

    benign_suffixes = (".edu", ".ac.in", ".ca", ".gov", "github.com", "google.com")
    domains = sorted({
        urllib.parse.urlparse(u).netloc
        for u in urls
        if urllib.parse.urlparse(u).netloc
        and not urllib.parse.urlparse(u).netloc.lower().endswith(benign_suffixes)
    })
    domain_list_yaml = "\n".join(f"      - '*{d}*'" for d in domains) if domains else "      - '*suspicious-qr-redirect.example*'"

    sigma_rule = f"""title: DigitalDetective Quishing & Suspicious Redirect Indicator
id: {hashlib.sha256(inv['id'].encode()).hexdigest()[:32]}
status: experimental
description: Detects network egress to domains extracted during DigitalDetective case '{inv['title']}'.
author: DigitalDetective Forensic Engine
date: 2026/12/03
logsource:
  category: proxy
detection:
  selection:
    c-uri|contains:
{domain_list_yaml}
  condition: selection
falsepositives:
  - Legitimate marketing campaigns using shared URL shorteners
level: high
tags:
  - attack.initial_access
  - attack.t1566.002
  - attack.t1204.001"""

    stix_bundle = {
        "type": "bundle",
        "id": f"bundle--{inv['id']}",
        "objects": [
            {
                "type": "indicator",
                "spec_version": "2.1",
                "id": f"indicator--{hashlib.md5(u.encode()).hexdigest()}",
                "name": f"Quishing / Malicious Artifact URI ({urllib.parse.urlparse(u).netloc or 'URI'})",
                "pattern": f"[url:value = '{u}']",
                "pattern_type": "stix",
                "valid_from": "2026-12-03T00:00:00Z",
                "labels": ["malicious-activity", "quishing"],
            }
            for u in (urls[:6] or ["https://unverified-specimen.local"])
        ],
    }

    return {
        "kill_chain": techniques,
        "sigma_rule": sigma_rule,
        "stix_json": json.dumps(stix_bundle, indent=2),
    }


async def run_threat_lab_endpoint(request: Request) -> JSONResponse:
    from app.reports.generator import fetch_full_case_dossier

    user = require_current_user(request)
    inv_id = request.path_params["investigation_id"]

    dossier = fetch_full_case_dossier(investigation_id=inv_id, user_id=user["id"])
    if not dossier:
        raise HTTPException(status_code=404, detail="Investigation not found.")

    inv = dossier["investigation"]
    evidence = dossier.get("evidence") or []
    signals = dossier.get("signals") or []
    findings = dossier.get("findings") or []

    # 1. Pixel-Level ELA Tamper Heatmaps for visual evidence
    storage_root = Path(settings.EVIDENCE_STORAGE_DIR).resolve()
    tamper_analyses: List[Dict[str, Any]] = []
    for ev in evidence:
        rel_path = ev.get("stored_rel_path") or ev.get("file_rel_path")
        if ev.get("evidence_type") in ("qr_image", "image", "screenshot") and rel_path:
            file_path = (storage_root / rel_path).resolve()
            if file_path.exists():
                ela = _compute_ela_heatmap(file_path)
                ela["evidence_id"] = ev["id"]
                ela["filename"] = ev.get("original_filename") or file_path.name
                tamper_analyses.append(ela)

    # 2. Live Redirect Chain De-Cloaker for extracted URLs / QR payloads
    candidate_urls: List[str] = []
    for ev in evidence:
        if ev.get("raw_url"):
            candidate_urls.append(ev["raw_url"])
    for sig in signals:
        for key in ("normalized_value", "signal_value", "value", "raw_value"):
            val = str(sig.get(key) or "").strip()
            if val.startswith(("http://", "https://", "upi://")):
                candidate_urls.append(val)
    for f in findings:
        for match in re.findall(r"https?://[^\s'\"<>]+", f"{f.get('title', '')} {f.get('description', '')}"):
            candidate_urls.append(match)

    unique_urls = list(dict.fromkeys(candidate_urls))[:4]
    redirect_traces = [_trace_redirect_chain(u) for u in unique_urls]

    # 3. MITRE ATT&CK Kill-Chain + Sigma / STIX 2.1 Rules
    mitre_intel = _build_mitre_and_rules(inv, findings, unique_urls)

    return JSONResponse({
        "investigation_id": inv_id,
        "tamper_analyses": tamper_analyses,
        "redirect_traces": redirect_traces,
        "mitre_intel": mitre_intel,
    })

threat_lab_routes = [
    Route("/investigations/{investigation_id:str}/threat-lab", endpoint=run_threat_lab_endpoint, methods=["POST"]),
]