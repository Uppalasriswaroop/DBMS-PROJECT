"""JWT and role-based access control utilities."""

from datetime import datetime, timedelta, timezone
from functools import wraps
from flask import request, jsonify, g
import jwt
from config import Config


def create_token(email: str, user_type: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": email,
        "role": user_type,
        "iat": now,
        "exp": now + timedelta(hours=Config.JWT_EXPIRY_HOURS),
    }
    return jwt.encode(payload, Config.JWT_SECRET, algorithm="HS256")


def auth_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return jsonify({"error": "Missing or invalid Authorization header"}), 401
        token = auth_header.split(" ", 1)[1].strip()
        try:
            payload = jwt.decode(token, Config.JWT_SECRET, algorithms=["HS256"])
        except jwt.ExpiredSignatureError:
            return jsonify({"error": "Token has expired"}), 401
        except jwt.InvalidTokenError:
            return jsonify({"error": "Invalid token"}), 401

        g.user_email = payload["sub"]
        g.user_role = payload["role"]
        return fn(*args, **kwargs)

    return wrapper


def role_required(*allowed_roles: str):
    def decorator(fn):
        @wraps(fn)
        @auth_required
        def wrapper(*args, **kwargs):
            if g.user_role not in allowed_roles:
                return jsonify({"error": "Insufficient permissions for this action"}), 403
            return fn(*args, **kwargs)

        return wrapper

    return decorator
