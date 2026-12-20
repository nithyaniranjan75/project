import os
import mysql.connector
from werkzeug.security import generate_password_hash


DB_CONFIG = {
    "host": os.environ.get("DB_HOST") or os.environ.get("MYSQLHOST", "localhost"),
    "port": int(os.environ.get("DB_PORT") or os.environ.get("MYSQLPORT", 3306)),
    "user": os.environ.get("DB_USER") or os.environ.get("MYSQLUSER", "root"),
    "password": os.environ.get("DB_PASSWORD") or os.environ.get("MYSQLPASSWORD", "Kummithya75"),
    "database": os.environ.get("DB_NAME") or os.environ.get("MYSQLDATABASE", "healthcamp_db"),
}


def get_db_connection():
    return mysql.connector.connect(**DB_CONFIG)


def _column_exists(cur, table, column):
    cur.execute(
        """
        SELECT COUNT(*)
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = %s AND TABLE_NAME = %s AND COLUMN_NAME = %s
        """,
        (DB_CONFIG["database"], table, column),
    )
    return cur.fetchone()[0] > 0


def _index_exists(cur, table, index_name):
    cur.execute(
        """
        SELECT COUNT(*)
        FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = %s AND TABLE_NAME = %s AND INDEX_NAME = %s
        """,
        (DB_CONFIG["database"], table, index_name),
    )
    return cur.fetchone()[0] > 0


def init_db():
    """Ensure database, columns, constraints, and initial demo records exist."""
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        cur = conn.cursor()
    except mysql.connector.Error as err:
        if err.errno == 1049:  # Unknown database -> create locally
            root_cfg = {k: v for k, v in DB_CONFIG.items() if k != "database"}
            conn = mysql.connector.connect(**root_cfg)
            cur = conn.cursor()
            cur.execute(f"CREATE DATABASE IF NOT EXISTS `{DB_CONFIG['database']}`")
            cur.execute(f"USE `{DB_CONFIG['database']}`")
        else:
            raise

    # Ensure base tables exist for fresh installs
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
        )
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
            CONSTRAINT camps_ibfk_1 FOREIGN KEY (organizer_id) REFERENCES users (id)
        )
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
            CONSTRAINT registrations_ibfk_1 FOREIGN KEY (user_id) REFERENCES users (id),
            CONSTRAINT registrations_ibfk_2 FOREIGN KEY (camp_id) REFERENCES camps (id)
        )
        """
    )
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS medical_records (
            id INT NOT NULL AUTO_INCREMENT,
            patient_id INT NOT NULL,
            camp_id INT NOT NULL,
            symptoms TEXT,
            diagnosis TEXT,
            prescription TEXT,
            notes TEXT,
            record_date TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
            doctor_id INT DEFAULT NULL,
            registration_id INT DEFAULT NULL,
            PRIMARY KEY (id),
            CONSTRAINT medical_records_ibfk_1 FOREIGN KEY (patient_id) REFERENCES users (id),
            CONSTRAINT medical_records_ibfk_2 FOREIGN KEY (camp_id) REFERENCES camps (id),
            CONSTRAINT medical_records_ibfk_3 FOREIGN KEY (doctor_id) REFERENCES users (id)
        )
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
            CONSTRAINT feedback_ibfk_1 FOREIGN KEY (user_id) REFERENCES users (id),
            CONSTRAINT feedback_ibfk_2 FOREIGN KEY (camp_id) REFERENCES camps (id)
        )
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
            CONSTRAINT doctor_assignments_ibfk_1 FOREIGN KEY (doctor_id) REFERENCES users (id),
            CONSTRAINT doctor_assignments_ibfk_2 FOREIGN KEY (camp_id) REFERENCES camps (id)
        )
        """
    )

    # Idempotent migrations for existing tables
    if not _column_exists(cur, "users", "status"):
        cur.execute(
            "ALTER TABLE users ADD COLUMN status ENUM('pending','approved','rejected') DEFAULT 'approved' AFTER role"
        )
    if not _column_exists(cur, "users", "is_blocked"):
        cur.execute(
            "ALTER TABLE users ADD COLUMN is_blocked TINYINT(1) NOT NULL DEFAULT 0 AFTER status"
        )

    if not _column_exists(cur, "camps", "camp_type"):
        cur.execute(
            "ALTER TABLE camps ADD COLUMN camp_type VARCHAR(50) NOT NULL DEFAULT 'General' AFTER camp_name"
        )

    if not _column_exists(cur, "registrations", "token_code"):
        cur.execute(
            "ALTER TABLE registrations ADD COLUMN token_code VARCHAR(30) UNIQUE AFTER camp_id"
        )
    cur.execute(
        """
        ALTER TABLE registrations
        MODIFY COLUMN status ENUM('pending','approved','registered','completed','rejected','cancelled')
        DEFAULT 'registered'
        """
    )
    if not _index_exists(cur, "registrations", "uq_user_camp"):
        cur.execute("ALTER TABLE registrations ADD UNIQUE KEY uq_user_camp (user_id, camp_id)")

    if not _column_exists(cur, "medical_records", "symptoms"):
        cur.execute("ALTER TABLE medical_records ADD COLUMN symptoms TEXT AFTER camp_id")
    if not _column_exists(cur, "medical_records", "registration_id"):
        cur.execute("ALTER TABLE medical_records ADD COLUMN registration_id INT DEFAULT NULL AFTER doctor_id")

    if not _index_exists(cur, "feedback", "uq_feedback_user_camp"):
        cur.execute("ALTER TABLE feedback ADD UNIQUE KEY uq_feedback_user_camp (user_id, camp_id)")
    if not _index_exists(cur, "doctor_assignments", "uq_doctor_camp"):
        cur.execute("ALTER TABLE doctor_assignments ADD UNIQUE KEY uq_doctor_camp (doctor_id, camp_id)")

    conn.commit()
    seed_data(conn)
    conn.close()


def seed_data(conn):
    """Seed initial demo accounts, diverse camps, doctor assignments, and sample tokens if missing."""
    cur = conn.cursor(dictionary=True)

    # Ensure demo users exist
    cur.execute("SELECT COUNT(*) AS cnt FROM users")
    if cur.fetchone()["cnt"] == 0:
        demo_users = [
            ("Admin", "admin@demo.com", generate_password_hash("admin123"), "admin", "approved"),
            ("Dr. Priya Sharma", "doctor@demo.com", generate_password_hash("doctor123"), "doctor", "approved"),
            ("Dr. Arjun Mehta", "doctor2@demo.com", generate_password_hash("doctor123"), "doctor", "approved"),
            ("Seva Health Trust", "organizer@demo.com", generate_password_hash("organizer123"), "organizer", "approved"),
            ("Asha Kiran", "patient@demo.com", generate_password_hash("patient123"), "patient", "approved"),
        ]
        cur.executemany(
            "INSERT INTO users (name, email, password, role, status) VALUES (%s, %s, %s, %s, %s)",
            demo_users,
        )
        conn.commit()

    # Fetch demo organizer and doctors
    cur.execute("SELECT id FROM users WHERE role='organizer' ORDER BY id LIMIT 1")
    org_row = cur.fetchone()
    org_id = org_row["id"] if org_row else None

    cur.execute("SELECT id, name FROM users WHERE role='doctor' ORDER BY id")
    doctors = cur.fetchall()

    # Deduplicate existing identical sample camp if two identical rows exist with no registrations
    cur.execute("SELECT id, camp_name, camp_type, location FROM camps ORDER BY id")
    existing_camps = cur.fetchall()

    if len(existing_camps) == 2 and existing_camps[0]["camp_name"] == existing_camps[1]["camp_name"]:
        # Convert the second duplicate camp into an Eye camp so users immediately have General & Eye
        cur.execute(
            """
            UPDATE camps
            SET camp_name=%s, camp_type=%s, description=%s, location=%s, camp_date=%s,
                start_time=%s, end_time=%s, capacity=%s, organizer_id=%s
            WHERE id=%s
            """,
            (
                "Free Eye Screening Camp",
                "Eye",
                "Comprehensive vision testing, cataract screening, and spectacle guidance.",
                "Mysuru",
                "2027-01-22",
                "09:30:00",
                "16:00:00",
                60,
                org_id,
                existing_camps[1]["id"],
            ),
        )
        if org_id:
            cur.execute(
                "UPDATE camps SET organizer_id=%s WHERE id=%s AND organizer_id IS NULL",
                (org_id, existing_camps[0]["id"]),
            )
        conn.commit()

    cur.execute("SELECT COUNT(*) AS cnt FROM camps")
    if cur.fetchone()["cnt"] < 3:
        extra_camps = [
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
            extra_camps,
        )
        conn.commit()

    # Assign doctors to camps if none assigned yet
    cur.execute("SELECT COUNT(*) AS cnt FROM doctor_assignments")
    if cur.fetchone()["cnt"] == 0 and doctors:
        cur.execute("SELECT id FROM camps ORDER BY id")
        camp_ids = [r["id"] for r in cur.fetchall()]
        assignments = []
        for idx, cid in enumerate(camp_ids):
            doc = doctors[idx % len(doctors)]
            assignments.append((doc["id"], cid))
        cur.executemany(
            "INSERT IGNORE INTO doctor_assignments (doctor_id, camp_id) VALUES (%s, %s)",
            assignments,
        )
        conn.commit()

    # Seed one sample registration for demo patient if registrations is empty
    cur.execute("SELECT COUNT(*) AS cnt FROM registrations")
    if cur.fetchone()["cnt"] == 0:
        cur.execute("SELECT id FROM users WHERE role='patient' ORDER BY id LIMIT 1")
        patient = cur.fetchone()
        cur.execute("SELECT id, camp_date FROM camps WHERE status='approved' ORDER BY id LIMIT 2")
        sample_camps = cur.fetchall()
        if patient and sample_camps:
            first_camp = sample_camps[0]
            cur.execute(
                """
                INSERT IGNORE INTO registrations (user_id, camp_id, token_code, status)
                VALUES (%s, %s, %s, 'registered')
                """,
                (patient["id"], first_camp["id"], f"HC{str(first_camp['camp_date'])[:4]}-101"),
            )
            conn.commit()
