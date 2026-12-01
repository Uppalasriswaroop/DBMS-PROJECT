"""Admin management, audit log, and report view routes."""

import re
from flask import Blueprint, request, jsonify
import mysql.connector
from db import get_db, serialize_rows, mysql_error_response
from auth_utils import role_required

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")
NAME_RE = re.compile(r"^[A-Za-z][A-Za-z .-]*$")


# ----------------------------------------------------------------------------
# Catalog Management (uses 'admin' DB pool)
# ----------------------------------------------------------------------------
@admin_bp.post("/cities")
@role_required("ADMIN")
def add_city():
    data = request.get_json(silent=True) or {}
    from_city = (data.get("from_city") or "").strip()
    to_city = (data.get("to_city") or "").strip()
    if not from_city or not to_city:
        return jsonify({"error": "from_city and to_city are required"}), 400
    try:
        with get_db("admin") as conn:
            cur = conn.cursor()
            cur.execute("INSERT INTO CITY (FROM_CITY, TO_CITY) VALUES (%s, %s)", (from_city, to_city))
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": "Route added"}), 201


@admin_bp.post("/guides")
@role_required("ADMIN")
def add_guide():
    data = request.get_json(silent=True) or {}
    required = ("ph_no", "name", "email_id", "city", "cost", "guide_duration")
    if any(data.get(k) in (None, "") for k in required):
        return jsonify({"error": f"Required fields: {', '.join(required)}"}), 400
    ph_no = str(data["ph_no"]).strip()
    if not (len(ph_no) == 10 and ph_no.isdigit()):
        return jsonify({"error": "ph_no must be an exact 10-digit phone number"}), 400
    guide_name = str(data["name"]).strip()
    if not NAME_RE.fullmatch(guide_name):
        return jsonify({"error": "Guide name must contain only letters and spaces (no numbers)"}), 400
    try:
        with get_db("admin") as conn:
            cur = conn.cursor()
            cur.execute(
                """INSERT INTO GUIDE (PH_NO, NAME, EMAIL_ID, CITY, COST, GUIDE_DURATION)
                   VALUES (%s, %s, %s, %s, %s, %s)""",
                (
                    data["ph_no"].strip(),
                    data["name"].strip(),
                    data["email_id"].strip(),
                    data["city"].strip(),
                    int(data["cost"]),
                    int(data["guide_duration"]),
                ),
            )
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": "Guide added"}), 201


@admin_bp.post("/hotels")
@role_required("ADMIN")
def add_hotel():
    data = request.get_json(silent=True) or {}
    city = (data.get("city") or "").strip()
    name = (data.get("name") or "").strip()
    if not city or not name:
        return jsonify({"error": "city and name are required"}), 400
    try:
        with get_db("admin") as conn:
            cur = conn.cursor()
            cur.execute(
                "INSERT INTO HOTEL (CITY, NAME, REVIEW, LOYAL_POINTS) VALUES (%s, %s, %s, %s)",
                (city, name, data.get("review"), int(data.get("loyal_points", 0))),
            )
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": "Hotel added"}), 201


@admin_bp.post("/spots")
@role_required("ADMIN")
def add_spot():
    data = request.get_json(silent=True) or {}
    to_city = (data.get("to_city") or "").strip()
    spot_name = (data.get("spot_name") or "").strip()
    spot_cost = data.get("spot_cost")
    if not to_city or not spot_name or spot_cost is None:
        return jsonify({"error": "to_city, spot_name, and spot_cost are required"}), 400
    try:
        with get_db("admin") as conn:
            cur = conn.cursor()
            cur.execute(
                "INSERT INTO SPOTS (TO_CITY, SPOT_NAME, SPOT_COST, REVIEW) VALUES (%s, %s, %s, %s)",
                (to_city, spot_name, int(spot_cost), data.get("review")),
            )
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": "Spot added"}), 201


@admin_bp.post("/packages")
@role_required("ADMIN")
def create_package():
    data = request.get_json(silent=True) or {}
    required = (
        "from_city", "to_city", "transport_type_id",
        "guide_ph_no", "guide_name", "hotel_city", "hotel_name", "package_cost",
    )
    if any(data.get(k) in (None, "") for k in required):
        return jsonify({"error": f"Required fields: {', '.join(required)}"}), 400
    guide_ph_no = str(data["guide_ph_no"]).strip()
    if not (len(guide_ph_no) == 10 and guide_ph_no.isdigit()):
        return jsonify({"error": "guide_ph_no must be an exact 10-digit phone number"}), 400
    try:
        with get_db("admin") as conn:
            cur = conn.cursor()
            cur.execute(
                """INSERT INTO TOUR_PACKAGE
                   (FROM_CITY, TO_CITY, TRANSPORT_TYPE_ID, GUIDE_PH_NO, GUIDE_NAME, HOTEL_CITY, HOTEL_NAME, PACKAGE_COST)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
                (
                    data["from_city"].strip(),
                    data["to_city"].strip(),
                    int(data["transport_type_id"]),
                    data["guide_ph_no"].strip(),
                    data["guide_name"].strip(),
                    data["hotel_city"].strip(),
                    data["hotel_name"].strip(),
                    int(data["package_cost"]),
                ),
            )
            pkg_id = cur.lastrowid
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": "Tour package created", "package_id": pkg_id}), 201


@admin_bp.post("/departures")
@role_required("ADMIN")
def create_departure():
    data = request.get_json(silent=True) or {}
    package_id = data.get("package_id")
    departure_date = data.get("departure_date")
    total_seats = data.get("total_seats")
    if not package_id or not departure_date or not total_seats:
        return jsonify({"error": "package_id, departure_date (YYYY-MM-DD), and total_seats are required"}), 400
    try:
        with get_db("admin") as conn:
            cur = conn.cursor()
            cur.execute(
                """INSERT INTO PACKAGE_DEPARTURE
                   (PACKAGE_ID, DEPARTURE_DATE, TOTAL_SEATS, AVAILABLE_SEATS, STATUS)
                   VALUES (%s, %s, %s, %s, 'OPEN')""",
                (int(package_id), departure_date, int(total_seats), int(total_seats)),
            )
            dep_id = cur.lastrowid
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": "Departure created", "departure_id": dep_id}), 201


@admin_bp.get("/coupons")
@role_required("ADMIN")
def list_coupons():
    try:
        with get_db("admin") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """SELECT DISCOUNT_COUPON, DISCOUNT_PERCENTAGE, VALIDITY_DATE, STUDENT_ONLY
                     FROM DISCOUNT
                    ORDER BY VALIDITY_DATE DESC, DISCOUNT_COUPON ASC"""
            )
            rows = serialize_rows(cur.fetchall())
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(rows), 200


@admin_bp.post("/coupons")
@role_required("ADMIN")
def create_coupon():
    data = request.get_json(silent=True) or {}
    code = (data.get("discount_coupon") or "").strip().upper()
    pct = data.get("discount_percentage")
    validity_date = data.get("validity_date")
    student_only = bool(data.get("student_only", False))
    if not code or pct is None or not validity_date:
        return jsonify({"error": "discount_coupon, discount_percentage, and validity_date are required"}), 400
    try:
        with get_db("admin") as conn:
            cur = conn.cursor()
            cur.execute(
                """INSERT INTO DISCOUNT (DISCOUNT_COUPON, DISCOUNT_PERCENTAGE, VALIDITY_DATE, STUDENT_ONLY)
                   VALUES (%s, %s, %s, %s)""",
                (code, int(pct), validity_date, student_only),
            )
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": "Coupon created"}), 201


@admin_bp.put("/coupons/<string:coupon_code>")
@role_required("ADMIN")
def update_coupon(coupon_code: str):
    code = coupon_code.strip().upper()
    data = request.get_json(silent=True) or {}
    pct = data.get("discount_percentage")
    validity_date = data.get("validity_date")
    student_only = bool(data.get("student_only", False))
    if pct is None or not validity_date:
        return jsonify({"error": "discount_percentage and validity_date are required"}), 400
    try:
        with get_db("admin") as conn:
            cur = conn.cursor()
            cur.execute(
                """UPDATE DISCOUNT
                      SET DISCOUNT_PERCENTAGE = %s,
                          VALIDITY_DATE = %s,
                          STUDENT_ONLY = %s
                    WHERE DISCOUNT_COUPON = %s""",
                (int(pct), validity_date, student_only, code),
            )
            if cur.rowcount == 0:
                return jsonify({"error": f"Coupon '{code}' not found"}), 404
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": f"Coupon '{code}' updated"}), 200


@admin_bp.delete("/coupons/<string:coupon_code>")
@role_required("ADMIN")
def delete_coupon(coupon_code: str):
    code = coupon_code.strip().upper()
    try:
        with get_db("admin") as conn:
            cur = conn.cursor()
            cur.execute("DELETE FROM DISCOUNT WHERE DISCOUNT_COUPON = %s", (code,))
            if cur.rowcount == 0:
                return jsonify({"error": f"Coupon '{code}' not found"}), 404
            conn.commit()
    except mysql.connector.Error as err:
        if err.errno == 1451:
            return jsonify({"error": f"Cannot drop coupon '{code}' because it has been used in existing bookings"}), 409
        return mysql_error_response(err)
    return jsonify({"message": f"Coupon '{code}' dropped"}), 200


@admin_bp.post("/bookings/<int:booking_id>/complete")
@role_required("ADMIN")
def mark_booking_completed(booking_id: int):
    try:
        with get_db("admin") as conn:
            cur = conn.cursor()
            cur.execute(
                "UPDATE BOOKING SET BOOKING_STATUS = 'COMPLETED' WHERE BOOKING_ID = %s AND BOOKING_STATUS = 'CONFIRMED'",
                (booking_id,),
            )
            if cur.rowcount == 0:
                conn.rollback()
                return jsonify({"error": "Booking not found or not in CONFIRMED status"}), 404
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": f"Booking {booking_id} marked COMPLETED"}), 200


@admin_bp.post("/bookings/complete-past")
@role_required("ADMIN")
def complete_past_trips():
    try:
        with get_db("admin") as conn:
            cur = conn.cursor()
            result_args = cur.callproc("SP_COMPLETE_PAST_TRIPS", (0,))
            conn.commit()
            updated = result_args[0]
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"updated_count": updated}), 200


@admin_bp.get("/audit-logs")
@role_required("ADMIN")
def get_audit_logs():
    limit = request.args.get("limit", default=50, type=int)
    try:
        with get_db("admin") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """SELECT A.AUDIT_ID, A.TABLE_NAME, A.ACTION_TYPE, A.RECORD_KEY,
                          A.CHANGED_BY, A.DETAILS, A.CREATED_AT,
                          COALESCE(GB.NAME, GP.NAME, GG.NAME) AS GUIDE_NAME,
                          COALESCE(GB.PH_NO, GP.PH_NO, GG.PH_NO) AS GUIDE_PHONE,
                          COALESCE(GB.CITY, GP.CITY, GG.CITY) AS GUIDE_CITY,
                          COALESCE(GB.RATING, GP.RATING, GG.RATING) AS GUIDE_RATING
                     FROM AUDIT_LOG A
                     LEFT JOIN BOOKING B
                       ON A.TABLE_NAME = 'BOOKING'
                      AND A.RECORD_KEY REGEXP '^[0-9]+$'
                      AND B.BOOKING_ID = CAST(A.RECORD_KEY AS UNSIGNED)
                     LEFT JOIN TOUR_PACKAGE TPB
                       ON TPB.PACKAGE_ID = B.PACKAGE_ID
                     LEFT JOIN GUIDE GB
                       ON GB.PH_NO = TPB.GUIDE_PH_NO AND GB.NAME = TPB.GUIDE_NAME
                     LEFT JOIN TOUR_PACKAGE TPP
                       ON A.TABLE_NAME = 'TOUR_PACKAGE'
                      AND A.RECORD_KEY REGEXP '^[0-9]+$'
                      AND TPP.PACKAGE_ID = CAST(A.RECORD_KEY AS UNSIGNED)
                     LEFT JOIN GUIDE GP
                       ON GP.PH_NO = TPP.GUIDE_PH_NO AND GP.NAME = TPP.GUIDE_NAME
                     LEFT JOIN GUIDE GG
                       ON A.TABLE_NAME = 'GUIDE'
                      AND A.RECORD_KEY = CONCAT(GG.NAME, ' (', GG.PH_NO, ')')
                    ORDER BY A.CREATED_AT DESC, A.AUDIT_ID DESC
                    LIMIT %s""",
                (max(1, min(limit, 500)),),
            )
            rows = serialize_rows(cur.fetchall())
            for r in rows:
                if r.get("GUIDE_NAME"):
                    rating_val = float(r.get("GUIDE_RATING") or 0)
                    r["GUIDE_INFO"] = f"{r['GUIDE_NAME']} ({r['GUIDE_PHONE']} · {r['GUIDE_CITY']} · {rating_val:.2f}/5)"
                else:
                    r["GUIDE_INFO"] = ""
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(rows), 200



# ----------------------------------------------------------------------------
# Report Views (uses 'reports' read-only DB pool)
# ----------------------------------------------------------------------------
@admin_bp.get("/reports/top-guides")
@role_required("ADMIN")
def report_top_guides():
    try:
        with get_db("reports") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute("SELECT * FROM VW_REPORT_TOP_GUIDES")
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200



@admin_bp.get("/reports/monthly-revenue")
@role_required("ADMIN")
def report_monthly_revenue():
    try:
        with get_db("reports") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute("SELECT * FROM VW_REPORT_MONTHLY_REVENUE")
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200



@admin_bp.get("/reports/popular-routes")
@role_required("ADMIN")
def report_popular_routes():
    try:
        with get_db("reports") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute("SELECT * FROM VW_REPORT_POPULAR_ROUTES")
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200



@admin_bp.get("/trip-reports")
@role_required("ADMIN")
def list_trip_reports():
    try:
        with get_db("admin") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """SELECT r.REPORT_ID, r.USER_EMAIL, ua.USER_TYPE, r.BOOKING_ID, r.PACKAGE_ID,
                          r.REPORT_CATEGORY, r.TARGET_NAME, r.REASON, r.STATUS, r.ADMIN_NOTES, r.CREATED_AT,
                          tp.FROM_CITY, tp.TO_CITY
                     FROM TRIP_REPORT r
                     JOIN USER_AUTH ua ON ua.EMAIL_ID = r.USER_EMAIL
                     LEFT JOIN TOUR_PACKAGE tp ON tp.PACKAGE_ID = r.PACKAGE_ID
                    ORDER BY FIELD(r.STATUS, 'OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED'),
                             r.CREATED_AT DESC, r.REPORT_ID DESC"""
            )
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200



@admin_bp.post("/trip-reports/<int:report_id>/status")
@role_required("ADMIN")
def update_trip_report_status(report_id: int):
    data = request.get_json(silent=True) or {}
    status = (data.get("status") or "").strip().upper()
    admin_notes = (data.get("admin_notes") or "").strip() or None
    if status not in ("OPEN", "IN_REVIEW", "RESOLVED", "DISMISSED"):
        return jsonify({"error": "status must be OPEN, IN_REVIEW, RESOLVED, or DISMISSED"}), 400
    try:
        with get_db("admin") as conn:
            cur = conn.cursor()
            cur.execute(
                "UPDATE TRIP_REPORT SET STATUS = %s, ADMIN_NOTES = %s WHERE REPORT_ID = %s",
                (status, admin_notes, report_id),
            )
            if cur.rowcount == 0:
                conn.rollback()
                return jsonify({"error": "Trip report not found"}), 404
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify({"message": f"Report #{report_id} updated to {status}"}), 200


@admin_bp.get("/cancellations")
@role_required("ADMIN")
def list_cancellations():
    try:
        with get_db("admin") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """SELECT B.BOOKING_ID, B.USER_EMAIL, B.NUM_SEATS, B.TRAVEL_DATE,
                          B.FINAL_COST, B.REFUND_AMOUNT, B.CANCELLED_AT,
                          B.CANCELLED_BY, B.CANCELLATION_REASON,
                          TP.PACKAGE_ID, TP.FROM_CITY, TP.TO_CITY,
                          TP.HOTEL_NAME, TP.GUIDE_NAME, TP.GUIDE_PH_NO,
                          G.RATING AS GUIDE_RATING, G.VENDOR_CANCEL_COUNT AS GUIDE_VENDOR_CANCEL_COUNT
                     FROM BOOKING B
                     JOIN TOUR_PACKAGE TP ON TP.PACKAGE_ID = B.PACKAGE_ID
                     LEFT JOIN GUIDE G ON G.PH_NO = TP.GUIDE_PH_NO AND G.NAME = TP.GUIDE_NAME
                    WHERE B.BOOKING_STATUS = 'CANCELLED'
                    ORDER BY B.CANCELLED_AT DESC, B.BOOKING_ID DESC"""
            )
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200



@admin_bp.get("/users")
@role_required("ADMIN")
def list_customers_and_vendors():
    try:
        with get_db("admin") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """SELECT UA.EMAIL_ID, UA.CREATED_AT,
                          CS.NAME, CS.AGE, CS.COLLEGE_NAME, CS.COLLEGE_CITY, CS.LOYAL_POINTS,
                          (SELECT COUNT(*) FROM BOOKING B WHERE B.USER_EMAIL = UA.EMAIL_ID) AS TOTAL_BOOKINGS
                     FROM USER_AUTH UA
                     JOIN CUSTOMER_STUDENT CS ON CS.EMAIL_ID = UA.EMAIL_ID
                    ORDER BY UA.CREATED_AT DESC, UA.EMAIL_ID"""
            )
            students = cur.fetchall()

            cur.execute(
                """SELECT UA.EMAIL_ID, UA.CREATED_AT,
                          CG.NAME, CG.AGE, CG.LOYAL_POINTS,
                          (SELECT COUNT(*) FROM BOOKING B WHERE B.USER_EMAIL = UA.EMAIL_ID) AS TOTAL_BOOKINGS
                     FROM USER_AUTH UA
                     JOIN CUSTOMER_GENERAL CG ON CG.EMAIL_ID = UA.EMAIL_ID
                    ORDER BY UA.CREATED_AT DESC, UA.EMAIL_ID"""
            )
            generals = cur.fetchall()

            cur.execute(
                """SELECT UA.EMAIL_ID, UA.CREATED_AT,
                          VP.BUSINESS_NAME, VP.VENDOR_TYPE, VP.CITY, VP.PHONE
                     FROM USER_AUTH UA
                     JOIN VENDOR_PROFILE VP ON VP.EMAIL_ID = UA.EMAIL_ID
                    ORDER BY UA.CREATED_AT DESC, UA.EMAIL_ID"""
            )
            vendors = cur.fetchall()

            cur.execute(
                """SELECT OWNER_EMAIL, CITY, NAME, RATING, PRICE_PER_NIGHT, LOYAL_POINTS
                     FROM HOTEL
                    WHERE OWNER_EMAIL IS NOT NULL
                    ORDER BY CITY, NAME"""
            )
            vendor_hotels = cur.fetchall()

            cur.execute(
                """SELECT OWNER_EMAIL, PH_NO, NAME, CITY, RATING, COST, GUIDE_DURATION, VENDOR_CANCEL_COUNT
                     FROM GUIDE
                    WHERE OWNER_EMAIL IS NOT NULL
                    ORDER BY CITY, NAME"""
            )
            vendor_guides = cur.fetchall()

            hotels_by_owner = {}
            for h in serialize_rows(vendor_hotels):
                hotels_by_owner.setdefault(h["OWNER_EMAIL"], []).append(h)

            guides_by_owner = {}
            for g_row in serialize_rows(vendor_guides):
                guides_by_owner.setdefault(g_row["OWNER_EMAIL"], []).append(g_row)

            vendors_serialized = serialize_rows(vendors)
            for v in vendors_serialized:
                v_hotels = hotels_by_owner.get(v["EMAIL_ID"], [])
                v_guides = guides_by_owner.get(v["EMAIL_ID"], [])
                v["hotels"] = v_hotels
                v["guides"] = v_guides
                v["HOTEL_COUNT"] = len(v_hotels)
                v["GUIDE_COUNT"] = len(v_guides)
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    return jsonify({
        "students": serialize_rows(students),
        "generals": serialize_rows(generals),
        "vendors": vendors_serialized,
    }), 200


@admin_bp.get("/bookings")
@role_required("ADMIN")
def list_all_bookings():
    try:
        with get_db("admin") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """SELECT B.BOOKING_ID, B.USER_EMAIL, UA.USER_TYPE, B.PACKAGE_ID,
                          B.NUM_SEATS, B.BOOKING_DATE, B.TRAVEL_DATE,
                          B.HOTEL_CHECKIN, B.HOTEL_CHECKOUT, B.GUIDE_FROM_DATE, B.GUIDE_TO_DATE,
                          B.DISCOUNT_COUPON, B.POINTS_REDEEMED, B.FINAL_COST, B.REFUND_AMOUNT,
                          B.BOOKING_STATUS, B.CANCELLED_BY,
                          TP.FROM_CITY, TP.TO_CITY, TP.IS_CUSTOM, TP.HOTEL_NAME, TP.GUIDE_NAME,
                          TT.NAME AS TRANSPORT_METHOD
                     FROM BOOKING B
                     JOIN USER_AUTH UA ON UA.EMAIL_ID = B.USER_EMAIL
                     JOIN TOUR_PACKAGE TP ON TP.PACKAGE_ID = B.PACKAGE_ID
                     LEFT JOIN TRANSPORT_TYPE TT ON TT.ID = TP.TRANSPORT_TYPE_ID
                    ORDER BY B.BOOKING_DATE DESC, B.BOOKING_ID DESC"""
            )
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200
