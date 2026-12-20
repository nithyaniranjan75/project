import datetime
import logging
import os
import secrets
from functools import wraps
from urllib.parse import urlparse

from dotenv import load_dotenv
from flask import Flask, jsonify, redirect, render_template, request, session
from mysql.connector import Error as MySQLError
from mysql.connector import IntegrityError
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.security import check_password_hash, generate_password_hash

from db import (
    DatabaseConfigError,
    DatabaseConnectionError,
    check_db_health,
    get_db_cursor,
    init_db,
    is_db_initialized,
    is_production,
)

load_dotenv()

logging.basicConfig(
    level=os.environ.get("LOG_LEVEL", "INFO"),
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROD_MODE = is_production()

app = Flask(
    __name__,
    template_folder=os.path.join(BASE_DIR, "templates"),
    static_folder=os.path.join(BASE_DIR, "static"),
)

# Trust Render's reverse proxy headers (X-Forwarded-Proto, X-Forwarded-Host)
if PROD_MODE:
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)

# Never fall back to a hardcoded static secret string
_secret_key = (os.environ.get("FLASK_SECRET_KEY") or "").strip()
if not _secret_key:
    _secret_key = secrets.token_hex(32)
    logger.warning(
        "FLASK_SECRET_KEY is not set; using an ephemeral key. Set FLASK_SECRET_KEY in Render so sessions survive restarts."
    )

app.secret_key = _secret_key
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=PROD_MODE,
    PERMANENT_SESSION_LIFETIME=datetime.timedelta(hours=12),
)


# ---------- helpers ----------
def _fmt_date(val):
    if val is None:
        return None
    if isinstance(val, (datetime.date, datetime.datetime)):
        return val.strftime("%Y-%m-%d")
    return str(val)


def _fmt_time(val):
    if val is None:
        return ""
    if isinstance(val, datetime.timedelta):
        total_seconds = int(val.total_seconds())
        hours = (total_seconds // 3600) % 24
        minutes = (total_seconds % 3600) // 60
        return f"{hours:02d}:{minutes:02d}"
    if isinstance(val, datetime.time):
        return val.strftime("%H:%M")
    return str(val)[:5]


def _normalize_time_input(val):
    if not val:
        return None
    val = str(val).strip()
    if len(val) == 5:
        return f"{val}:00"
    return val


def _current_user():
    if "user_id" not in session:
        return None
    return {
        "id": session["user_id"],
        "name": session.get("name", ""),
        "email": session.get("email", ""),
        "role": session.get("role", ""),
    }


def _dashboard_url(role):
    mapping = {
        "patient": "/patient/dashboard",
        "organizer": "/organizer/dashboard",
        "doctor": "/doctor/dashboard",
        "admin": "/admin/dashboard",
    }
    return mapping.get(role, "/")


def _is_api_request():
    return request.path.startswith("/api/")


def _ensure_initialized():
    if not is_db_initialized():
        init_db()


def _verify_same_origin():
    """Basic CSRF safeguard for cookie-authenticated state-changing API requests."""
    if request.method not in ("POST", "PUT", "PATCH", "DELETE"):
        return True
    origin = request.headers.get("Origin")
    if not origin:
        return True
    origin_host = urlparse(origin).netloc.lower()
    expected_host = (request.headers.get("X-Forwarded-Host") or request.host or "").split(",")[0].strip().lower()
    return origin_host == expected_host


# ---------- global error handlers ----------
@app.errorhandler(DatabaseConfigError)
@app.errorhandler(DatabaseConnectionError)
def handle_db_unavailable(err):
    logger.error("Database unavailable on %s: %s", request.path, err)
    if _is_api_request():
        return jsonify({"error": "Service temporarily unavailable. Please try again shortly."}), 503
    return "Database is temporarily unavailable. Please verify your Render MySQL environment variables.", 503


@app.errorhandler(MySQLError)
def handle_mysql_error(err):
    logger.error("Unhandled MySQL error on %s: %s", request.path, err)
    if _is_api_request():
        return jsonify({"error": "A database error occurred. Please try again."}), 500
    return "A database error occurred. Please try again.", 500


@app.before_request
def before_request_checks():
    if _is_api_request() and not _verify_same_origin():
        return jsonify({"error": "Cross-origin request rejected."}), 403
    # Attempt lazy schema initialization only for non-health routes if boot init failed
    if request.path not in ("/health", "/test-db") and not request.path.startswith("/static/"):
        if not is_db_initialized():
            _ensure_initialized()


# ---------- decorators ----------
def login_required(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        if "user_id" not in session:
            if _is_api_request():
                return jsonify({"error": "Authentication required"}), 401
            return redirect("/login")
        return f(*args, **kwargs)

    return wrapper


def role_required(role):
    def decorator(f):
        @wraps(f)
        def wrapper(*args, **kwargs):
            if "user_id" not in session:
                if _is_api_request():
                    return jsonify({"error": "Authentication required"}), 401
                return redirect("/login")
            if session.get("role") != role:
                if _is_api_request():
                    return jsonify({"error": "Forbidden for your role"}), 403
                return redirect(_dashboard_url(session.get("role")))
            return f(*args, **kwargs)

        return wrapper

    return decorator


def _fetch_camp_doctors(cur, camp_ids):
    if not camp_ids:
        return {}
    placeholders = ",".join(["%s"] * len(camp_ids))
    cur.execute(
        f"""
        SELECT da.camp_id, u.id AS doctor_id, u.name
        FROM doctor_assignments da
        JOIN users u ON u.id = da.doctor_id
        WHERE da.camp_id IN ({placeholders})
        ORDER BY u.name
        """,
        tuple(camp_ids),
    )
    grouped = {cid: [] for cid in camp_ids}
    for row in cur.fetchall():
        grouped[row["camp_id"]].append({"id": row["doctor_id"], "name": row["name"]})
    return grouped


def _serialize_camp(row, doctors=None):
    capacity = int(row.get("capacity") or 0)
    booked = int(row.get("booked") or 0)
    doc_list = doctors if doctors is not None else []
    return {
        "id": row["id"],
        "camp_name": row["camp_name"],
        "name": row["camp_name"],
        "camp_type": row.get("camp_type") or "General",
        "type": row.get("camp_type") or "General",
        "description": row.get("description") or "",
        "location": row["location"],
        "city": row["location"],
        "camp_date": _fmt_date(row["camp_date"]),
        "date": _fmt_date(row["camp_date"]),
        "start_time": _fmt_time(row.get("start_time")),
        "time": _fmt_time(row.get("start_time")),
        "end_time": _fmt_time(row.get("end_time")),
        "capacity": capacity,
        "booked": booked,
        "registered": booked,
        "slots": max(0, capacity - booked),
        "status": row.get("status") or "approved",
        "organizer_id": row.get("organizer_id"),
        "organizer_name": row.get("organizer_name"),
        "doctors": [d["name"] for d in doc_list],
        "doctor_ids": [d["id"] for d in doc_list],
    }


# ---------- page routes ----------
@app.route("/")
@app.route("/index1.html")
@app.route("/index.html")
def home():
    camps = []
    try:
        with get_db_cursor(dictionary=True) as (_, cur):
            cur.execute(
                """
                SELECT c.*, COUNT(r.id) AS booked
                FROM camps c
                LEFT JOIN registrations r
                  ON r.camp_id = c.id AND r.status IN ('registered', 'completed', 'approved', 'pending')
                WHERE c.status = 'approved'
                GROUP BY c.id
                ORDER BY c.camp_date ASC
                """
            )
            camps = [_serialize_camp(r) for r in cur.fetchall()]
    except (DatabaseConfigError, DatabaseConnectionError, MySQLError) as exc:
        logger.error("Could not load camps on home page: %s", exc)
    return render_template("index1.html", camps=camps, user=_current_user())


@app.route("/camps")
@app.route("/camps.html")
def camps_page():
    return render_template("camps.html", user=_current_user())


@app.route("/camp/<int:camp_id>")
def camp_details(camp_id):
    return render_template("details.html", camp_id=camp_id, user=_current_user())


@app.route("/details")
@app.route("/details.html")
def camp_details_query():
    camp_id = request.args.get("id", type=int)
    if not camp_id:
        return redirect("/camps")
    return redirect(f"/camp/{camp_id}")


@app.route("/register")
@app.route("/register.html")
def register_page():
    if "user_id" in session and not request.args.get("next"):
        return redirect(_dashboard_url(session.get("role")))
    return render_template("register.html", initial_mode="register")


@app.route("/login")
@app.route("/login.html")
def login_page():
    if "user_id" in session and not request.args.get("next"):
        return redirect(_dashboard_url(session.get("role")))
    return render_template("register.html", initial_mode="login")


@app.route("/logout")
def logout():
    session.clear()
    return redirect("/login")


@app.route("/token")
@app.route("/token.html")
@app.route("/token/<int:reg_id>")
@login_required
def token_page(reg_id=None):
    return render_template("token.html", reg_id=reg_id, user=_current_user())


@app.route("/dashboard")
@app.route("/dashboard.html")
@login_required
def generic_dashboard():
    return redirect(_dashboard_url(session.get("role")))


@app.route("/patient/dashboard")
@app.route("/patient.html")
@login_required
@role_required("patient")
def patient_dashboard():
    return render_template("patient.html", user=_current_user())


@app.route("/organizer/dashboard")
@app.route("/organizer.html")
@login_required
@role_required("organizer")
def organizer_dashboard():
    return render_template("organizer.html", user=_current_user())


@app.route("/doctor/dashboard")
@app.route("/doctor.html")
@login_required
@role_required("doctor")
def doctor_dashboard():
    return render_template("doctor.html", user=_current_user())


@app.route("/admin/dashboard")
@app.route("/admin.html")
@login_required
@role_required("admin")
def admin_dashboard():
    return render_template("admin.html", user=_current_user())


# ---------- auth APIs ----------
@app.route("/api/auth/me")
def api_auth_me():
    user = _current_user()
    if not user:
        return jsonify({"authenticated": False, "user": None}), 401
    return jsonify({"authenticated": True, "user": user})


@app.route("/api/auth/register", methods=["POST"])
def api_register():
    data = request.get_json(silent=True) or request.form
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = (data.get("role") or "patient").strip().lower()

    if not name or not email or "@" not in email or len(password) < 6:
        return jsonify({"error": "Name, valid email, and password (min 6 chars) are required."}), 400

    # Block self-registration as admin
    if role not in ("patient", "organizer", "doctor"):
        return jsonify({"error": "Invalid role selection."}), 400

    status = "pending" if role == "organizer" else "approved"
    pw_hash = generate_password_hash(password)

    with get_db_cursor(dictionary=True) as (conn, cur):
        cur.execute("SELECT id FROM users WHERE email=%s", (email,))
        if cur.fetchone():
            return jsonify({"error": "This email is already registered. Please log in."}), 409

        try:
            cur.execute(
                "INSERT INTO users (name, email, password, role, status) VALUES (%s, %s, %s, %s, %s)",
                (name, email, pw_hash, role, status),
            )
            conn.commit()
            user_id = cur.lastrowid
        except IntegrityError:
            conn.rollback()
            return jsonify({"error": "This email is already registered. Please log in."}), 409

    if role == "organizer":
        return (
            jsonify(
                {
                    "message": "Registered. Please wait for admin approval.",
                    "pending": True,
                }
            ),
            201,
        )

    session.permanent = True
    session["user_id"] = user_id
    session["name"] = name
    session["email"] = email
    session["role"] = role
    return (
        jsonify(
            {
                "message": "Registration successful.",
                "pending": False,
                "user": {"id": user_id, "name": name, "email": email, "role": role},
                "redirect": _dashboard_url(role),
            }
        ),
        201,
    )


@app.route("/api/auth/login", methods=["POST"])
def api_login():
    data = request.get_json(silent=True) or request.form
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    selected_role = (data.get("role") or "").strip().lower()

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    with get_db_cursor(dictionary=True) as (_, cur):
        cur.execute("SELECT * FROM users WHERE email=%s", (email,))
        user = cur.fetchone()

    if not user or not check_password_hash(user["password"], password):
        return jsonify({"error": "Wrong email, password, or role."}), 401

    if selected_role and user["role"] != selected_role:
        return jsonify({"error": "Wrong email, password, or role."}), 401

    if user.get("is_blocked"):
        return jsonify({"error": "Your account is blocked."}), 403

    if user["role"] == "organizer":
        if user.get("status") == "rejected":
            return jsonify({"error": "Your organizer account was rejected by the admin."}), 403
        if user.get("status") != "approved":
            return jsonify({"error": "Your account is not approved by the admin."}), 403

    session.clear()
    session.permanent = True
    session["user_id"] = user["id"]
    session["name"] = user["name"]
    session["email"] = user["email"]
    session["role"] = user["role"]

    return jsonify(
        {
            "user": {
                "id": user["id"],
                "name": user["name"],
                "email": user["email"],
                "role": user["role"],
            },
            "redirect": _dashboard_url(user["role"]),
        }
    )


@app.route("/api/auth/logout", methods=["POST"])
def api_logout():
    session.clear()
    return jsonify({"ok": True})


# ---------- public camp & stats APIs ----------
@app.route("/api/stats")
def api_stats():
    with get_db_cursor(dictionary=True) as (_, cur):
        cur.execute("SELECT COUNT(*) AS cnt FROM camps WHERE status IN ('approved', 'completed')")
        camps_count = cur.fetchone()["cnt"]
        cur.execute("SELECT COUNT(*) AS cnt FROM registrations WHERE status IN ('registered', 'completed', 'approved')")
        people_served = cur.fetchone()["cnt"]
        cur.execute("SELECT COUNT(*) AS cnt FROM users WHERE role IN ('doctor', 'organizer') AND status='approved' AND is_blocked=0")
        volunteers = cur.fetchone()["cnt"]
        cur.execute("SELECT COUNT(DISTINCT location) AS cnt FROM camps WHERE status IN ('approved', 'completed')")
        cities_count = cur.fetchone()["cnt"]

    return jsonify(
        {
            "camps_count": camps_count,
            "people_served": people_served,
            "volunteers": volunteers,
            "cities_count": cities_count,
        }
    )


@app.route("/api/camps")
def api_camps():
    q = (request.args.get("q") or "").strip().lower()
    location = (request.args.get("location") or "").strip()
    camp_type = (request.args.get("type") or "").strip()
    date_filter = (request.args.get("date") or "").strip()
    upcoming = request.args.get("upcoming") == "1"

    where = ["c.status = 'approved'"]
    params = []

    if q:
        where.append("(LOWER(c.camp_name) LIKE %s OR LOWER(c.location) LIKE %s OR LOWER(COALESCE(c.description, '')) LIKE %s)")
        like_q = f"%{q}%"
        params.extend([like_q, like_q, like_q])
    if location:
        where.append("c.location = %s")
        params.append(location)
    if camp_type:
        where.append("c.camp_type = %s")
        params.append(camp_type)
    if date_filter:
        where.append("c.camp_date = %s")
        params.append(date_filter)
    if upcoming:
        where.append("c.camp_date >= CURDATE()")

    with get_db_cursor(dictionary=True) as (_, cur):
        cur.execute(
            f"""
            SELECT c.*, COUNT(r.id) AS booked
            FROM camps c
            LEFT JOIN registrations r
              ON r.camp_id = c.id AND r.status IN ('registered', 'completed', 'approved', 'pending')
            WHERE {' AND '.join(where)}
            GROUP BY c.id
            ORDER BY c.camp_date ASC, c.id ASC
            """,
            tuple(params),
        )
        rows = cur.fetchall()
        doc_map = _fetch_camp_doctors(cur, [r["id"] for r in rows])

    return jsonify({"camps": [_serialize_camp(r, doc_map.get(r["id"], [])) for r in rows]})


@app.route("/api/camps/<int:camp_id>")
def api_camp_detail(camp_id):
    with get_db_cursor(dictionary=True) as (_, cur):
        cur.execute(
            """
            SELECT c.*, COUNT(r.id) AS booked
            FROM camps c
            LEFT JOIN registrations r
              ON r.camp_id = c.id AND r.status IN ('registered', 'completed', 'approved', 'pending')
            WHERE c.id = %s
            GROUP BY c.id
            """,
            (camp_id,),
        )
        row = cur.fetchone()
        if not row:
            return jsonify({"error": "Camp not found"}), 404

        doc_map = _fetch_camp_doctors(cur, [camp_id])
        camp_data = _serialize_camp(row, doc_map.get(camp_id, []))

        my_registration = None
        if session.get("role") == "patient":
            cur.execute(
                "SELECT id, token_code, status FROM registrations WHERE user_id=%s AND camp_id=%s",
                (session["user_id"], camp_id),
            )
            my_registration = cur.fetchone()

    return jsonify({"camp": camp_data, "my_registration": my_registration})


# ---------- patient registration, token & dashboard APIs ----------
@app.route("/api/camps/<int:camp_id>/register", methods=["POST"])
@login_required
@role_required("patient")
def api_register_for_camp(camp_id):
    user_id = session["user_id"]
    with get_db_cursor(dictionary=True) as (conn, cur):
        cur.execute(
            """
            SELECT c.*, COUNT(r.id) AS booked
            FROM camps c
            LEFT JOIN registrations r
              ON r.camp_id = c.id AND r.status IN ('registered', 'completed', 'approved', 'pending')
            WHERE c.id = %s
            GROUP BY c.id
            """,
            (camp_id,),
        )
        camp = cur.fetchone()
        if not camp or camp["status"] != "approved":
            return jsonify({"error": "Camp is not open for registration."}), 404

        cur.execute(
            "SELECT * FROM registrations WHERE user_id=%s AND camp_id=%s",
            (user_id, camp_id),
        )
        existing = cur.fetchone()
        if existing:
            return jsonify(
                {
                    "registration": {
                        "id": existing["id"],
                        "token_code": existing["token_code"],
                        "status": existing["status"],
                        "camp_id": camp_id,
                    },
                    "already_registered": True,
                }
            )

        capacity = int(camp["capacity"] or 0)
        booked = int(camp["booked"] or 0)
        if booked >= capacity:
            return jsonify({"error": "Camp is full."}), 400

        try:
            cur.execute(
                "INSERT INTO registrations (user_id, camp_id, status) VALUES (%s, %s, 'registered')",
                (user_id, camp_id),
            )
            reg_id = cur.lastrowid
            year = str(camp["camp_date"])[:4]
            token_code = f"HC{year}-{100 + reg_id}"
            cur.execute("UPDATE registrations SET token_code=%s WHERE id=%s", (token_code, reg_id))
            conn.commit()
        except IntegrityError:
            conn.rollback()
            cur.execute(
                "SELECT id, token_code, status FROM registrations WHERE user_id=%s AND camp_id=%s",
                (user_id, camp_id),
            )
            existing = cur.fetchone()
            if existing:
                return jsonify(
                    {
                        "registration": {
                            "id": existing["id"],
                            "token_code": existing["token_code"],
                            "status": existing["status"],
                            "camp_id": camp_id,
                        },
                        "already_registered": True,
                    }
                )
            return jsonify({"error": "Could not register for camp. Please retry."}), 409

    return (
        jsonify(
            {
                "registration": {
                    "id": reg_id,
                    "token_code": token_code,
                    "status": "registered",
                    "camp_id": camp_id,
                },
                "already_registered": False,
            }
        ),
        201,
    )


@app.route("/api/registrations/<int:reg_id>")
@login_required
def api_get_registration(reg_id):
    role = session.get("role")
    user_id = session["user_id"]

    with get_db_cursor(dictionary=True) as (_, cur):
        cur.execute(
            """
            SELECT r.id, r.user_id, r.camp_id, r.token_code, r.status,
                   u.name AS patient_name,
                   c.camp_name, c.camp_date, c.start_time, c.location, c.organizer_id
            FROM registrations r
            JOIN users u ON u.id = r.user_id
            JOIN camps c ON c.id = r.camp_id
            WHERE r.id = %s
            """,
            (reg_id,),
        )
        row = cur.fetchone()
        if not row:
            return jsonify({"error": "Registration token not found."}), 404

        if role == "patient" and row["user_id"] != user_id:
            return jsonify({"error": "Forbidden"}), 403
        if role == "organizer" and row["organizer_id"] != user_id:
            return jsonify({"error": "Forbidden"}), 403
        if role == "doctor":
            cur.execute(
                "SELECT id FROM doctor_assignments WHERE doctor_id=%s AND camp_id=%s",
                (user_id, row["camp_id"]),
            )
            if not cur.fetchone():
                return jsonify({"error": "Forbidden"}), 403

    return jsonify(
        {
            "token": {
                "id": row["id"],
                "token_code": row["token_code"],
                "status": row["status"],
                "patient_name": row["patient_name"],
                "camp_id": row["camp_id"],
                "camp_name": row["camp_name"],
                "camp_date": _fmt_date(row["camp_date"]),
                "start_time": _fmt_time(row["start_time"]),
                "location": row["location"],
            }
        }
    )


@app.route("/api/patient/dashboard")
@login_required
@role_required("patient")
def api_patient_dashboard():
    user_id = session["user_id"]
    with get_db_cursor(dictionary=True) as (_, cur):
        cur.execute(
            """
            SELECT r.id, r.camp_id, r.token_code, r.status, r.registration_date,
                   c.camp_name, c.camp_type, c.camp_date, c.start_time, c.location
            FROM registrations r
            JOIN camps c ON c.id = r.camp_id
            WHERE r.user_id = %s
            ORDER BY c.camp_date DESC, r.id DESC
            """,
            (user_id,),
        )
        registrations = [
            {
                "id": r["id"],
                "camp_id": r["camp_id"],
                "camp_name": r["camp_name"],
                "camp_type": r["camp_type"],
                "camp_date": _fmt_date(r["camp_date"]),
                "start_time": _fmt_time(r["start_time"]),
                "location": r["location"],
                "token_code": r["token_code"],
                "status": r["status"].capitalize(),
            }
            for r in cur.fetchall()
        ]

        cur.execute(
            """
            SELECT m.id, m.camp_id, m.symptoms, m.diagnosis, m.prescription, m.notes, m.record_date,
                   c.camp_name, d.name AS doctor_name
            FROM medical_records m
            JOIN camps c ON c.id = m.camp_id
            LEFT JOIN users d ON d.id = m.doctor_id
            WHERE m.patient_id = %s
            ORDER BY m.record_date DESC, m.id DESC
            """,
            (user_id,),
        )
        medical_history = [
            {
                "id": m["id"],
                "camp_id": m["camp_id"],
                "camp_name": m["camp_name"],
                "doctor_name": m["doctor_name"] or "Camp Doctor",
                "symptoms": m["symptoms"] or "",
                "diagnosis": m["diagnosis"] or "",
                "prescription": m["prescription"] or "",
                "notes": m["notes"] or "",
                "record_date": _fmt_date(m["record_date"]),
            }
            for m in cur.fetchall()
        ]

        cur.execute(
            "SELECT camp_id, rating, comments FROM feedback WHERE user_id = %s",
            (user_id,),
        )
        feedback_map = {
            str(f["camp_id"]): {"rating": f["rating"], "comments": f["comments"] or ""}
            for f in cur.fetchall()
        }

    return jsonify(
        {
            "user": _current_user(),
            "registrations": registrations,
            "medical_history": medical_history,
            "feedback": feedback_map,
        }
    )


@app.route("/api/patient/feedback", methods=["POST"])
@login_required
@role_required("patient")
def api_patient_feedback():
    data = request.get_json(silent=True) or {}
    camp_id = data.get("camp_id")
    rating = data.get("rating")
    comments = (data.get("comments") or "").strip()

    try:
        camp_id = int(camp_id)
        rating = int(rating)
    except (TypeError, ValueError):
        return jsonify({"error": "Valid camp and rating (1-5) are required."}), 400

    if rating < 1 or rating > 5:
        return jsonify({"error": "Rating must be between 1 and 5."}), 400

    user_id = session["user_id"]
    with get_db_cursor(dictionary=True) as (conn, cur):
        cur.execute(
            "SELECT id, status FROM registrations WHERE user_id=%s AND camp_id=%s",
            (user_id, camp_id),
        )
        reg = cur.fetchone()
        if not reg or reg["status"] != "completed":
            return jsonify({"error": "You can only rate camps you have completed."}), 400

        cur.execute(
            """
            INSERT INTO feedback (user_id, camp_id, rating, comments)
            VALUES (%s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE rating = VALUES(rating), comments = VALUES(comments), feedback_date = CURRENT_TIMESTAMP
            """,
            (user_id, camp_id, rating, comments),
        )
        conn.commit()

    return jsonify({"message": "Thank you for your feedback!", "camp_id": camp_id, "rating": rating})


# ---------- organizer APIs ----------
@app.route("/api/organizer/camps", methods=["GET"])
@login_required
@role_required("organizer")
def api_organizer_camps():
    org_id = session["user_id"]
    with get_db_cursor(dictionary=True) as (_, cur):
        cur.execute(
            """
            SELECT c.*, COUNT(r.id) AS booked
            FROM camps c
            LEFT JOIN registrations r
              ON r.camp_id = c.id AND r.status IN ('registered', 'completed', 'approved', 'pending')
            WHERE c.organizer_id = %s
            GROUP BY c.id
            ORDER BY c.camp_date ASC, c.id DESC
            """,
            (org_id,),
        )
        rows = cur.fetchall()
        doc_map = _fetch_camp_doctors(cur, [r["id"] for r in rows])

        cur.execute(
            "SELECT id, name, email FROM users WHERE role='doctor' AND status='approved' AND is_blocked=0 ORDER BY name"
        )
        doctors = cur.fetchall()

    return jsonify(
        {
            "user": _current_user(),
            "camps": [_serialize_camp(r, doc_map.get(r["id"], [])) for r in rows],
            "doctors": doctors,
        }
    )


@app.route("/api/organizer/camps", methods=["POST"])
@login_required
@role_required("organizer")
def api_organizer_create_camp():
    data = request.get_json(silent=True) or {}
    camp_name = (data.get("name") or data.get("camp_name") or "").strip()
    camp_type = (data.get("type") or data.get("camp_type") or "General").strip()
    description = (data.get("description") or "").strip()
    location = (data.get("location") or "").strip()
    camp_date = (data.get("date") or data.get("camp_date") or "").strip()
    start_time = _normalize_time_input(data.get("time") or data.get("start_time"))
    end_time = _normalize_time_input(data.get("end_time"))
    doctor_ids = data.get("doctor_ids") or []

    try:
        capacity = int(data.get("capacity"))
    except (TypeError, ValueError):
        capacity = 0

    if not camp_name or not location or not camp_date or capacity < 1:
        return jsonify({"error": "Camp name, location, date, and positive capacity are required."}), 400

    with get_db_cursor(dictionary=True) as (conn, cur):
        cur.execute(
            """
            INSERT INTO camps
            (camp_name, camp_type, description, location, camp_date, start_time, end_time, capacity, status, organizer_id)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'approved', %s)
            """,
            (
                camp_name,
                camp_type,
                description or f"{camp_type} health camp at {location}.",
                location,
                camp_date,
                start_time,
                end_time,
                capacity,
                session["user_id"],
            ),
        )
        camp_id = cur.lastrowid

        for doc_id in doctor_ids:
            try:
                cur.execute(
                    "INSERT IGNORE INTO doctor_assignments (doctor_id, camp_id) VALUES (%s, %s)",
                    (int(doc_id), camp_id),
                )
            except (TypeError, ValueError):
                continue

        conn.commit()

    return jsonify({"message": "Camp created.", "camp_id": camp_id}), 201


@app.route("/api/organizer/camps/<int:camp_id>", methods=["PUT"])
@login_required
@role_required("organizer")
def api_organizer_update_camp(camp_id):
    data = request.get_json(silent=True) or {}
    camp_name = (data.get("name") or data.get("camp_name") or "").strip()
    camp_type = (data.get("type") or data.get("camp_type") or "General").strip()
    description = (data.get("description") or "").strip()
    location = (data.get("location") or "").strip()
    camp_date = (data.get("date") or data.get("camp_date") or "").strip()
    start_time = _normalize_time_input(data.get("time") or data.get("start_time"))
    end_time = _normalize_time_input(data.get("end_time"))
    doctor_ids = data.get("doctor_ids")

    try:
        capacity = int(data.get("capacity"))
    except (TypeError, ValueError):
        capacity = 0

    if not camp_name or not location or not camp_date or capacity < 1:
        return jsonify({"error": "Camp name, location, date, and positive capacity are required."}), 400

    with get_db_cursor(dictionary=True) as (conn, cur):
        cur.execute(
            """
            SELECT c.id, c.organizer_id, c.end_time, COUNT(r.id) AS booked
            FROM camps c
            LEFT JOIN registrations r
              ON r.camp_id = c.id AND r.status IN ('registered', 'completed', 'approved', 'pending')
            WHERE c.id = %s
            GROUP BY c.id
            """,
            (camp_id,),
        )
        existing = cur.fetchone()
        if not existing or existing["organizer_id"] != session["user_id"]:
            return jsonify({"error": "Camp not found."}), 404

        if capacity < int(existing["booked"] or 0):
            return jsonify({"error": f"Capacity cannot be less than {existing['booked']} already registered."}), 400

        cur.execute(
            """
            UPDATE camps
            SET camp_name=%s, camp_type=%s, description=%s, location=%s, camp_date=%s, start_time=%s, end_time=%s, capacity=%s
            WHERE id=%s AND organizer_id=%s
            """,
            (
                camp_name,
                camp_type,
                description or f"{camp_type} health camp at {location}.",
                location,
                camp_date,
                start_time,
                end_time if end_time is not None else existing["end_time"],
                capacity,
                camp_id,
                session["user_id"],
            ),
        )

        if doctor_ids is not None:
            cur.execute("DELETE FROM doctor_assignments WHERE camp_id=%s", (camp_id,))
            for doc_id in doctor_ids:
                try:
                    cur.execute(
                        "INSERT IGNORE INTO doctor_assignments (doctor_id, camp_id) VALUES (%s, %s)",
                        (int(doc_id), camp_id),
                    )
                except (TypeError, ValueError):
                    continue

        conn.commit()

    return jsonify({"message": "Camp updated."})


@app.route("/api/organizer/camps/<int:camp_id>", methods=["DELETE"])
@login_required
@role_required("organizer")
def api_organizer_delete_camp(camp_id):
    with get_db_cursor(dictionary=True) as (conn, cur):
        cur.execute("SELECT id, organizer_id FROM camps WHERE id=%s", (camp_id,))
        existing = cur.fetchone()
        if not existing or existing["organizer_id"] != session["user_id"]:
            return jsonify({"error": "Camp not found."}), 404

        cur.execute("DELETE FROM medical_records WHERE camp_id=%s", (camp_id,))
        cur.execute("DELETE FROM feedback WHERE camp_id=%s", (camp_id,))
        cur.execute("DELETE FROM doctor_assignments WHERE camp_id=%s", (camp_id,))
        cur.execute("DELETE FROM registrations WHERE camp_id=%s", (camp_id,))
        cur.execute("DELETE FROM camps WHERE id=%s", (camp_id,))
        conn.commit()

    return jsonify({"message": "Camp deleted."})


# ---------- doctor APIs ----------
@app.route("/api/doctor/dashboard")
@login_required
@role_required("doctor")
def api_doctor_dashboard():
    doctor_id = session["user_id"]
    with get_db_cursor(dictionary=True) as (_, cur):
        cur.execute(
            """
            SELECT c.id, c.camp_name, c.camp_type, c.location, c.camp_date, c.start_time
            FROM doctor_assignments da
            JOIN camps c ON c.id = da.camp_id
            WHERE da.doctor_id = %s AND c.status IN ('approved', 'completed')
            ORDER BY c.camp_date ASC
            """,
            (doctor_id,),
        )
        assigned_camps = [
            {
                "id": c["id"],
                "camp_name": c["camp_name"],
                "camp_type": c["camp_type"],
                "location": c["location"],
                "camp_date": _fmt_date(c["camp_date"]),
                "start_time": _fmt_time(c["start_time"]),
            }
            for c in cur.fetchall()
        ]

        camp_ids = [c["id"] for c in assigned_camps]
        queue = []
        if camp_ids:
            placeholders = ",".join(["%s"] * len(camp_ids))
            cur.execute(
                f"""
                SELECT r.id AS registration_id, r.token_code, r.camp_id,
                       u.id AS patient_id, u.name AS patient_name,
                       c.camp_name
                FROM registrations r
                JOIN users u ON u.id = r.user_id
                JOIN camps c ON c.id = r.camp_id
                WHERE r.camp_id IN ({placeholders})
                  AND r.status IN ('registered', 'approved', 'pending')
                ORDER BY r.id ASC
                """,
                tuple(camp_ids),
            )
            queue = cur.fetchall()

        cur.execute(
            """
            SELECT m.id, m.symptoms, m.diagnosis, m.prescription, m.notes, m.record_date,
                   u.name AS patient_name, c.camp_name,
                   r.token_code
            FROM medical_records m
            JOIN users u ON u.id = m.patient_id
            JOIN camps c ON c.id = m.camp_id
            LEFT JOIN registrations r ON r.id = m.registration_id
            WHERE m.doctor_id = %s
            ORDER BY m.record_date DESC, m.id DESC
            """,
            (doctor_id,),
        )
        records = [
            {
                "id": r["id"],
                "token_code": r["token_code"] or f"REC-{r['id']}",
                "patient_name": r["patient_name"],
                "camp_name": r["camp_name"],
                "symptoms": r["symptoms"] or "",
                "diagnosis": r["diagnosis"] or "",
                "prescription": r["prescription"] or "",
                "notes": r["notes"] or "",
                "record_date": _fmt_date(r["record_date"]),
            }
            for r in cur.fetchall()
        ]

    return jsonify(
        {
            "user": _current_user(),
            "assigned_camps": assigned_camps,
            "queue": queue,
            "records": records,
        }
    )


@app.route("/api/doctor/consultations", methods=["POST"])
@login_required
@role_required("doctor")
def api_doctor_save_consultation():
    data = request.get_json(silent=True) or {}
    reg_id = data.get("registration_id")
    symptoms = (data.get("symptoms") or "").strip()
    diagnosis = (data.get("diagnosis") or "").strip()
    prescription = (data.get("prescription") or "").strip()
    notes = (data.get("notes") or "").strip()

    try:
        reg_id = int(reg_id)
    except (TypeError, ValueError):
        return jsonify({"error": "Valid patient token selection is required."}), 400

    if not symptoms or not diagnosis or not prescription:
        return jsonify({"error": "Symptoms, diagnosis, and prescription are required."}), 400

    doctor_id = session["user_id"]
    with get_db_cursor(dictionary=True) as (conn, cur):
        cur.execute(
            """
            SELECT r.id, r.user_id, r.camp_id, r.token_code, r.status
            FROM registrations r
            JOIN doctor_assignments da ON da.camp_id = r.camp_id AND da.doctor_id = %s
            WHERE r.id = %s
            """,
            (doctor_id, reg_id),
        )
        reg = cur.fetchone()
        if not reg:
            return jsonify({"error": "Patient token not found in your assigned camps."}), 404

        if reg["status"] == "completed":
            return jsonify({"error": "Consultation already recorded for this token."}), 400

        cur.execute(
            """
            INSERT INTO medical_records
            (patient_id, camp_id, doctor_id, registration_id, symptoms, diagnosis, prescription, notes)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                reg["user_id"],
                reg["camp_id"],
                doctor_id,
                reg["id"],
                symptoms,
                diagnosis,
                prescription,
                notes,
            ),
        )
        cur.execute("UPDATE registrations SET status='completed' WHERE id=%s", (reg["id"],))
        conn.commit()

    return (
        jsonify(
            {
                "message": f"Record saved for Token {reg['token_code']}.",
                "token_code": reg["token_code"],
            }
        ),
        201,
    )


# ---------- admin APIs ----------
@app.route("/api/admin/dashboard")
@login_required
@role_required("admin")
def api_admin_dashboard():
    with get_db_cursor(dictionary=True) as (_, cur):
        cur.execute(
            """
            SELECT id, name, email, role, status, is_blocked, created_at
            FROM users
            ORDER BY id ASC
            """
        )
        users = [
            {
                "id": u["id"],
                "name": u["name"],
                "email": u["email"],
                "role": u["role"],
                "status": u["status"],
                "blocked": bool(u["is_blocked"]),
                "created_at": _fmt_date(u["created_at"]),
            }
            for u in cur.fetchall()
        ]

        cur.execute(
            """
            SELECT c.*, u.name AS organizer_name, COUNT(r.id) AS booked
            FROM camps c
            LEFT JOIN users u ON u.id = c.organizer_id
            LEFT JOIN registrations r
              ON r.camp_id = c.id AND r.status IN ('registered', 'completed', 'approved', 'pending')
            GROUP BY c.id
            ORDER BY c.camp_date ASC, c.id ASC
            """
        )
        camp_rows = cur.fetchall()
        doc_map = _fetch_camp_doctors(cur, [c["id"] for c in camp_rows])
        camps = [_serialize_camp(c, doc_map.get(c["id"], [])) for c in camp_rows]

        cur.execute("SELECT COUNT(*) AS cnt FROM registrations")
        total_registrations = cur.fetchone()["cnt"]

    pending_organizers = [u for u in users if u["role"] == "organizer" and u["status"] == "pending"]
    doctors = [u for u in users if u["role"] == "doctor" and u["status"] == "approved" and not u["blocked"]]

    users_by_role = [
        {"label": role.capitalize(), "value": sum(1 for u in users if u["role"] == role)}
        for role in ("patient", "organizer", "doctor")
    ]
    registrations_by_camp = [{"label": c["camp_name"], "value": c["booked"]} for c in camps]

    return jsonify(
        {
            "user": _current_user(),
            "stats": {
                "total_users": len(users),
                "total_camps": len(camps),
                "total_registrations": total_registrations,
            },
            "users": users,
            "pending_organizers": pending_organizers,
            "camps": camps,
            "doctors": doctors,
            "analytics": {
                "users_by_role": users_by_role,
                "registrations_by_camp": registrations_by_camp,
            },
        }
    )


@app.route("/api/admin/users/<int:user_id>/block", methods=["PATCH"])
@login_required
@role_required("admin")
def api_admin_toggle_block(user_id):
    if user_id == session["user_id"]:
        return jsonify({"error": "You cannot block your own admin account."}), 400

    with get_db_cursor(dictionary=True) as (conn, cur):
        cur.execute("SELECT id, is_blocked FROM users WHERE id=%s", (user_id,))
        user = cur.fetchone()
        if not user:
            return jsonify({"error": "User not found."}), 404
        new_blocked = 0 if user["is_blocked"] else 1
        cur.execute("UPDATE users SET is_blocked=%s WHERE id=%s", (new_blocked, user_id))
        conn.commit()

    return jsonify({"id": user_id, "blocked": bool(new_blocked)})


@app.route("/api/admin/users/<int:user_id>/approval", methods=["PATCH"])
@login_required
@role_required("admin")
def api_admin_organizer_approval(user_id):
    data = request.get_json(silent=True) or {}
    status = data.get("status")
    if status not in ("approved", "rejected"):
        return jsonify({"error": "Status must be 'approved' or 'rejected'."}), 400

    with get_db_cursor(dictionary=True) as (conn, cur):
        cur.execute("SELECT id, role FROM users WHERE id=%s", (user_id,))
        user = cur.fetchone()
        if not user or user["role"] != "organizer":
            return jsonify({"error": "Organizer not found."}), 404
        cur.execute("UPDATE users SET status=%s WHERE id=%s", (status, user_id))
        conn.commit()

    return jsonify({"id": user_id, "status": status})


@app.route("/api/admin/users/<int:user_id>", methods=["DELETE"])
@login_required
@role_required("admin")
def api_admin_delete_user(user_id):
    if user_id == session["user_id"]:
        return jsonify({"error": "You cannot delete your own admin account."}), 400

    with get_db_cursor(dictionary=True) as (conn, cur):
        cur.execute("SELECT id FROM users WHERE id=%s", (user_id,))
        if not cur.fetchone():
            return jsonify({"error": "User not found."}), 404

        cur.execute("DELETE FROM feedback WHERE user_id=%s", (user_id,))
        cur.execute("DELETE FROM medical_records WHERE patient_id=%s", (user_id,))
        cur.execute("UPDATE medical_records SET doctor_id=NULL WHERE doctor_id=%s", (user_id,))
        cur.execute("DELETE FROM doctor_assignments WHERE doctor_id=%s", (user_id,))
        cur.execute("DELETE FROM registrations WHERE user_id=%s", (user_id,))
        cur.execute("UPDATE camps SET organizer_id=NULL WHERE organizer_id=%s", (user_id,))
        cur.execute("DELETE FROM users WHERE id=%s", (user_id,))
        conn.commit()

    return jsonify({"deleted": True})


@app.route("/api/admin/camps/<int:camp_id>/status", methods=["PATCH"])
@login_required
@role_required("admin")
def api_admin_camp_status(camp_id):
    data = request.get_json(silent=True) or {}
    status = data.get("status")
    if status not in ("pending", "approved", "completed", "cancelled"):
        return jsonify({"error": "Invalid camp status."}), 400

    with get_db_cursor(dictionary=False) as (conn, cur):
        cur.execute("UPDATE camps SET status=%s WHERE id=%s", (status, camp_id))
        if cur.rowcount == 0:
            cur.execute("SELECT id FROM camps WHERE id=%s", (camp_id,))
            if not cur.fetchone():
                return jsonify({"error": "Camp not found."}), 404
        conn.commit()

    return jsonify({"id": camp_id, "status": status})


@app.route("/api/admin/camps/<int:camp_id>/doctors", methods=["POST"])
@login_required
@role_required("admin")
def api_admin_assign_doctors(camp_id):
    data = request.get_json(silent=True) or {}
    doctor_ids = data.get("doctor_ids") or []

    with get_db_cursor(dictionary=False) as (conn, cur):
        cur.execute("SELECT id FROM camps WHERE id=%s", (camp_id,))
        if not cur.fetchone():
            return jsonify({"error": "Camp not found."}), 404
        cur.execute("DELETE FROM doctor_assignments WHERE camp_id=%s", (camp_id,))
        for doc_id in doctor_ids:
            try:
                cur.execute(
                    "INSERT IGNORE INTO doctor_assignments (doctor_id, camp_id) VALUES (%s, %s)",
                    (int(doc_id), camp_id),
                )
            except (TypeError, ValueError):
                continue
        conn.commit()

    return jsonify({"ok": True})


# ---------- health checks ----------
@app.route("/health")
def health():
    db_ok, db_status = check_db_health()
    return (
        jsonify({"status": "ok" if db_ok else "degraded", "database": db_status}),
        200 if db_ok else 503,
    )


@app.route("/test-db")
def test_db():
    db_ok, message = check_db_health()
    if db_ok:
        return "Health Camp Database Connected Successfully!", 200
    return f"Database connection failed: {message}", 503


# Safe non-crashing startup init so Gunicorn stays running even if DB is temporarily unreachable
try:
    init_db()
except Exception as startup_err:
    logger.error("Startup init_db encountered an error (will retry lazily on request): %s", startup_err)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug = False if PROD_MODE else os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug)
