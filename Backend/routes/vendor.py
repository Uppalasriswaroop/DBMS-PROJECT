"""Vendor portal routes: business profile, hotel owner listings, and guide registrations."""

import re
from flask import Blueprint, request, jsonify, g
import mysql.connector
from db import get_db, serialize_row, serialize_rows, mysql_error_response
from auth_utils import role_required

vendor_bp = Blueprint("vendor", __name__, url_prefix="/api/vendor")
NAME_RE = re.compile(r"^[A-Za-z][A-Za-z .-]*$")


@vendor_bp.get("/listings")
@role_required("VENDOR")
def get_vendor_listings():
    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                "SELECT EMAIL_ID, BUSINESS_NAME, VENDOR_TYPE, CITY, PHONE, CREATED_AT FROM VENDOR_PROFILE WHERE EMAIL_ID = %s",
                (g.user_email,),
            )
            profile = cur.fetchone()
            if not profile:
                return jsonify({"error": "Vendor profile not found"}), 404

            cur.execute(
                "SELECT CITY, NAME, RATING, REVIEW, PRICE_PER_NIGHT, LOYAL_POINTS FROM HOTEL WHERE OWNER_EMAIL = %s",
                (g.user_email,),
            )
            hotels = cur.fetchall()

            cur.execute(
                "SELECT PH_NO, NAME, RATING, EMAIL_ID, CITY, COST, GUIDE_DURATION, VENDOR_CANCEL_COUNT FROM GUIDE WHERE OWNER_EMAIL = %s",
                (g.user_email,),
            )
            guides = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    return jsonify({
        "profile": serialize_row(profile),
        "hotels": serialize_rows(hotels),
        "guides": serialize_rows(guides),
    }), 200


@vendor_bp.post("/hotels")
@role_required("VENDOR")
def add_vendor_hotel():
    data = request.get_json(silent=True) or {}
    city = (data.get("city") or "").strip()
    name = (data.get("name") or "").strip()
    price_per_night = data.get("price_per_night")
    review = (data.get("review") or "").strip() or None
    loyal_points = int(data.get("loyal_points", 10))

    if not city or not name or price_per_night is None:
        return jsonify({"error": "city, name, and price_per_night are required"}), 400

    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute("SELECT VENDOR_TYPE FROM VENDOR_PROFILE WHERE EMAIL_ID = %s", (g.user_email,))
            vp = cur.fetchone()
            if not vp or vp["VENDOR_TYPE"] not in ("HOTEL_OWNER", "BOTH"):
                return jsonify({"error": "Your vendor account is not registered as a Hotel Owner"}), 403

            cur.execute(
                """INSERT INTO HOTEL (CITY, NAME, REVIEW, PRICE_PER_NIGHT, LOYAL_POINTS, OWNER_EMAIL)
                   VALUES (%s, %s, %s, %s, %s, %s)""",
                (city, name, review, int(price_per_night), loyal_points, g.user_email),
            )
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    return jsonify({"message": "Hotel added to catalog"}), 201


@vendor_bp.post("/guides")
@role_required("VENDOR")
def add_vendor_guide():
    data = request.get_json(silent=True) or {}
    ph_no = (data.get("ph_no") or "").strip()
    name = (data.get("name") or "").strip()
    email_id = (data.get("email_id") or g.user_email).strip()
    city = (data.get("city") or "").strip()
    cost = data.get("cost")
    guide_duration = data.get("guide_duration")

    if not ph_no or not name or not city or cost is None or guide_duration is None:
        return jsonify({"error": "ph_no, name, city, cost, and guide_duration are required"}), 400
    if not (len(ph_no) == 10 and ph_no.isdigit()):
        return jsonify({"error": "ph_no must be an exact 10-digit phone number"}), 400
    if not NAME_RE.fullmatch(name):
        return jsonify({"error": "Guide name must contain only letters and spaces (no numbers)"}), 400

    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute("SELECT VENDOR_TYPE FROM VENDOR_PROFILE WHERE EMAIL_ID = %s", (g.user_email,))
            vp = cur.fetchone()
            if not vp or vp["VENDOR_TYPE"] not in ("GUIDE", "BOTH"):
                return jsonify({"error": "Your vendor account is not registered as a Guide"}), 403

            cur.execute(
                """INSERT INTO GUIDE (PH_NO, NAME, EMAIL_ID, OWNER_EMAIL, CITY, COST, GUIDE_DURATION)
                   VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                (ph_no, name, email_id, g.user_email, city, int(cost), int(guide_duration)),
            )
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    return jsonify({"message": "Guide registered in catalog"}), 201


@vendor_bp.post("/hotels/cost")
@role_required("VENDOR")
def update_vendor_hotel_cost():
    data = request.get_json(silent=True) or {}
    city = (data.get("city") or "").strip()
    name = (data.get("name") or "").strip()
    price = data.get("price_per_night")
    if not city or not name or price is None:
        return jsonify({"error": "city, name, and price_per_night are required"}), 400
    try:
        price_val = int(price)
        if price_val <= 0:
            return jsonify({"error": "price_per_night must be greater than 0"}), 400
        with get_db("app") as conn:
            cur = conn.cursor()
            cur.execute(
                "UPDATE HOTEL SET PRICE_PER_NIGHT = %s WHERE CITY = %s AND NAME = %s AND OWNER_EMAIL = %s",
                (price_val, city, name, g.user_email),
            )
            if cur.rowcount == 0:
                conn.rollback()
                return jsonify({"error": "Hotel not found or not owned by your account"}), 404
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": f"Updated {name} price to ₹{price_val}/night"}), 200


@vendor_bp.post("/guides/cost")
@role_required("VENDOR")
def update_vendor_guide_cost():
    data = request.get_json(silent=True) or {}
    ph_no = (data.get("ph_no") or "").strip()
    name = (data.get("name") or "").strip()
    cost = data.get("cost")
    guide_duration = data.get("guide_duration")
    if not ph_no or not name or cost is None:
        return jsonify({"error": "ph_no, name, and cost are required"}), 400
    try:
        cost_val = int(cost)
        if cost_val < 0:
            return jsonify({"error": "cost must be >= 0"}), 400
        dur_val = int(guide_duration) if guide_duration not in (None, "") else None
        with get_db("app") as conn:
            cur = conn.cursor()
            if dur_val is not None:
                cur.execute(
                    "UPDATE GUIDE SET COST = %s, GUIDE_DURATION = %s WHERE PH_NO = %s AND NAME = %s AND OWNER_EMAIL = %s",
                    (cost_val, dur_val, ph_no, name, g.user_email),
                )
            else:
                cur.execute(
                    "UPDATE GUIDE SET COST = %s WHERE PH_NO = %s AND NAME = %s AND OWNER_EMAIL = %s",
                    (cost_val, ph_no, name, g.user_email),
                )
            if cur.rowcount == 0:
                conn.rollback()
                return jsonify({"error": "Guide not found or not owned by your account"}), 404
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": f"Updated {name} cost to ₹{cost_val}"}), 200


@vendor_bp.get("/bookings")
@role_required("VENDOR")
def list_vendor_bookings():
    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """SELECT B.BOOKING_ID, B.USER_EMAIL, B.NUM_SEATS, B.TRAVEL_DATE,
                          B.HOTEL_CHECKIN, B.HOTEL_CHECKOUT, B.GUIDE_FROM_DATE, B.GUIDE_TO_DATE,
                          B.FINAL_COST, B.REFUND_AMOUNT, B.BOOKING_STATUS,
                          B.CANCELLED_BY, B.CANCELLATION_REASON, B.CANCELLED_AT, B.BOOKING_DATE,
                          TP.PACKAGE_ID, TP.FROM_CITY, TP.TO_CITY, TP.IS_CUSTOM,
                          TP.HOTEL_CITY, TP.HOTEL_NAME, TP.GUIDE_PH_NO, TP.GUIDE_NAME,
                          G.RATING AS GUIDE_RATING, G.VENDOR_CANCEL_COUNT AS GUIDE_VENDOR_CANCEL_COUNT,
                          (G.OWNER_EMAIL = %s) AS OWNS_GUIDE,
                          (H.OWNER_EMAIL = %s) AS OWNS_HOTEL
                     FROM BOOKING B
                     JOIN TOUR_PACKAGE TP ON TP.PACKAGE_ID = B.PACKAGE_ID
                     LEFT JOIN GUIDE G ON G.PH_NO = TP.GUIDE_PH_NO AND G.NAME = TP.GUIDE_NAME
                     LEFT JOIN HOTEL H ON H.CITY = TP.HOTEL_CITY AND H.NAME = TP.HOTEL_NAME
                    WHERE G.OWNER_EMAIL = %s OR H.OWNER_EMAIL = %s
                    ORDER BY FIELD(B.BOOKING_STATUS, 'CONFIRMED', 'PENDING', 'COMPLETED', 'CANCELLED'),
                             B.TRAVEL_DATE ASC, B.BOOKING_ID DESC""",
                (g.user_email, g.user_email, g.user_email, g.user_email),
            )
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200


@vendor_bp.post("/bookings/<int:booking_id>/cancel")
@role_required("VENDOR")
def cancel_vendor_booking(booking_id: int):
    data = request.get_json(silent=True) or {}
    reason = (data.get("reason") or "").strip()
    if not reason:
        return jsonify({"error": "Cancellation reason is required"}), 400
    try:
        with get_db("app") as conn:
            cur = conn.cursor()
            result_args = cur.callproc("SP_VENDOR_CANCEL_BOOKING", (booking_id, g.user_email, reason, ""))
            message = result_args[3]
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": message}), 200
