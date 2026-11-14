"""Loyalty points balance and ledger routes."""

from flask import Blueprint, jsonify, g
import mysql.connector
from db import get_db, serialize_row, serialize_rows, mysql_error_response
from auth_utils import role_required

loyalty_bp = Blueprint("loyalty", __name__, url_prefix="/api/loyalty")


@loyalty_bp.get("/balance")
@role_required("STUDENT", "GENERAL")
def get_balance():
    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                "SELECT * FROM VW_USER_POINTS_BALANCE WHERE EMAIL_ID = %s",
                (g.user_email,),
            )
            row = cur.fetchone()
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    if not row:
        return jsonify({"EMAIL_ID": g.user_email, "CURRENT_POINTS": 0, "TOTAL_EARNED": 0, "TOTAL_REVERSED": 0}), 200
    return jsonify(serialize_row(row)), 200


@loyalty_bp.get("/ledger")
@role_required("STUDENT", "GENERAL")
def get_ledger():
    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(
                """SELECT LEDGER_ID, BOOKING_ID, POINTS_DELTA, REASON, CREATED_AT
                     FROM LOYALTY_LEDGER
                    WHERE USER_EMAIL = %s
                    ORDER BY CREATED_AT DESC, LEDGER_ID DESC""",
                (g.user_email,),
            )
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    return jsonify(serialize_rows(rows)), 200
