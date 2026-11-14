"""Configuration loader for the SANCHARI Flask backend."""

import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    PORT = int(os.getenv("PORT", "5000"))
    JWT_SECRET = os.getenv("JWT_SECRET", "sanchari-dev-secret-key")
    JWT_EXPIRY_HOURS = int(os.getenv("JWT_EXPIRY_HOURS", "24"))

    DB_HOST = os.getenv("DB_HOST", "localhost")
    DB_PORT = int(os.getenv("DB_PORT", "3306"))
    DB_NAME = os.getenv("DB_NAME", "sanchari_db")

    DB_POOLS = {
        "app": {
            "user": os.getenv("DB_APP_USER", "sanchari_app"),
            "password": os.getenv("DB_APP_PASSWORD", "SanchariApp@2026"),
            "pool_size": 5,
        },
        "admin": {
            "user": os.getenv("DB_ADMIN_USER", "sanchari_admin"),
            "password": os.getenv("DB_ADMIN_PASSWORD", "SanchariAdmin@2026"),
            "pool_size": 3,
        },
        "reports": {
            "user": os.getenv("DB_REPORTS_USER", "sanchari_reports"),
            "password": os.getenv("DB_REPORTS_PASSWORD", "SanchariReports@2026"),
            "pool_size": 3,
        },
    }
