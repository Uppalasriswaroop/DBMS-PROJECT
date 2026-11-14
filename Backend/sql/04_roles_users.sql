-- ============================================================================
-- SANCHARI: Tour Package and Travel Management System
-- 04_roles_users.sql - Role-Based MySQL Users (Least Privilege)
-- Run as MySQL root/admin after creating the `sanchari_db` database.
-- ============================================================================

CREATE USER IF NOT EXISTS 'sanchari_app'@'localhost'     IDENTIFIED BY 'SanchariApp@2026';
CREATE USER IF NOT EXISTS 'sanchari_admin'@'localhost'   IDENTIFIED BY 'SanchariAdmin@2026';
CREATE USER IF NOT EXISTS 'sanchari_reports'@'localhost' IDENTIFIED BY 'SanchariReports@2026';

-- App user: customer auth/profiles, catalog reads, bookings, reviews, loyalty
GRANT SELECT, INSERT, UPDATE ON sanchari_db.USER_AUTH         TO 'sanchari_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON sanchari_db.CUSTOMER_STUDENT  TO 'sanchari_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON sanchari_db.CUSTOMER_GENERAL  TO 'sanchari_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON sanchari_db.VENDOR_PROFILE    TO 'sanchari_app'@'localhost';
GRANT SELECT                 ON sanchari_db.CITY              TO 'sanchari_app'@'localhost';
GRANT SELECT                 ON sanchari_db.TRANSPORT_TYPE    TO 'sanchari_app'@'localhost';
GRANT SELECT                 ON sanchari_db.ROUTE_TRANSPORT   TO 'sanchari_app'@'localhost';
GRANT SELECT                 ON sanchari_db.DISCOUNT          TO 'sanchari_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON sanchari_db.GUIDE             TO 'sanchari_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON sanchari_db.HOTEL             TO 'sanchari_app'@'localhost';
GRANT SELECT                 ON sanchari_db.SPOTS             TO 'sanchari_app'@'localhost';
GRANT SELECT, INSERT         ON sanchari_db.TOUR_PACKAGE      TO 'sanchari_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON sanchari_db.PACKAGE_DEPARTURE TO 'sanchari_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON sanchari_db.BOOKING           TO 'sanchari_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON sanchari_db.PAYMENT           TO 'sanchari_app'@'localhost';
GRANT SELECT, INSERT         ON sanchari_db.LOYALTY_LEDGER    TO 'sanchari_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON sanchari_db.GUIDE_REVIEW      TO 'sanchari_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON sanchari_db.HOTEL_REVIEW      TO 'sanchari_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON sanchari_db.SPOT_REVIEW       TO 'sanchari_app'@'localhost';
GRANT SELECT, INSERT         ON sanchari_db.TRIP_REPORT       TO 'sanchari_app'@'localhost';
GRANT SELECT                 ON sanchari_db.VW_PACKAGE_DETAILS     TO 'sanchari_app'@'localhost';
GRANT SELECT                 ON sanchari_db.VW_USER_POINTS_BALANCE TO 'sanchari_app'@'localhost';
GRANT EXECUTE ON PROCEDURE sanchari_db.SP_CREATE_BOOKING        TO 'sanchari_app'@'localhost';
GRANT EXECUTE ON PROCEDURE sanchari_db.SP_CREATE_CUSTOM_BOOKING TO 'sanchari_app'@'localhost';
GRANT EXECUTE ON PROCEDURE sanchari_db.SP_CANCEL_BOOKING        TO 'sanchari_app'@'localhost';
GRANT EXECUTE ON PROCEDURE sanchari_db.SP_VENDOR_CANCEL_BOOKING TO 'sanchari_app'@'localhost';

-- Admin user: full catalog, departures, coupons, booking management, audit log
GRANT SELECT, INSERT, UPDATE, DELETE ON sanchari_db.* TO 'sanchari_admin'@'localhost';
GRANT EXECUTE ON sanchari_db.*                        TO 'sanchari_admin'@'localhost';

-- Reports user: read-only access to analytics views
GRANT SELECT ON sanchari_db.VW_REPORT_TOP_GUIDES     TO 'sanchari_reports'@'localhost';
GRANT SELECT ON sanchari_db.VW_REPORT_MONTHLY_REVENUE TO 'sanchari_reports'@'localhost';
GRANT SELECT ON sanchari_db.VW_REPORT_POPULAR_ROUTES  TO 'sanchari_reports'@'localhost';
GRANT SELECT ON sanchari_db.VW_PACKAGE_DETAILS        TO 'sanchari_reports'@'localhost';

FLUSH PRIVILEGES;
