import inspect
import json
import re
import urllib.parse
from collections import defaultdict
from datetime import datetime, date
from typing import Any, Dict, List
from starlette.requests import Request
from starlette.responses import Response
from starlette.routing import Route
from app.api.v1.auth import require_current_user
from app.reports.generator import fetch_full_case_dossier


def _json_default(obj: Any) -> str:
    if isinstance(obj, (datetime, date)):
        return obj.isoformat()
    return str(obj)


async def campaign_radar_endpoint(request: Request) -> Response:
    """Correlate domains, hosts, and IOCs across ALL active investigations for the user."""
    user = require_current_user(request)
    from app.api.v1 import investigations as inv_mod

    cases: List[Dict[str, Any]] = []
    if hasattr(inv_mod, "list_investigations_for_user"):
        cases = inv_mod.list_investigations_for_user(user["id"]) or []
    else:
        for attr in dir(inv_mod):
            fn = getattr(inv_mod, attr)
            if (
                callable(fn)
                and not inspect.iscoroutinefunction(fn)
                and not attr.endswith("_endpoint")
                and "list" in attr
                and "investigation" in attr
            ):
                try:
                    res = fn(user["id"])
                    if isinstance(res, list):
                        cases = res
                        break
                except Exception:
                    continue

    domain_to_cases: Dict[str, set] = defaultdict(set)
    all_domains: set = set()
    case_map: Dict[str, Dict[str, Any]] = {}

    for c in cases:
        cid = c.get("id")
        if not cid:
            continue
        case_map[cid] = c
        dossier = fetch_full_case_dossier(investigation_id=cid, user_id=user["id"])
        if not dossier:
            continue

        for ev in dossier.get("evidence") or []:
            raw = (ev.get("raw_url") or "").strip()
            if raw:
                parsed = urllib.parse.urlparse(raw)
                if parsed.scheme.lower() == "upi":
                    vpa = (urllib.parse.parse_qs(parsed.query).get("pa") or [""])[0].strip().lower()
                    host = vpa
                else:
                    host = parsed.netloc.lower()
                if host:
                    domain_to_cases[host].add(cid)
                    all_domains.add(host)

        for f in dossier.get("findings") or []:
            text = f"{f.get('title', '')} {f.get('description', '')}"
            for url in re.findall(r"https?://[^\s'\"<>]+", text):
                host = urllib.parse.urlparse(url).netloc.lower()
                if host:
                    domain_to_cases[host].add(cid)
                    all_domains.add(host)

    campaigns: List[Dict[str, Any]] = []
    for host, inv_ids in sorted(domain_to_cases.items()):
        if len(inv_ids) >= 2:
            campaigns.append({
                "indicator": host,
                "case_count": len(inv_ids),
                "linked_cases": [
                    {
                        "id": cid,
                        "title": case_map[cid].get("title", "Untitled Case"),
                        "risk_level": case_map[cid].get("risk_level") or "MODERATE",
                    }
                    for cid in inv_ids
                    if cid in case_map
                ],
            })

    payload = json.dumps(
        {
            "total_cases": len(cases),
            "cases": cases,
            "campaigns": campaigns,
            "global_iocs": sorted(all_domains),
        },
        default=_json_default,
    )
    return Response(content=payload, media_type="application/json")


campaign_routes = [
    Route("/campaign-radar", campaign_radar_endpoint, methods=["GET"]),
]