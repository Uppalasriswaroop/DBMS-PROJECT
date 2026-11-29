"""Booking, simulated payment, cancellation, and coupon validation routes."""

from flask import Blueprint, request, jsonify, g
import mysql.connector
from db import get_db, serialize_row, serialize_rows, mysql_error_response
from auth_utils import role_required

bookings_bp = Blueprint("bookings", __name__, url_prefix="/api")


@bookings_bp.post("/bookings")
@role_required("STUDENT", "GENERAL")
def create_booking():
    data = request.get_json(silent=True) or {}
    try:
        departure_id = int(data.get("departure_id"))
        num_seats = int(data.get("num_seats", 1))
        redeem_points = int(data.get("redeem_points") or 0)
    except (TypeError, ValueError):
        return jsonify({"error": "departure_id, num_seats, and redeem_points must be valid integers"}), 400
    coupon = (data.get("discount_coupon") or "").strip().upper() or None
    payment_method = (data.get("payment_method") or "CARD").strip().upper()
    simulate_fail = bool(data.get("simulate_payment_fail", False))

    if departure_id <= 0:
        return jsonify({"error": "Valid integer departure_id is required"}), 400
    if not (1 <= num_seats <= 10):
        return jsonify({"error": "num_seats must be an integer between 1 and 10"}), 400
    if redeem_points < 0:
        return jsonify({"error": "redeem_points cannot be negative"}), 400
    if payment_method not in ("CARD", "UPI", "NETBANKING", "WALLET"):
        return jsonify({"error": "payment_method must be CARD, UPI, NETBANKING, or WALLET"}), 400

    try:
        with get_db("app") as conn:
            cur = conn.cursor()
            args = (
                g.user_email,
                departure_id,
                num_seats,
                coupon,
                redeem_points,
                payment_method,
                simulate_fail,
                0,   # OUT p_booking_id
                0,   # OUT p_final_cost
                "",  # OUT p_message
            )
            result_args = cur.callproc("SP_CREATE_BOOKING", args)
            booking_id = result_args[7]
            final_cost = result_args[8]
            message = result_args[9]
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    return jsonify({
        "booking_id": booking_id,
        "final_cost": final_cost,
        "message": message,
    }), 201


@bookings_bp.post("/bookings/custom")
@role_required("STUDENT", "GENERAL")
def create_custom_booking():
    data = request.get_json(silent=True) or {}
    to_city = (data.get("to_city") or "").strip()
    from_city = (data.get("from_city") or "").strip() or None
    transport_type_id = data.get("transport_type_id")
    try:
        transport_type_id = int(transport_type_id) if transport_type_id not in (None, "") else None
        num_seats = int(data.get("num_seats", 1))
        redeem_points = int(data.get("redeem_points") or 0)
    except (TypeError, ValueError):
        return jsonify({"error": "transport_type_id, num_seats, and redeem_points must be valid integers"}), 400

    guide_ph_no = (data.get("guide_ph_no") or "").strip() or None
    guide_name = (data.get("guide_name") or "").strip() or None
    hotel_name = (data.get("hotel_name") or "").strip() or None
    hotel_city = to_city if hotel_name else None

    travel_date = (data.get("travel_date") or "").strip() or None
    hotel_checkin = (data.get("hotel_checkin") or "").strip() or None
    hotel_checkout = (data.get("hotel_checkout") or "").strip() or None
    guide_from_date = (data.get("guide_from_date") or "").strip() or None
    guide_to_date = (data.get("guide_to_date") or "").strip() or None

    coupon = (data.get("discount_coupon") or "").strip().upper() or None
    payment_method = (data.get("payment_method") or "CARD").strip().upper()
    simulate_fail = bool(data.get("simulate_payment_fail", False))

    if not to_city:
        return jsonify({"error": "Destination city (to_city) is required"}), 400
    if not transport_type_id and not hotel_name and not guide_name:
        return jsonify({"error": "Select at least one option: Transport, Hotel, or Guide"}), 400
    if not (1 <= num_seats <= 10):
        return jsonify({"error": "num_seats must be an integer between 1 and 10"}), 400
    if redeem_points < 0:
        return jsonify({"error": "redeem_points cannot be negative"}), 400
    if payment_method not in ("CARD", "UPI", "NETBANKING", "WALLET"):
        return jsonify({"error": "payment_method must be CARD, UPI, NETBANKING, or WALLET"}), 400

    try:
        with get_db("app") as conn:
            cur = conn.cursor()
            args = (
                g.user_email,
                from_city,
                to_city,
                transport_type_id,
                guide_ph_no,
                guide_name,
                hotel_city,
                hotel_name,
                travel_date,
                hotel_checkin,
                hotel_checkout,
                guide_from_date,
                guide_to_date,
                num_seats,
                coupon,
                redeem_points,
                payment_method,
                simulate_fail,
                0,   # OUT p_package_id
                0,   # OUT p_booking_id
                0,   # OUT p_final_cost
                "",  # OUT p_message
            )
            result_args = cur.callproc("SP_CREATE_CUSTOM_BOOKING", args)
            package_id = result_args[18]
            booking_id = result_args[19]
            final_cost = result_args[20]
            message = result_args[21]
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    return jsonify({
        "package_id": package_id,
        "booking_id": booking_id,
        "final_cost": final_cost,
        "message": message,
    }), 201


@bookings_bp.get("/bookings/my")
@role_required("STUDENT", "GENERAL")
def my_bookings():
    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """SELECT B.BOOKING_ID, B.PACKAGE_ID, B.DEPARTURE_ID, B.NUM_SEATS,
                          B.BOOKING_DATE, B.TRAVEL_DATE, B.HOTEL_CHECKIN, B.HOTEL_CHECKOUT,
                          B.GUIDE_FROM_DATE, B.GUIDE_TO_DATE, B.DISCOUNT_COUPON,
                          B.POINTS_REDEEMED, B.FINAL_COST, B.REFUND_AMOUNT, B.CANCELLED_AT, B.BOOKING_STATUS,
                          TP.FROM_CITY, TP.TO_CITY, TP.IS_CUSTOM,
                          TT.NAME AS TRANSPORT_METHOD,
                          TP.GUIDE_NAME, TP.HOTEL_NAME,
                          P.PAYMENT_METHOD, P.PAYMENT_STATUS, P.TRANSACTION_REF
                     FROM BOOKING B
                     JOIN TOUR_PACKAGE   TP ON B.PACKAGE_ID = TP.PACKAGE_ID
                     LEFT JOIN TRANSPORT_TYPE TT ON TP.TRANSPORT_TYPE_ID = TT.ID
                     LEFT JOIN PAYMENT   P  ON B.BOOKING_ID = P.BOOKING_ID
                    WHERE B.USER_EMAIL = %s
                    ORDER BY B.BOOKING_DATE DESC""",
                (g.user_email,),
            )
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    return jsonify(serialize_rows(rows)), 200


@bookings_bp.post("/bookings/<int:booking_id>/cancel")
@role_required("STUDENT", "GENERAL")
def cancel_booking(booking_id: int):
    try:
        with get_db("app") as conn:
            cur = conn.cursor()
            args = (booking_id, g.user_email, 0, "")
            result_args = cur.callproc("SP_CANCEL_BOOKING", args)
            refund_amount = result_args[2]
            message = result_args[3]
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    return jsonify({
        "booking_id": booking_id,
        "refund_amount": refund_amount,
        "message": message,
    }), 200


@bookings_bp.post("/coupons/validate")
@role_required("STUDENT", "GENERAL")
def validate_coupon():
    data = request.get_json(silent=True) or {}
    code = (data.get("discount_coupon") or "").strip().upper()
    if not code:
        return jsonify({"error": "discount_coupon is required"}), 400

    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """SELECT DISCOUNT_COUPON, DISCOUNT_PERCENTAGE, VALIDITY_DATE, STUDENT_ONLY,
                          (VALIDITY_DATE >= CURDATE()) AS IS_VALID_DATE
                     FROM DISCOUNT
                    WHERE DISCOUNT_COUPON = %s""",
                (code,),
            )
            coupon = cur.fetchone()
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    if not coupon:
        return jsonify({"valid": False, "error": "Invalid discount coupon"}), 404
    if not coupon["IS_VALID_DATE"]:
        return jsonify({"valid": False, "error": "Discount coupon has expired"}), 400
    if coupon["STUDENT_ONLY"] and g.user_role != "STUDENT":
        return jsonify({"valid": False, "error": "This coupon is restricted to student accounts"}), 403

    return jsonify({
        "valid": True,
        "coupon": serialize_row(coupon),
    }), 200
