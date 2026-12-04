import json
from typing import Any, Dict, List, Optional
import uuid
from app.core.database import get_db_cursor

VALID_CASE_TYPES = {"url", "qr", "image", "screenshot", "pdf", "multi_evidence"}


def create_investigation(user_id: str, title: str, case_type: str) -> Dict[str, Any]:
    inv_id = str(uuid.uuid4())
    normalized_type = case_type if case_type in VALID_CASE_TYPES else "multi_evidence"
    with get_db_cursor() as cursor:
        cursor.execute(
            """
            INSERT INTO investigations (id, user_id, title, case_type, status, current_stage)
            VALUES (%s, %s, %s, %s, 'created', 'awaiting_evidence')
            """,
            (inv_id, user_id, title.strip(), normalized_type),
        )
        cursor.execute(
            "SELECT * FROM investigations WHERE id = %s AND user_id = %s",
            (inv_id, user_id),
        )
        return cursor.fetchone()


def list_user_investigations(user_id: str, search: Optional[str] = None) -> List[Dict[str, Any]]:
    with get_db_cursor() as cursor:
        if search:
            like_term = f"%{search.strip()}%"
            cursor.execute(
                """
                SELECT i.*, r.numeric_score, r.risk_level
                FROM investigations i
                LEFT JOIN risk_assessments r ON r.investigation_id = i.id
                WHERE i.user_id = %s AND i.title LIKE %s
                ORDER BY i.created_at DESC
                """,
                (user_id, like_term),
            )
        else:
            cursor.execute(
                """
                SELECT i.*, r.numeric_score, r.risk_level
                FROM investigations i
                LEFT JOIN risk_assessments r ON r.investigation_id = i.id
                WHERE i.user_id = %s
                ORDER BY i.created_at DESC
                """,
                (user_id,),
            )
        return list(cursor.fetchall())


def get_user_investigation(investigation_id: str, user_id: str) -> Optional[Dict[str, Any]]:
    with get_db_cursor() as cursor:
        cursor.execute(
            "SELECT * FROM investigations WHERE id = %s AND user_id = %s LIMIT 1",
            (investigation_id, user_id),
        )
        return cursor.fetchone()


def update_investigation_stage(investigation_id: str, status: str, current_stage: str) -> None:
    with get_db_cursor() as cursor:
        cursor.execute(
            "UPDATE investigations SET status = %s, current_stage = %s WHERE id = %s",
            (status, current_stage, investigation_id),
        )


def attach_file_evidence(
    investigation_id: str,
    user_id: str,
    evidence_type: str,
    stored_info: Dict[str, Any],
    metadata: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    ev_id = str(uuid.uuid4())
    hash_id = str(uuid.uuid4())
    with get_db_cursor() as cursor:
        cursor.execute(
            """
            INSERT INTO evidence_items
                (id, investigation_id, user_id, evidence_type, original_filename, stored_rel_path, mime_type, byte_size, metadata_json)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                ev_id,
                investigation_id,
                user_id,
                evidence_type,
                stored_info["original_filename"],
                stored_info["stored_rel_path"],
                stored_info["mime_type"],
                stored_info["byte_size"],
                json.dumps(metadata or {}),
            ),
        )
        cursor.execute(
            """
            INSERT INTO evidence_hashes (id, evidence_id, sha256_hex)
            VALUES (%s, %s, %s)
            """,
            (hash_id, ev_id, stored_info["sha256_hex"]),
        )
        cursor.execute(
            """
            SELECT e.*, h.sha256_hex, h.verified_at
            FROM evidence_items e
            JOIN evidence_hashes h ON h.evidence_id = e.id
            WHERE e.id = %s
            """,
            (ev_id,),
        )
        return cursor.fetchone()


def attach_url_evidence(
    investigation_id: str,
    user_id: str,
    raw_url: str,
    sha256_hex: str,
) -> Dict[str, Any]:
    ev_id = str(uuid.uuid4())
    hash_id = str(uuid.uuid4())
    with get_db_cursor() as cursor:
        cursor.execute(
            """
            INSERT INTO evidence_items
                (id, investigation_id, user_id, evidence_type, original_filename, mime_type, byte_size, raw_url, metadata_json)
            VALUES (%s, %s, %s, 'url', 'url_indicator', 'text/uri-list', %s, %s, %s)
            """,
            (ev_id, investigation_id, user_id, len(raw_url.encode("utf-8")), raw_url, json.dumps({})),
        )
        cursor.execute(
            """
            INSERT INTO evidence_hashes (id, evidence_id, sha256_hex)
            VALUES (%s, %s, %s)
            """,
            (hash_id, ev_id, sha256_hex),
        )
        cursor.execute(
            """
            SELECT e.*, h.sha256_hex, h.verified_at
            FROM evidence_items e
            JOIN evidence_hashes h ON h.evidence_id = e.id
            WHERE e.id = %s
            """,
            (ev_id,),
        )
        return cursor.fetchone()


def list_investigation_evidence(investigation_id: str, user_id: str) -> List[Dict[str, Any]]:
    with get_db_cursor() as cursor:
        cursor.execute(
            """
            SELECT e.*, h.sha256_hex, h.verified_at
            FROM evidence_items e
            LEFT JOIN evidence_hashes h ON h.evidence_id = e.id
            WHERE e.investigation_id = %s AND e.user_id = %s
            ORDER BY e.uploaded_at ASC
            """,
            (investigation_id, user_id),
        )
        return list(cursor.fetchall())


def get_user_evidence(evidence_id: str, user_id: str) -> Optional[Dict[str, Any]]:
    with get_db_cursor() as cursor:
        cursor.execute(
            """
            SELECT e.*, h.sha256_hex, h.verified_at
            FROM evidence_items e
            LEFT JOIN evidence_hashes h ON h.evidence_id = e.id
            WHERE e.id = %s AND e.user_id = %s
            LIMIT 1
            """,
            (evidence_id, user_id),
        )
        return cursor.fetchone()


def list_investigation_audit_events(investigation_id: str, user_id: str) -> List[Dict[str, Any]]:
    with get_db_cursor() as cursor:
        cursor.execute(
            """
            SELECT a.*
            FROM audit_events a
            JOIN investigations i ON i.id = a.investigation_id
            WHERE a.investigation_id = %s AND i.user_id = %s
            ORDER BY a.created_at ASC
            """,
            (investigation_id, user_id),
        )
        return list(cursor.fetchall())