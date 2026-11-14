"""SANCHARI Flask REST API entry point."""

from flask import Flask, jsonify
from flask_cors import CORS
from config import Config
from routes.auth import auth_bp
from routes.catalog import catalog_bp
from routes.bookings import bookings_bp
from routes.loyalty import loyalty_bp
from routes.reviews import reviews_bp
from routes.admin import admin_bp
from routes.vendor import vendor_bp
from routes.reports import reports_bp


def create_app() -> Flask:
    app = Flask(__name__)
    CORS(app)

    app.register_blueprint(auth_bp)
    app.register_blueprint(catalog_bp)
    app.register_blueprint(bookings_bp)
    app.register_blueprint(loyalty_bp)
    app.register_blueprint(reviews_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(vendor_bp)
    app.register_blueprint(reports_bp)

    @app.get("/")
    def index():
        return jsonify({
            "service": "SANCHARI Tour Package & Travel Management API",
            "status": "running",
            "health": "/api/health",
            "packages": "/api/packages",
        }), 200

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok", "service": "sanchari-backend"}), 200

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"error": "Endpoint not found"}), 404

    @app.errorhandler(405)
    def method_not_allowed(_err):
        return jsonify({"error": "Method not allowed"}), 405

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=Config.PORT, debug=True)
