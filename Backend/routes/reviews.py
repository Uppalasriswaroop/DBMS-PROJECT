"""Guide, hotel, and spot review routes (gated by completed-trip SQL triggers)."""

from flask import Blueprint, request, jsonify, g
import mysql.connector
from db import get_db, serialize_rows, mysql_error_response
from auth_utils import role_required

reviews_bp = Blueprint("reviews", __name__, url_prefix="/api/reviews")


def _validate_review_payload(data: dict):
    review = (data.get("review") or "").strip()
    rating = data.get("rating")
    if not review:
        return None, None, (jsonify({"error": "review text is required"}), 400)
    if not isinstance(rating, int) or not (1 <= rating <= 5):
        return None, None, (jsonify({"error": "rating must be an integer between 1 and 5"}), 400)
    return review, rating, None


@reviews_bp.get("/guide")
def list_guide_reviews():
    ph_no = (request.args.get("ph_no") or "").strip()
    name = (request.args.get("name") or "").strip()
    if not ph_no or not name:
        return jsonify({"error": "ph_no and name query params are required"}), 400

    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """SELECT EMAIL_ID, REVIEW, RATING, CREATED_AT
                     FROM GUIDE_REVIEW
                    WHERE PH_NO = %s AND GUIDE_NAME = %s
                    ORDER BY CREATED_AT DESC""",
                (ph_no, name),
            )
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200


@reviews_bp.post("/guide")
@role_required("STUDENT", "GENERAL")
def add_guide_review():
    data = request.get_json(silent=True) or {}
    ph_no = (data.get("ph_no") or "").strip()
    guide_name = (data.get("guide_name") or "").strip()
    review, rating, err_resp = _validate_review_payload(data)
    if err_resp:
        return err_resp
    if not ph_no or not guide_name:
        return jsonify({"error": "ph_no and guide_name are required"}), 400

    try:
        with get_db("app") as conn:
            cur = conn.cursor()
            cur.execute(
                """INSERT INTO GUIDE_REVIEW (PH_NO, GUIDE_NAME, EMAIL_ID, REVIEW, RATING)
                   VALUES (%s, %s, %s, %s, %s)""",
                (ph_no, guide_name, g.user_email, review, rating),
            )
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": "Guide review submitted"}), 201


@reviews_bp.get("/hotel")
def list_hotel_reviews():
    city = (request.args.get("city") or "").strip()
    name = (request.args.get("name") or "").strip()
    if not city or not name:
        return jsonify({"error": "city and name query params are required"}), 400

    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """SELECT EMAIL_ID, REVIEW, RATING, CREATED_AT
                     FROM HOTEL_REVIEW
                    WHERE CITY = %s AND NAME = %s
                    ORDER BY CREATED_AT DESC""",
                (city, name),
            )
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200


@reviews_bp.post("/hotel")
@role_required("STUDENT", "GENERAL")
def add_hotel_review():
    data = request.get_json(silent=True) or {}
    city = (data.get("city") or "").strip()
    name = (data.get("name") or "").strip()
    review, rating, err_resp = _validate_review_payload(data)
    if err_resp:
        return err_resp
    if not city or not name:
        return jsonify({"error": "city and name are required"}), 400

    try:
        with get_db("app") as conn:
            cur = conn.cursor()
            cur.execute(
                """INSERT INTO HOTEL_REVIEW (CITY, NAME, EMAIL_ID, REVIEW, RATING)
                   VALUES (%s, %s, %s, %s, %s)""",
                (city, name, g.user_email, review, rating),
            )
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": "Hotel review submitted"}), 201


@reviews_bp.get("/spot")
def list_spot_reviews():
    to_city = (request.args.get("to_city") or "").strip()
    spot_name = (request.args.get("spot_name") or "").strip()
    if not to_city or not spot_name:
        return jsonify({"error": "to_city and spot_name query params are required"}), 400

    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """SELECT EMAIL_ID, REVIEW, RATING, IS_SENIOR_REVIEW, STUDENT_BATCH, CREATED_AT
                     FROM SPOT_REVIEW
                    WHERE TO_CITY = %s AND SPOT_NAME = %s
                    ORDER BY CREATED_AT DESC""",
                (to_city, spot_name),
            )
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200


@reviews_bp.post("/spot")
@role_required("STUDENT", "GENERAL")
def add_spot_review():
    data = request.get_json(silent=True) or {}
    to_city = (data.get("to_city") or "").strip()
    spot_name = (data.get("spot_name") or "").strip()
    student_batch = (data.get("student_batch") or "").strip() or None
    is_senior = g.user_role == "STUDENT"
    review, rating, err_resp = _validate_review_payload(data)
    if err_resp:
        return err_resp
    if not to_city or not spot_name:
        return jsonify({"error": "to_city and spot_name are required"}), 400

    try:
        with get_db("app") as conn:
            cur = conn.cursor()
            cur.execute(
                """INSERT INTO SPOT_REVIEW (TO_CITY, SPOT_NAME, EMAIL_ID, REVIEW, RATING, IS_SENIOR_REVIEW, STUDENT_BATCH)
                   VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                (to_city, spot_name, g.user_email, review, rating, is_senior, student_batch),
            )
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": "Spot review submitted"}), 201
