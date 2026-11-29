"""Database connection pools and MySQL error translation helpers."""

from contextlib import contextmanager
from flask import jsonify
import mysql.connector
from mysql.connector import pooling
from config import Config

_pools = {}


def _get_pool(role: str) -> pooling.MySQLConnectionPool:
    if role not in Config.DB_POOLS:
        raise ValueError(f"Unknown DB role: {role}")
    if role not in _pools:
        role_cfg = Config.DB_POOLS[role]
        _pools[role] = pooling.MySQLConnectionPool(
            pool_name=f"sanchari_{role}_pool",
            pool_size=role_cfg["pool_size"],
            host=Config.DB_HOST,
            port=Config.DB_PORT,
            database=Config.DB_NAME,
            user=role_cfg["user"],
            password=role_cfg["password"],
            autocommit=False,
        )
    return _pools[role]


@contextmanager
def get_db(role: str = "app"):
    """Yield a pooled MySQL connection for the requested role ('app', 'admin', 'reports')."""
    conn = _get_pool(role).get_connection()
    try:
        yield conn
    finally:
        conn.close()


def serialize_row(row: dict) -> dict:
    """Convert Decimal/date/datetime values in a dictionary cursor row to JSON-safe types."""
    if not row:
        return row
    out = {}
    for k, v in row.items():
        if hasattr(v, "isoformat"):
            out[k] = v.isoformat()
        elif type(v).__name__ == "Decimal":
            out[k] = float(v)
        else:
            out[k] = v
    return out


def serialize_rows(rows: list[dict]) -> list[dict]:
    return [serialize_row(r) for r in rows]


def mysql_error_response(err: mysql.connector.Error):
    """Translate MySQL trigger/procedure/constraint errors into clean HTTP responses."""
    # SQLSTATE 45000 (SIGNAL) or errno 1644
    if err.errno == 1644 or getattr(err, "sqlstate", None) == "45000":
        return jsonify({"error": err.msg}), 400
    if err.errno == 1062:
        return jsonify({"error": "Duplicate record already exists"}), 409
    if err.errno in (1451, 1452):
        return jsonify({"error": "Referenced record does not exist or is in use"}), 400
    if err.errno == 3819:
        return jsonify({"error": f"Constraint violation: {err.msg}"}), 400
    if err.errno in (1048, 1264, 1406):
        return jsonify({"error": err.msg}), 400
    return jsonify({"error": "Database error", "details": err.msg}), 500
