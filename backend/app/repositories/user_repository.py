import json
from typing import Any, Dict, Optional
import uuid
from app.core.database import get_db_cursor


def get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
    with get_db_cursor() as cursor:
        cursor.execute(
            "SELECT id, email, username, password_hash, is_active, created_at FROM users WHERE email = %s LIMIT 1",
            (email.lower().strip(),),
        )
        return cursor.fetchone()


def get_user_by_username(username: str) -> Optional[Dict[str, Any]]:
    with get_db_cursor() as cursor:
        cursor.execute(
            "SELECT id, email, username, password_hash, is_active, created_at FROM users WHERE username = %s LIMIT 1",
            (username.strip(),),
        )
        return cursor.fetchone()


def get_user_by_id(user_id: str) -> Optional[Dict[str, Any]]:
    with get_db_cursor() as cursor:
        cursor.execute(
            "SELECT id, email, username, is_active, created_at FROM users WHERE id = %s LIMIT 1",
            (user_id,),
        )
        return cursor.fetchone()


def create_user(email: str, username: str, password_hash: str) -> Dict[str, Any]:
    user_id = str(uuid.uuid4())
    normalized_email = email.lower().strip()
    clean_username = username.strip()
    with get_db_cursor() as cursor:
        cursor.execute(
            """
            INSERT INTO users (id, email, username, password_hash, is_active)
            VALUES (%s, %s, %s, %s, TRUE)
            """,
            (user_id, normalized_email, clean_username, password_hash),
        )
        cursor.execute(
            "SELECT id, email, username, is_active, created_at FROM users WHERE id = %s",
            (user_id,),
        )
        return cursor.fetchone()


def log_audit_event(
    action: str,
    resource_type: str,
    user_id: Optional[str] = None,
    investigation_id: Optional[str] = None,
    resource_id: Optional[str] = None,
    ip_address: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
) -> None:
    with get_db_cursor() as cursor:
        cursor.execute(
            """
            INSERT INTO audit_events (user_id, investigation_id, action, resource_type, resource_id, ip_address, details_json)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (
                user_id,
                investigation_id,
                action,
                resource_type,
                resource_id,
                ip_address,
                json.dumps(details) if details else None,
            ),
        )