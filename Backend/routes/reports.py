"""Student / traveler trip issue reporting routes."""

from flask import Blueprint, request, jsonify, g
import mysql.connector
from db import get_db, serialize_rows, mysql_error_response
from auth_utils import role_required

reports_bp = Blueprint("reports", __name__, url_prefix="/api/reports")

VALID_CATEGORIES = ("GUIDE", "RESTAURANT", "PACKAGE", "CUSTOMER", "OTHER")


@reports_bp.get("/my")
@role_required("STUDENT", "GENERAL", "VENDOR")
def list_my_reports():
    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """SELECT r.REPORT_ID, r.BOOKING_ID, r.PACKAGE_ID, r.REPORT_CATEGORY,
                          r.TARGET_NAME, r.REASON, r.STATUS, r.ADMIN_NOTES, r.CREATED_AT,
                          tp.FROM_CITY, tp.TO_CITY
                     FROM TRIP_REPORT r
                     LEFT JOIN TOUR_PACKAGE tp ON tp.PACKAGE_ID = r.PACKAGE_ID
                    WHERE r.USER_EMAIL = %s
                    ORDER BY r.CREATED_AT DESC, r.REPORT_ID DESC""",
                (g.user_email,),
            )
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200


@reports_bp.post("")
@role_required("STUDENT", "GENERAL", "VENDOR")
def create_report():
    data = request.get_json(silent=True) or {}
    category = (data.get("report_category") or ("CUSTOMER" if g.user_role == "VENDOR" else "")).strip().upper()
    target_name = (data.get("target_name") or "").strip() or None
    reason = (data.get("reason") or "").strip()
    booking_id = data.get("booking_id")
    package_id = data.get("package_id")

    if category not in VALID_CATEGORIES:
        return jsonify({"error": f"report_category must be one of {', '.join(VALID_CATEGORIES)}"}), 400
    if not reason:
        return jsonify({"error": "reason is required"}), 400
    if g.user_role == "VENDOR" and not target_name and booking_id in (None, ""):
        return jsonify({"error": "Customer email/name (target_name) or booking_id is required"}), 400

    try:
        booking_id_val = int(booking_id) if booking_id not in (None, "") else None
        package_id_val = int(package_id) if package_id not in (None, "") else None
    except (TypeError, ValueError):
        return jsonify({"error": "booking_id and package_id must be valid integers"}), 400

    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            if booking_id_val is not None:
                if g.user_role == "VENDOR":
                    cur.execute(
                        """SELECT B.BOOKING_ID, B.PACKAGE_ID, B.USER_EMAIL
                             FROM BOOKING B
                             JOIN TOUR_PACKAGE TP ON TP.PACKAGE_ID = B.PACKAGE_ID
                             LEFT JOIN GUIDE G ON G.PH_NO = TP.GUIDE_PH_NO AND G.NAME = TP.GUIDE_NAME
                             LEFT JOIN HOTEL H ON H.CITY = TP.HOTEL_CITY AND H.NAME = TP.HOTEL_NAME
                            WHERE B.BOOKING_ID = %s
                              AND (G.OWNER_EMAIL = %s OR H.OWNER_EMAIL = %s)""",
                        (booking_id_val, g.user_email, g.user_email),
                    )
                    booking_row = cur.fetchone()
                    if not booking_row:
                        return jsonify({"error": "Selected booking is not associated with your vendor services"}), 404
                    if package_id_val is None:
                        package_id_val = booking_row["PACKAGE_ID"]
                    if not target_name:
                        target_name = booking_row["USER_EMAIL"]
                else:
                    cur.execute(
                        "SELECT BOOKING_ID, PACKAGE_ID FROM BOOKING WHERE BOOKING_ID = %s AND USER_EMAIL = %s",
                        (booking_id_val, g.user_email),
                    )
                    booking_row = cur.fetchone()
                    if not booking_row:
                        return jsonify({"error": "Selected booking not found for your account"}), 404
                    if package_id_val is None:
                        package_id_val = booking_row["PACKAGE_ID"]

            cur.execute(
                """INSERT INTO TRIP_REPORT
                   (USER_EMAIL, BOOKING_ID, PACKAGE_ID, REPORT_CATEGORY, TARGET_NAME, REASON)
                   VALUES (%s, %s, %s, %s, %s, %s)""",
                (g.user_email, booking_id_val, package_id_val, category, target_name, reason),
            )
            report_id = cur.lastrowid
            conn.commit()
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    return jsonify({"message": "Report submitted to admin", "report_id": report_id}), 201
