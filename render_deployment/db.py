"""Database configuration, pooling, and safe schema initialization for HealthCamp Connect."""

import logging
import os
from contextlib import contextmanager
from urllib.parse import unquote, urlparse

from dotenv import load_dotenv
import mysql.connector
from mysql.connector import Error as MySQLError
from mysql.connector import pooling
from werkzeug.security import generate_password_hash

# Load local .env file during development without overriding host environment variables
load_dotenv()

logger = logging.getLogger(__name__)


class DatabaseConfigError(RuntimeError):
    """Raised when required production database environment variables are missing."""


class DatabaseConnectionError(RuntimeError):
    """Raised when the application cannot establish a connection to MySQL."""


def is_production() -> bool:
    """Detect whether the app is running in production (Render or FLASK_ENV/APP_ENV=production)."""
    env = (os.environ.get("FLASK_ENV") or os.environ.get("APP_ENV") or "").strip().lower()
    if env == "production":
        return True
    if os.environ.get("RENDER", "").strip().lower() in ("true", "1", "yes"):
        return True
    if os.environ.get("RENDER_SERVICE_ID"):
        return True
    return False


def _parse_bool(val: str | None, default: bool = False) -> bool:
    if val is None or val == "":
        return default
    return val.strip().lower() in ("true", "1", "yes", "on")


def _parse_mysql_url(raw_url: str) -> dict:
    """Parse mysql:// or mysql+pymysql:// connection URLs into connector kwargs."""
    normalized = raw_url.strip()
    if normalized.startswith("mysql+mysqlconnector://"):
        normalized = "mysql://" + normalized[len("mysql+mysqlconnector://") :]
    elif normalized.startswith("mysql+pymysql://"):
        normalized = "mysql://" + normalized[len("mysql+pymysql://") :]

    parsed = urlparse(normalized)
    if parsed.scheme not in ("mysql", "mysql2"):
        raise DatabaseConfigError("Unsupported database URL scheme. Expected mysql://.")

    database = (parsed.path or "").lstrip("/")
    return {
        "host": parsed.hostname,
        "port": parsed.port or 3306,
        "user": unquote(parsed.username) if parsed.username else None,
        "password": unquote(parsed.password) if parsed.password else None,
        "database": unquote(database) if database else None,
    }


def _build_ssl_kwargs() -> dict:
    """Configure optional TLS/SSL options required by many managed MySQL providers."""
    ssl_ca = (os.environ.get("DB_SSL_CA") or "").strip()
    ssl_mode = (os.environ.get("DB_SSL_MODE") or "").strip().upper()

    if ssl_mode in ("DISABLED", "OFF", "FALSE"):
        return {"ssl_disabled": True}

    kwargs: dict = {}
    if ssl_ca:
        kwargs["ssl_ca"] = ssl_ca
        kwargs["ssl_verify_cert"] = ssl_mode in ("VERIFY_CA", "VERIFY_IDENTITY")
        kwargs["ssl_verify_identity"] = ssl_mode == "VERIFY_IDENTITY"
    elif ssl_mode in ("REQUIRED", "VERIFY_CA", "VERIFY_IDENTITY"):
        kwargs["ssl_disabled"] = False
        kwargs["ssl_verify_cert"] = ssl_mode in ("VERIFY_CA", "VERIFY_IDENTITY")
        kwargs["ssl_verify_identity"] = ssl_mode == "VERIFY_IDENTITY"

    return kwargs


def get_db_config(include_database: bool = True) -> dict:
    """Build separate local development and production MySQL configurations from env vars."""
    prod = is_production()
    connect_timeout = int(os.environ.get("DB_CONNECT_TIMEOUT", "10"))

    url_value = (
        os.environ.get("MYSQL_URL")
        or os.environ.get("JAWSDB_URL")
        or os.environ.get("CLEARDB_DATABASE_URL")
        or os.environ.get("DATABASE_URL")
        or ""
    ).strip()

    from_url = _parse_mysql_url(url_value) if url_value.startswith("mysql") else {}

    host = (
        os.environ.get("DB_HOST")
        or os.environ.get("MYSQLHOST")
        or from_url.get("host")
        or ("" if prod else "localhost")
    ).strip()

    raw_port = (
        os.environ.get("DB_PORT")
        or os.environ.get("MYSQLPORT")
        or str(from_url.get("port") or 3306)
    )
    try:
        port = int(raw_port)
    except ValueError as exc:
        raise DatabaseConfigError("DB_PORT must be a valid integer.") from exc

    user = (
        os.environ.get("DB_USER")
        or os.environ.get("MYSQLUSER")
        or from_url.get("user")
        or ("" if prod else "root")
    ).strip()

    password = (
        os.environ.get("DB_PASSWORD")
        if os.environ.get("DB_PASSWORD") is not None
        else os.environ.get("MYSQLPASSWORD")
        if os.environ.get("MYSQLPASSWORD") is not None
        else from_url.get("password")
    )
    if password is None:
        password = ""

    database = (
        os.environ.get("DB_NAME")
        or os.environ.get("MYSQLDATABASE")
        or from_url.get("database")
        or ("" if prod else "healthcamp_db")
    ).strip()

    if prod:
        missing = []
        if not host:
            missing.append("DB_HOST")
        if not user:
            missing.append("DB_USER")
        if not password:
            missing.append("DB_PASSWORD")
        if include_database and not database:
            missing.append("DB_NAME")
        if host.lower() in ("localhost", "127.0.0.1", "::1"):
            raise DatabaseConfigError(
                "Production DB_HOST cannot be localhost. Set DB_HOST (or MYSQL_URL) to your external MySQL server hostname."
            )
        if missing:
            raise DatabaseConfigError(
                f"Missing required production database environment variables: {', '.join(missing)}"
            )

    cfg: dict = {
        "host": host,
        "port": port,
        "user": user,
        "password": password,
        "connection_timeout": connect_timeout,
        "charset": "utf8mb4",
        "collation": "utf8mb4_unicode_ci",
        "autocommit": False,
    }
    if include_database and database:
        cfg["database"] = database

    cfg.update(_build_ssl_kwargs())
    return cfg


_pool: pooling.MySQLConnectionPool | None = None
_db_initialized = False


def _get_pool() -> pooling.MySQLConnectionPool | None:
    global _pool
    if _pool is not None:
        return _pool

    pool_size = int(os.environ.get("DB_POOL_SIZE", "5"))
    cfg = get_db_config(include_database=True)
    try:
        _pool = pooling.MySQLConnectionPool(
            pool_name="healthcamp_pool",
            pool_size=max(1, min(pool_size, 20)),
            pool_reset_session=True,
            **cfg,
        )
        return _pool
    except MySQLError as exc:
        logger.warning("Could not initialize MySQL connection pool: %s", exc)
        return None


def get_db_connection():
    """Return a live MySQL connection using the pool when available."""
    cfg = get_db_config(include_database=True)
    try:
        pool = _get_pool()
        if pool is not None:
            conn = pool.get_connection()
            if not conn.is_connected():
                conn.reconnect(attempts=1, delay=0)
            return conn
        return mysql.connector.connect(**cfg)
    except MySQLError as exc:
        logger.error("MySQL connection failed (%s:%s/%s): %s", cfg["host"], cfg["port"], cfg.get("database"), exc)
        raise DatabaseConnectionError("Database connection is currently unavailable.") from exc


@contextmanager
def get_db_cursor(dictionary: bool = True):
    """Context manager guaranteeing cursor/connection cleanup and rollback on error."""
    conn = get_db_connection()
    cur = conn.cursor(dictionary=dictionary)
    try:
        yield conn, cur
    except Exception:
        try:
            conn.rollback()
        except Exception:
            pass
        raise
    finally:
        try:
            cur.close()
        except Exception:
            pass
        try:
            conn.close()
        except Exception:
            pass


def check_db_health() -> tuple[bool, str]:
    """Run a lightweight connectivity check without exposing secrets or raw internals."""
    try:
        with get_db_cursor(dictionary=False) as (_, cur):
            cur.execute("SELECT 1")
            cur.fetchone()
        return True, "ok"
    except DatabaseConfigError as exc:
        logger.error("Database configuration error: %s", exc)
        return False, "Database configuration is incomplete."
    except Exception as exc:
        logger.error("Database health check failed: %s", exc)
        return False, "Database is unreachable."


def _column_exists(cur, db_name: str, table: str, column: str) -> bool:
    cur.execute(
        """
        SELECT COUNT(*)
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = %s AND TABLE_NAME = %s AND COLUMN_NAME = %s
        """,
        (db_name, table, column),
    )
    return cur.fetchone()[0] > 0


def _index_exists(cur, db_name: str, table: str, index_name: str) -> bool:
    cur.execute(
        """
        SELECT COUNT(*)
        FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = %s AND TABLE_NAME = %s AND INDEX_NAME = %s
        """,
        (db_name, table, index_name),
    )
    return cur.fetchone()[0] > 0


def is_db_initialized() -> bool:
    return _db_initialized


def init_db() -> bool:
    """Safely ensure tables, columns, and unique indexes exist without destroying existing data.

    Returns True on success, False if the database is temporarily unavailable.
    """
    global _db_initialized
    prod = is_production()
    allow_create_db = _parse_bool(os.environ.get("ALLOW_CREATE_DB"), default=not prod)

    try:
        cfg = get_db_config(include_database=True)
    except DatabaseConfigError as exc:
        logger.error("Skipping init_db due to configuration error: %s", exc)
        return False

    db_name = cfg["database"]
    conn = None
    cur = None

    try:
        try:
            conn = mysql.connector.connect(**cfg)
            cur = conn.cursor()
        except MySQLError as err:
            if err.errno == 1049 and allow_create_db:
                base_cfg = get_db_config(include_database=False)
                conn = mysql.connector.connect(**base_cfg)
                cur = conn.cursor()
                safe_name = db_name.replace("`", "")
                cur.execute(
                    f"CREATE DATABASE IF NOT EXISTS `{safe_name}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
                )
                cur.execute(f"USE `{safe_name}`")
            else:
                raise

        # Base schema (preserves all existing tables, columns, relationships, and enums)
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INT NOT NULL AUTO_INCREMENT,
                name VARCHAR(100) NOT NULL,
                email VARCHAR(100) NOT NULL UNIQUE,
                password VARCHAR(255) NOT NULL,
                role ENUM('patient','doctor','organizer','admin') DEFAULT 'patient',
                status ENUM('pending','approved','rejected') DEFAULT 'approved',
                is_blocked TINYINT(1) NOT NULL DEFAULT 0,
                created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS camps (
                id INT NOT NULL AUTO_INCREMENT,
                camp_name VARCHAR(150) NOT NULL,
                camp_type VARCHAR(50) NOT NULL DEFAULT 'General',
                description TEXT,
                location VARCHAR(255) NOT NULL,
                camp_date DATE NOT NULL,
                start_time TIME DEFAULT NULL,
                end_time TIME DEFAULT NULL,
                capacity INT DEFAULT 100,
                status ENUM('pending','approved','completed','cancelled') DEFAULT 'approved',
                organizer_id INT DEFAULT NULL,
                created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                CONSTRAINT fk_camps_organizer FOREIGN KEY (organizer_id) REFERENCES users (id) ON DELETE SET NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS registrations (
                id INT NOT NULL AUTO_INCREMENT,
                user_id INT NOT NULL,
                camp_id INT NOT NULL,
                token_code VARCHAR(30) UNIQUE,
                registration_date TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                status ENUM('pending','approved','registered','completed','rejected','cancelled') DEFAULT 'registered',
                PRIMARY KEY (id),
                UNIQUE KEY uq_user_camp (user_id, camp_id),
                CONSTRAINT fk_reg_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
                CONSTRAINT fk_reg_camp FOREIGN KEY (camp_id) REFERENCES camps (id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS medical_records (
                id INT NOT NULL AUTO_INCREMENT,
                patient_id INT NOT NULL,
                camp_id INT NOT NULL,
                doctor_id INT DEFAULT NULL,
                registration_id INT DEFAULT NULL,
                symptoms TEXT,
                diagnosis TEXT,
                prescription TEXT,
                notes TEXT,
                record_date TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                CONSTRAINT fk_med_patient FOREIGN KEY (patient_id) REFERENCES users (id) ON DELETE CASCADE,
                CONSTRAINT fk_med_camp FOREIGN KEY (camp_id) REFERENCES camps (id) ON DELETE CASCADE,
                CONSTRAINT fk_med_doctor FOREIGN KEY (doctor_id) REFERENCES users (id) ON DELETE SET NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS feedback (
                id INT NOT NULL AUTO_INCREMENT,
                user_id INT NOT NULL,
                camp_id INT NOT NULL,
                rating INT DEFAULT NULL,
                comments TEXT,
                feedback_date TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                UNIQUE KEY uq_feedback_user_camp (user_id, camp_id),
                CONSTRAINT fk_fb_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
                CONSTRAINT fk_fb_camp FOREIGN KEY (camp_id) REFERENCES camps (id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS doctor_assignments (
                id INT NOT NULL AUTO_INCREMENT,
                doctor_id INT NOT NULL,
                camp_id INT NOT NULL,
                assigned_date TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                UNIQUE KEY uq_doctor_camp (doctor_id, camp_id),
                CONSTRAINT fk_da_doctor FOREIGN KEY (doctor_id) REFERENCES users (id) ON DELETE CASCADE,
                CONSTRAINT fk_da_camp FOREIGN KEY (camp_id) REFERENCES camps (id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )

        # Idempotent additive migrations for older databases (never drops or overwrites data)
        if not _column_exists(cur, db_name, "users", "status"):
            cur.execute(
                "ALTER TABLE users ADD COLUMN status ENUM('pending','approved','rejected') DEFAULT 'approved' AFTER role"
            )
        if not _column_exists(cur, db_name, "users", "is_blocked"):
            cur.execute(
                "ALTER TABLE users ADD COLUMN is_blocked TINYINT(1) NOT NULL DEFAULT 0 AFTER status"
            )
        if not _column_exists(cur, db_name, "camps", "camp_type"):
            cur.execute(
                "ALTER TABLE camps ADD COLUMN camp_type VARCHAR(50) NOT NULL DEFAULT 'General' AFTER camp_name"
            )
        if not _column_exists(cur, db_name, "registrations", "token_code"):
            cur.execute(
                "ALTER TABLE registrations ADD COLUMN token_code VARCHAR(30) UNIQUE AFTER camp_id"
            )
        if not _index_exists(cur, db_name, "registrations", "uq_user_camp"):
            cur.execute("ALTER TABLE registrations ADD UNIQUE KEY uq_user_camp (user_id, camp_id)")
        if not _column_exists(cur, db_name, "medical_records", "symptoms"):
            cur.execute("ALTER TABLE medical_records ADD COLUMN symptoms TEXT AFTER camp_id")
        if not _column_exists(cur, db_name, "medical_records", "registration_id"):
            cur.execute("ALTER TABLE medical_records ADD COLUMN registration_id INT DEFAULT NULL AFTER doctor_id")
        if not _index_exists(cur, db_name, "feedback", "uq_feedback_user_camp"):
            cur.execute("ALTER TABLE feedback ADD UNIQUE KEY uq_feedback_user_camp (user_id, camp_id)")
        if not _index_exists(cur, db_name, "doctor_assignments", "uq_doctor_camp"):
            cur.execute("ALTER TABLE doctor_assignments ADD UNIQUE KEY uq_doctor_camp (doctor_id, camp_id)")

        conn.commit()

        # Only seed demo records when explicitly enabled (defaults to True locally, False in production)
        should_seed = _parse_bool(os.environ.get("SEED_DEMO_DATA"), default=not prod)
        if should_seed:
            seed_data(conn)

        _db_initialized = True
        logger.info("Database schema verified successfully.")
        return True
    except MySQLError as exc:
        logger.error("Database initialization failed: %s", exc)
        return False
    finally:
        if cur is not None:
            try:
                cur.close()
            except Exception:
                pass
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass


def seed_data(conn) -> None:
    """Insert initial demo records only into empty tables. Never overwrites existing rows."""
    cur = conn.cursor(dictionary=True)
    try:
        cur.execute("SELECT COUNT(*) AS cnt FROM users")
        if cur.fetchone()["cnt"] == 0:
            admin_pw = os.environ.get("DEMO_ADMIN_PASSWORD", "admin123")
            doctor_pw = os.environ.get("DEMO_DOCTOR_PASSWORD", "doctor123")
            organizer_pw = os.environ.get("DEMO_ORGANIZER_PASSWORD", "organizer123")
            patient_pw = os.environ.get("DEMO_PATIENT_PASSWORD", "patient123")

            demo_users = [
                ("Admin", "admin@demo.com", generate_password_hash(admin_pw), "admin", "approved"),
                ("Dr. Priya Sharma", "doctor@demo.com", generate_password_hash(doctor_pw), "doctor", "approved"),
                ("Dr. Arjun Mehta", "doctor2@demo.com", generate_password_hash(doctor_pw), "doctor", "approved"),
                ("Seva Health Trust", "organizer@demo.com", generate_password_hash(organizer_pw), "organizer", "approved"),
                ("Asha Kiran", "patient@demo.com", generate_password_hash(patient_pw), "patient", "approved"),
            ]
            cur.executemany(
                "INSERT IGNORE INTO users (name, email, password, role, status) VALUES (%s, %s, %s, %s, %s)",
                demo_users,
            )
            conn.commit()

        cur.execute("SELECT id FROM users WHERE role='organizer' ORDER BY id LIMIT 1")
        org_row = cur.fetchone()
        org_id = org_row["id"] if org_row else None

        cur.execute("SELECT id FROM users WHERE role='doctor' ORDER BY id")
        doctors = cur.fetchall()

        cur.execute("SELECT COUNT(*) AS cnt FROM camps")
        if cur.fetchone()["cnt"] == 0:
            starter_camps = [
                (
                    "General Community Health Camp",
                    "General",
                    "Preventive health checks, blood pressure monitoring, diabetes screening, and physician consultations.",
                    "Bengaluru",
                    "2027-01-16",
                    "09:00:00",
                    "15:30:00",
                    100,
                    "approved",
                    org_id,
                ),
                (
                    "Free Eye Screening Camp",
                    "Eye",
                    "Comprehensive vision testing, cataract screening, and spectacle guidance.",
                    "Mysuru",
                    "2027-01-22",
                    "09:30:00",
                    "16:00:00",
                    60,
                    "approved",
                    org_id,
                ),
                (
                    "Dental Care Camp",
                    "Dental",
                    "Free dental checkups, scaling advice, and oral hygiene consultations.",
                    "Tumakuru",
                    "2027-02-05",
                    "09:30:00",
                    "15:30:00",
                    80,
                    "approved",
                    org_id,
                ),
                (
                    "Family Wellness Camp",
                    "General",
                    "Full family preventive checkups, blood pressure, diabetes screening, and lifestyle guidance.",
                    "Bengaluru",
                    "2027-02-14",
                    "09:00:00",
                    "16:30:00",
                    120,
                    "approved",
                    org_id,
                ),
            ]
            cur.executemany(
                """
                INSERT INTO camps
                (camp_name, camp_type, description, location, camp_date, start_time, end_time, capacity, status, organizer_id)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                starter_camps,
            )
            conn.commit()

        cur.execute("SELECT COUNT(*) AS cnt FROM doctor_assignments")
        if cur.fetchone()["cnt"] == 0 and doctors:
            cur.execute("SELECT id FROM camps ORDER BY id")
            camp_ids = [r["id"] for r in cur.fetchall()]
            assignments = [(doctors[idx % len(doctors)]["id"], cid) for idx, cid in enumerate(camp_ids)]
            cur.executemany(
                "INSERT IGNORE INTO doctor_assignments (doctor_id, camp_id) VALUES (%s, %s)",
                assignments,
            )
            conn.commit()

        cur.execute("SELECT COUNT(*) AS cnt FROM registrations")
        if cur.fetchone()["cnt"] == 0:
            cur.execute("SELECT id FROM users WHERE role='patient' ORDER BY id LIMIT 1")
            patient = cur.fetchone()
            cur.execute("SELECT id, camp_date FROM camps WHERE status='approved' ORDER BY id LIMIT 1")
            first_camp = cur.fetchone()
            if patient and first_camp:
                cur.execute(
                    """
                    INSERT IGNORE INTO registrations (user_id, camp_id, token_code, status)
                    VALUES (%s, %s, %s, 'registered')
                    """,
                    (patient["id"], first_camp["id"], f"HC{str(first_camp['camp_date'])[:4]}-101"),
                )
                conn.commit()
    finally:
        cur.close()
