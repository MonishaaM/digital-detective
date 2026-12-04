from contextlib import contextmanager
import os
from typing import Generator
import pymysql
from pymysql.connections import Connection
from pymysql.cursors import DictCursor
from app.core.config import settings


def create_mysql_connection() -> Connection:
    connect_kwargs: dict = {
        "host": settings.DB_HOST,
        "port": settings.DB_PORT,
        "user": settings.DB_USER,
        "password": settings.DB_PASSWORD,
        "database": settings.DB_NAME,
        "charset": "utf8mb4",
        "cursorclass": DictCursor,
        "autocommit": False,
    }
    if int(settings.DB_PORT) == 4000 or str(settings.DB_HOST).endswith(".tidbcloud.com"):
        ca_path = os.getenv("DB_SSL_CA", "/etc/ssl/certs/ca-certificates.crt")
        connect_kwargs["ssl"] = {"ca": ca_path} if os.path.exists(ca_path) else {"ssl": {}}

    return pymysql.connect(**connect_kwargs)


@contextmanager
def get_db_cursor() -> Generator[DictCursor, None, None]:
    conn = create_mysql_connection()
    try:
        with conn.cursor() as cursor:
            yield cursor
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def check_database_health() -> tuple[bool, str]:
    try:
        conn = create_mysql_connection()
        try:
            with conn.cursor() as cursor:
                cursor.execute("SELECT VERSION() AS version")
                row = cursor.fetchone()
                version = row["version"] if row else "connected"
            return True, f"MySQL {version}"
        finally:
            conn.close()
    except Exception as exc:
        return False, str(exc)