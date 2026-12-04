import hashlib
import logging
from pathlib import Path
from app.core.database import create_mysql_connection

logger = logging.getLogger("digital_detective.migrate")
MIGRATIONS_DIR = Path(__file__).resolve().parents[1] / "migrations"


def run_migrations() -> list[str]:
    applied_now: list[str] = []
    conn = create_mysql_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS schema_migrations (
                    filename VARCHAR(255) NOT NULL PRIMARY KEY,
                    checksum CHAR(64) NOT NULL,
                    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
                """
            )
            conn.commit()

            cursor.execute("SELECT filename, checksum FROM schema_migrations")
            existing = {row["filename"]: row["checksum"] for row in cursor.fetchall()}

            for sql_file in sorted(MIGRATIONS_DIR.glob("*.sql")):
                sql_text = sql_file.read_text(encoding="utf-8")
                checksum = hashlib.sha256(sql_text.encode("utf-8")).hexdigest()

                if sql_file.name in existing:
                    if existing[sql_file.name] != checksum:
                        raise RuntimeError(f"Migration checksum mismatch for {sql_file.name}")
                    continue

                statements = [s.strip() for s in sql_text.split(";") if s.strip()]
                for stmt in statements:
                    cursor.execute(stmt)

                cursor.execute(
                    "INSERT INTO schema_migrations (filename, checksum) VALUES (%s, %s)",
                    (sql_file.name, checksum),
                )
                conn.commit()
                applied_now.append(sql_file.name)
                logger.info("Applied migration: %s", sql_file.name)
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return applied_now


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    applied = run_migrations()
    print("Applied migrations:", applied if applied else "Up to date")