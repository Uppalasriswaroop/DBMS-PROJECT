"""Authentication and user profile routes."""

import re
from flask import Blueprint, request, jsonify, g
import bcrypt
import mysql.connector
from db import get_db, serialize_row, mysql_error_response
from auth_utils import create_token, auth_required

auth_bp = Blueprint("auth", __name__, url_prefix="/api")
NAME_RE = re.compile(r"^[A-Za-z][A-Za-z .-]*$")


@auth_bp.post("/auth/register")
def register():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    user_type = (data.get("user_type") or "").strip().upper()
    name = (data.get("name") or "").strip()
    age_raw = data.get("age")
    try:
        age = int(age_raw) if age_raw not in (None, "") else None
    except (TypeError, ValueError):
        age = None
    college_name = (data.get("college_name") or "").strip()
    college_city = (data.get("college_city") or "").strip()

    # Vendor fields
    business_name = (data.get("business_name") or "").strip()
    vendor_type = (data.get("vendor_type") or "").strip().upper()
    vendor_city = (data.get("city") or "").strip()
    vendor_phone = (data.get("phone") or "").strip()

    if not email or not password or user_type not in ("STUDENT", "GENERAL", "VENDOR"):
        return jsonify({"error": "email, password, and user_type (STUDENT, GENERAL, or VENDOR) are required"}), 400

    if user_type in ("STUDENT", "GENERAL"):
        if not name or age is None:
            return jsonify({"error": "Valid name and integer age are required"}), 400
        if not NAME_RE.fullmatch(name):
            return jsonify({"error": "Name must contain only letters and spaces (no numbers)"}), 400
        if user_type == "STUDENT":
            if not (15 <= age <= 100):
                return jsonify({"error": "Student age must be between 15 and 100"}), 400
            if not college_name or not college_city:
                return jsonify({"error": "college_name and college_city are required for STUDENT accounts"}), 400
        elif not (18 <= age <= 120):
            return jsonify({"error": "General traveler age must be between 18 and 120"}), 400
    elif user_type == "VENDOR":
        if not business_name or vendor_type not in ("HOTEL_OWNER", "GUIDE", "BOTH") or not vendor_city or not (len(vendor_phone) == 10 and vendor_phone.isdigit()):
            return jsonify({"error": "business_name, vendor_type (HOTEL_OWNER, GUIDE, BOTH), city, and exact 10-digit phone are required"}), 400

    pw_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    try:
        with get_db("app") as conn:
            cur = conn.cursor()
            cur.execute(
                "INSERT INTO USER_AUTH (EMAIL_ID, PASSWORD_HASH, USER_TYPE) VALUES (%s, %s, %s)",
                (email, pw_hash, user_type),
            )
            if user_type == "STUDENT":
                cur.execute(
                    "INSERT INTO CUSTOMER_STUDENT (EMAIL_ID, NAME, AGE, COLLEGE_NAME, COLLEGE_CITY) VALUES (%s, %s, %s, %s, %s)",
                    (email, name, age, college_name, college_city),
                )
            elif user_type == "GENERAL":
                cur.execute(
                    "INSERT INTO CUSTOMER_GENERAL (EMAIL_ID, NAME, AGE) VALUES (%s, %s, %s)",
                    (email, name, age),
                )
            else:
                cur.execute(
                    "INSERT INTO VENDOR_PROFILE (EMAIL_ID, BUSINESS_NAME, VENDOR_TYPE, CITY, PHONE) VALUES (%s, %s, %s, %s, %s)",
                    (email, business_name, vendor_type, vendor_city, vendor_phone),
                )
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    token = create_token(email, user_type)
    return jsonify({"message": "Registration successful", "token": token, "user_type": user_type, "email": email}), 201


@auth_bp.post("/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "email and password are required"}), 400

    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                "SELECT EMAIL_ID, PASSWORD_HASH, USER_TYPE FROM USER_AUTH WHERE EMAIL_ID = %s",
                (email,),
            )
            user = cur.fetchone()
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    if not user or not bcrypt.checkpw(password.encode("utf-8"), user["PASSWORD_HASH"].encode("utf-8")):
        return jsonify({"error": "Invalid email or password"}), 401

    token = create_token(user["EMAIL_ID"], user["USER_TYPE"])
    return jsonify({
        "token": token,
        "email": user["EMAIL_ID"],
        "user_type": user["USER_TYPE"],
    }), 200


@auth_bp.get("/profile")
@auth_required
def get_profile():
    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            if g.user_role == "STUDENT":
                cur.execute(
                    """SELECT UA.EMAIL_ID, UA.USER_TYPE, UA.CREATED_AT,
                              CS.NAME, CS.AGE, CS.COLLEGE_NAME, CS.COLLEGE_CITY, CS.LOYAL_POINTS
                         FROM USER_AUTH UA
                         JOIN CUSTOMER_STUDENT CS ON UA.EMAIL_ID = CS.EMAIL_ID
                        WHERE UA.EMAIL_ID = %s""",
                    (g.user_email,),
                )
            elif g.user_role == "GENERAL":
                cur.execute(
                    """SELECT UA.EMAIL_ID, UA.USER_TYPE, UA.CREATED_AT,
                              CG.NAME, CG.AGE, CG.LOYAL_POINTS
                         FROM USER_AUTH UA
                         JOIN CUSTOMER_GENERAL CG ON UA.EMAIL_ID = CG.EMAIL_ID
                        WHERE UA.EMAIL_ID = %s""",
                    (g.user_email,),
                )
            elif g.user_role == "VENDOR":
                cur.execute(
                    """SELECT UA.EMAIL_ID, UA.USER_TYPE, UA.CREATED_AT,
                              VP.BUSINESS_NAME, VP.VENDOR_TYPE, VP.CITY, VP.PHONE
                         FROM USER_AUTH UA
                         JOIN VENDOR_PROFILE VP ON UA.EMAIL_ID = VP.EMAIL_ID
                        WHERE UA.EMAIL_ID = %s""",
                    (g.user_email,),
                )
            else:
                cur.execute(
                    "SELECT EMAIL_ID, USER_TYPE, CREATED_AT FROM USER_AUTH WHERE EMAIL_ID = %s",
                    (g.user_email,),
                )
            profile = cur.fetchone()
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    if not profile:
        return jsonify({"error": "Profile not found"}), 404
    return jsonify(serialize_row(profile)), 200


@auth_bp.put("/profile")
@auth_required
def update_profile():
    if g.user_role == "ADMIN":
        return jsonify({"error": "Admin accounts do not have a customer profile"}), 400

    data = request.get_json(silent=True) or {}

    if g.user_role == "VENDOR":
        business_name = (data.get("business_name") or "").strip()
        vendor_type = (data.get("vendor_type") or "").strip().upper()
        city = (data.get("city") or "").strip()
        phone = (data.get("phone") or "").strip()
        if not business_name or vendor_type not in ("HOTEL_OWNER", "GUIDE", "BOTH") or not city or not (len(phone) == 10 and phone.isdigit()):
            return jsonify({"error": "business_name, valid vendor_type, city, and exact 10-digit phone are required"}), 400
        try:
            with get_db("app") as conn:
                cur = conn.cursor()
                cur.execute(
                    "UPDATE VENDOR_PROFILE SET BUSINESS_NAME = %s, VENDOR_TYPE = %s, CITY = %s, PHONE = %s WHERE EMAIL_ID = %s",
                    (business_name, vendor_type, city, phone, g.user_email),
                )
                conn.commit()
        except mysql.connector.Error as err:
            return mysql_error_response(err)
        return jsonify({"message": "Vendor profile updated"}), 200

    name = (data.get("name") or "").strip()
    age_raw = data.get("age")
    try:
        age = int(age_raw) if age_raw not in (None, "") else None
    except (TypeError, ValueError):
        age = None
    college_name = (data.get("college_name") or "").strip()
    college_city = (data.get("college_city") or "").strip()

    if not name or age is None:
        return jsonify({"error": "Valid name and integer age are required"}), 400
    if not NAME_RE.fullmatch(name):
        return jsonify({"error": "Name must contain only letters and spaces (no numbers)"}), 400
    if g.user_role == "STUDENT" and not (15 <= age <= 100):
        return jsonify({"error": "Student age must be between 15 and 100"}), 400
    if g.user_role == "GENERAL" and not (18 <= age <= 120):
        return jsonify({"error": "General traveler age must be between 18 and 120"}), 400

    try:
        with get_db("app") as conn:
            cur = conn.cursor()
            if g.user_role == "STUDENT":
                if not college_name or not college_city:
                    return jsonify({"error": "college_name and college_city are required for STUDENT accounts"}), 400
                cur.execute(
                    "UPDATE CUSTOMER_STUDENT SET NAME = %s, AGE = %s, COLLEGE_NAME = %s, COLLEGE_CITY = %s WHERE EMAIL_ID = %s",
                    (name, age, college_name, college_city, g.user_email),
                )
            else:
                cur.execute(
                    "UPDATE CUSTOMER_GENERAL SET NAME = %s, AGE = %s WHERE EMAIL_ID = %s",
                    (name, age, g.user_email),
                )
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    return jsonify({"message": "Profile updated"}), 200
