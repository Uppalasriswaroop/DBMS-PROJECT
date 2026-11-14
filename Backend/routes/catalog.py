"""Catalog routes: package search (VW_PACKAGE_DETAILS), departures, spots, cities, transports."""

from flask import Blueprint, request, jsonify
import mysql.connector
from db import get_db, serialize_row, serialize_rows, mysql_error_response

catalog_bp = Blueprint("catalog", __name__, url_prefix="/api")


@catalog_bp.get("/packages")
def search_packages():
    from_city = (request.args.get("from_city") or "").strip()
    to_city = (request.args.get("to_city") or "").strip()
    transport = (request.args.get("transport") or "").strip().upper()
    max_cost = request.args.get("max_cost", type=int)
    min_rating = request.args.get("min_rating", type=float)
    sort_by = (request.args.get("sort") or "popularity").strip().lower()

    clauses = ["1=1"]
    params = []

    if from_city:
        clauses.append("LOWER(V.FROM_CITY) LIKE %s")
        params.append(f"%{from_city.lower()}%")
    if to_city:
        clauses.append("LOWER(V.TO_CITY) LIKE %s")
        params.append(f"%{to_city.lower()}%")
    if transport:
        clauses.append("V.TRANSPORT_METHOD = %s")
        params.append(transport)
    if max_cost is not None:
        clauses.append("V.PACKAGE_COST <= %s")
        params.append(max_cost)
    if min_rating is not None:
        clauses.append("(V.GUIDE_RATING >= %s OR V.HOTEL_RATING >= %s)")
        params.extend([min_rating, min_rating])

    order_map = {
        "popularity": "BOOKING_COUNT DESC, (V.GUIDE_RATING + V.HOTEL_RATING) DESC, V.PACKAGE_COST ASC",
        "cost_asc": "V.PACKAGE_COST ASC",
        "cost_desc": "V.PACKAGE_COST DESC",
        "rating": "(V.GUIDE_RATING + V.HOTEL_RATING) DESC, BOOKING_COUNT DESC, V.PACKAGE_COST ASC",
    }
    order_clause = order_map.get(sort_by, order_map["popularity"])

    query = f"""
        SELECT V.*, COALESCE(BC.BOOKING_COUNT, 0) AS BOOKING_COUNT
          FROM VW_PACKAGE_DETAILS V
          LEFT JOIN (
              SELECT PACKAGE_ID, COUNT(*) AS BOOKING_COUNT
                FROM BOOKING
               WHERE BOOKING_STATUS IN ('CONFIRMED', 'COMPLETED')
               GROUP BY PACKAGE_ID
          ) BC ON V.PACKAGE_ID = BC.PACKAGE_ID
         WHERE {' AND '.join(clauses)}
         ORDER BY CASE WHEN LOWER(V.FROM_CITY) = 'jabalpur' THEN 0 ELSE 1 END ASC, {order_clause}
    """

    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute(query, tuple(params))
            packages = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    return jsonify(serialize_rows(packages)), 200


@catalog_bp.get("/packages/<int:package_id>")
def get_package_detail(package_id: int):
    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute("SELECT * FROM VW_PACKAGE_DETAILS WHERE PACKAGE_ID = %s", (package_id,))
            pkg = cur.fetchone()
            if not pkg:
                return jsonify({"error": "Package not found"}), 404

            cur.execute(
                """SELECT DEPARTURE_ID, DEPARTURE_DATE, TOTAL_SEATS, AVAILABLE_SEATS, STATUS
                     FROM PACKAGE_DEPARTURE
                    WHERE PACKAGE_ID = %s AND DEPARTURE_DATE >= CURDATE()
                    ORDER BY DEPARTURE_DATE ASC""",
                (package_id,),
            )
            departures = cur.fetchall()

            cur.execute(
                "SELECT TO_CITY, SPOT_NAME, SPOT_COST, REVIEW, RATING FROM SPOTS WHERE TO_CITY = %s",
                (pkg["TO_CITY"],),
            )
            spots = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)

    result = serialize_row(pkg)
    result["departures"] = serialize_rows(departures)
    result["spots"] = serialize_rows(spots)
    return jsonify(result), 200


@catalog_bp.get("/cities")
def list_cities():
    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute("SELECT FROM_CITY, TO_CITY FROM CITY ORDER BY FROM_CITY, TO_CITY")
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200


@catalog_bp.get("/transports")
def list_transports():
    from_city = (request.args.get("from_city") or "").strip()
    to_city = (request.args.get("to_city") or "").strip()
    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            rows = []
            if from_city and to_city:
                cur.execute(
                    """SELECT TT.ID, TT.NAME, TT.BASE_COST
                         FROM ROUTE_TRANSPORT RT
                         JOIN TRANSPORT_TYPE TT ON RT.TRANSPORT_TYPE_ID = TT.ID
                        WHERE LOWER(RT.FROM_CITY) = %s AND LOWER(RT.TO_CITY) = %s
                        ORDER BY TT.ID""",
                    (from_city.lower(), to_city.lower()),
                )
                rows = cur.fetchall()
            elif to_city:
                cur.execute(
                    """SELECT DISTINCT TT.ID, TT.NAME, TT.BASE_COST
                         FROM ROUTE_TRANSPORT RT
                         JOIN TRANSPORT_TYPE TT ON RT.TRANSPORT_TYPE_ID = TT.ID
                        WHERE LOWER(RT.TO_CITY) = %s
                        ORDER BY TT.ID""",
                    (to_city.lower(),),
                )
                rows = cur.fetchall()
            if not rows:
                cur.execute("SELECT ID, NAME, BASE_COST FROM TRANSPORT_TYPE ORDER BY ID")
                rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200


@catalog_bp.get("/hotels")
def list_hotels():
    city = (request.args.get("city") or "").strip()
    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            if city:
                cur.execute(
                    "SELECT CITY, NAME, RATING, REVIEW, PRICE_PER_NIGHT, LOYAL_POINTS FROM HOTEL WHERE LOWER(CITY) = %s ORDER BY RATING DESC",
                    (city.lower(),),
                )
            else:
                cur.execute("SELECT CITY, NAME, RATING, REVIEW, PRICE_PER_NIGHT, LOYAL_POINTS FROM HOTEL ORDER BY CITY, RATING DESC")
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200


@catalog_bp.get("/guides")
def list_guides():
    city = (request.args.get("city") or "").strip()
    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            if city:
                cur.execute(
                    "SELECT PH_NO, NAME, RATING, EMAIL_ID, CITY, COST, GUIDE_DURATION FROM GUIDE WHERE LOWER(CITY) = %s ORDER BY RATING DESC",
                    (city.lower(),),
                )
            else:
                cur.execute("SELECT PH_NO, NAME, RATING, EMAIL_ID, CITY, COST, GUIDE_DURATION FROM GUIDE ORDER BY CITY, RATING DESC")
            rows = cur.fetchall()
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(rows)), 200


@catalog_bp.get("/spots/hidden-gems")
def list_hidden_gems():
    city = (request.args.get("city") or "").strip()
    try:
        with get_db("app") as conn:
            cur = conn.cursor(dictionary=True)
            if city:
                cur.execute(
                    """SELECT TO_CITY, SPOT_NAME, SPOT_COST, REVIEW, RATING, IS_LESS_TRAVELLED,
                              (SELECT TP.PACKAGE_ID FROM TOUR_PACKAGE TP
                                WHERE TP.TO_CITY = SPOTS.TO_CITY AND TP.IS_CUSTOM = FALSE
                                ORDER BY TP.PACKAGE_ID LIMIT 1) AS PACKAGE_ID
                         FROM SPOTS
                        WHERE IS_LESS_TRAVELLED = TRUE AND LOWER(TO_CITY) LIKE %s
                        ORDER BY RATING DESC""",
                    (f"%{city.lower()}%",),
                )
            else:
                cur.execute(
                    """SELECT TO_CITY, SPOT_NAME, SPOT_COST, REVIEW, RATING, IS_LESS_TRAVELLED,
                              (SELECT TP.PACKAGE_ID FROM TOUR_PACKAGE TP
                                WHERE TP.TO_CITY = SPOTS.TO_CITY AND TP.IS_CUSTOM = FALSE
                                ORDER BY TP.PACKAGE_ID LIMIT 1) AS PACKAGE_ID
                         FROM SPOTS
                        WHERE IS_LESS_TRAVELLED = TRUE
                        ORDER BY TO_CITY, RATING DESC"""
                )
            spots = cur.fetchall()

            for s in spots:
                cur.execute(
                    """SELECT SR.EMAIL_ID, SR.REVIEW, SR.RATING, SR.IS_SENIOR_REVIEW, SR.STUDENT_BATCH, SR.CREATED_AT
                         FROM SPOT_REVIEW SR
                         JOIN USER_AUTH UA ON SR.EMAIL_ID = UA.EMAIL_ID
                        WHERE SR.TO_CITY = %s AND SR.SPOT_NAME = %s
                          AND (SR.IS_SENIOR_REVIEW = TRUE OR UA.USER_TYPE = 'STUDENT')
                        ORDER BY SR.CREATED_AT DESC""",
                    (s["TO_CITY"], s["SPOT_NAME"]),
                )
                s["senior_reviews"] = serialize_rows(cur.fetchall())
    except mysql.connector.Error as err:
        return mysql_error_response(err)
    return jsonify(serialize_rows(spots)), 200
