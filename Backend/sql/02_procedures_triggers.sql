-- ============================================================================
-- SANCHARI: Tour Package and Travel Management System
-- 02_procedures_triggers.sql - Triggers & Stored Procedures
-- ============================================================================

DROP PROCEDURE IF EXISTS SP_CREATE_BOOKING;
DROP PROCEDURE IF EXISTS SP_CANCEL_BOOKING;
DROP PROCEDURE IF EXISTS SP_VENDOR_CANCEL_BOOKING;
DROP PROCEDURE IF EXISTS SP_COMPLETE_PAST_TRIPS;
DROP PROCEDURE IF EXISTS SP_CREATE_CUSTOM_BOOKING;

DELIMITER //

-- ----------------------------------------------------------------------------
-- 1. Account & Profile Type Enforcement
-- ----------------------------------------------------------------------------
CREATE TRIGGER TRG_STUDENT_PROFILE_BI
BEFORE INSERT ON CUSTOMER_STUDENT
FOR EACH ROW
BEGIN
    DECLARE v_type VARCHAR(10) DEFAULT NULL;
    SELECT USER_TYPE INTO v_type FROM USER_AUTH WHERE EMAIL_ID = NEW.EMAIL_ID;
    IF v_type IS NOT NULL AND v_type <> 'STUDENT' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Account is not a STUDENT account';
    END IF;
END//

CREATE TRIGGER TRG_GENERAL_PROFILE_BI
BEFORE INSERT ON CUSTOMER_GENERAL
FOR EACH ROW
BEGIN
    DECLARE v_type VARCHAR(10) DEFAULT NULL;
    SELECT USER_TYPE INTO v_type FROM USER_AUTH WHERE EMAIL_ID = NEW.EMAIL_ID;
    IF v_type IS NOT NULL AND v_type <> 'GENERAL' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Account is not a GENERAL account';
    END IF;
END//

CREATE TRIGGER TRG_USER_AUTH_BU
BEFORE UPDATE ON USER_AUTH
FOR EACH ROW
BEGIN
    IF NEW.USER_TYPE <> OLD.USER_TYPE THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'USER_TYPE cannot be changed after signup';
    END IF;
END//

-- ----------------------------------------------------------------------------
-- 2. Package City Consistency
-- ----------------------------------------------------------------------------
CREATE TRIGGER TRG_PACKAGE_BI
BEFORE INSERT ON TOUR_PACKAGE
FOR EACH ROW
BEGIN
    DECLARE v_guide_city VARCHAR(30) DEFAULT NULL;
    IF NEW.GUIDE_PH_NO IS NOT NULL AND NEW.GUIDE_NAME IS NOT NULL THEN
        SELECT CITY INTO v_guide_city
          FROM GUIDE
         WHERE PH_NO = NEW.GUIDE_PH_NO AND NAME = NEW.GUIDE_NAME;

        IF v_guide_city IS NOT NULL AND v_guide_city <> NEW.TO_CITY THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Guide does not work in the destination city';
        END IF;
    END IF;
    IF NEW.HOTEL_CITY IS NOT NULL AND NEW.HOTEL_CITY <> NEW.TO_CITY THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Hotel is not in the destination city';
    END IF;
END//

CREATE TRIGGER TRG_PACKAGE_BU
BEFORE UPDATE ON TOUR_PACKAGE
FOR EACH ROW
BEGIN
    DECLARE v_guide_city VARCHAR(30) DEFAULT NULL;
    IF NEW.GUIDE_PH_NO IS NOT NULL AND NEW.GUIDE_NAME IS NOT NULL THEN
        SELECT CITY INTO v_guide_city
          FROM GUIDE
         WHERE PH_NO = NEW.GUIDE_PH_NO AND NAME = NEW.GUIDE_NAME;

        IF v_guide_city IS NOT NULL AND v_guide_city <> NEW.TO_CITY THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Guide does not work in the destination city';
        END IF;
    END IF;
    IF NEW.HOTEL_CITY IS NOT NULL AND NEW.HOTEL_CITY <> NEW.TO_CITY THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Hotel is not in the destination city';
    END IF;
END//

-- ----------------------------------------------------------------------------
-- 3. Booking Validation & Pricing (supports direct inserts & seed data)
-- ----------------------------------------------------------------------------
CREATE TRIGGER TRG_BOOKING_BI
BEFORE INSERT ON BOOKING
FOR EACH ROW
BEGIN
    DECLARE v_pkg_cost     INT         DEFAULT NULL;
    DECLARE v_is_custom    BOOLEAN     DEFAULT FALSE;
    DECLARE v_pct          INT         DEFAULT 0;
    DECLARE v_valid        DATE        DEFAULT NULL;
    DECLARE v_student_only BOOLEAN     DEFAULT FALSE;
    DECLARE v_user_type    VARCHAR(10) DEFAULT NULL;
    DECLARE v_after_coupon INT         DEFAULT 0;

    IF NEW.BOOKING_STATUS <> 'COMPLETED' AND NEW.TRAVEL_DATE < CURDATE() THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Travel date cannot be in the past';
    END IF;

    SELECT USER_TYPE INTO v_user_type
      FROM USER_AUTH
     WHERE EMAIL_ID = NEW.USER_EMAIL;

    SELECT PACKAGE_COST, IS_CUSTOM INTO v_pkg_cost, v_is_custom
      FROM TOUR_PACKAGE
     WHERE PACKAGE_ID = NEW.PACKAGE_ID;

    IF v_pkg_cost IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Tour package does not exist';
    END IF;

    IF NEW.DISCOUNT_COUPON IS NOT NULL THEN
        SELECT DISCOUNT_PERCENTAGE, VALIDITY_DATE, STUDENT_ONLY
          INTO v_pct, v_valid, v_student_only
          FROM DISCOUNT
         WHERE DISCOUNT_COUPON = NEW.DISCOUNT_COUPON;

        IF v_pct IS NULL THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Invalid discount coupon';
        END IF;
        IF v_valid < CURDATE() THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Discount coupon has expired';
        END IF;
        IF v_student_only = TRUE AND v_user_type <> 'STUDENT' THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'This coupon is valid for student accounts only';
        END IF;
    END IF;

    IF v_is_custom = FALSE THEN
        SET v_after_coupon = ROUND((v_pkg_cost * NEW.NUM_SEATS) * (100 - v_pct) / 100);
        SET NEW.FINAL_COST = GREATEST(v_after_coupon - (COALESCE(NEW.POINTS_REDEEMED, 0) * 10), 0);
    END IF;
END//

-- ----------------------------------------------------------------------------
-- 4. Loyalty Points & Ledger Tracking
-- ----------------------------------------------------------------------------
CREATE TRIGGER TRG_LOYALTY_BOOKING_AI
AFTER INSERT ON BOOKING
FOR EACH ROW
BEGIN
    DECLARE v_type VARCHAR(10) DEFAULT NULL;
    DECLARE v_pts INT DEFAULT 0;
    IF NEW.BOOKING_STATUS IN ('CONFIRMED', 'COMPLETED') THEN
        SET v_pts = ROUND(NEW.FINAL_COST * 0.05);
        IF v_pts > 0 THEN
            SELECT USER_TYPE INTO v_type FROM USER_AUTH WHERE EMAIL_ID = NEW.USER_EMAIL;
            IF v_type = 'STUDENT' THEN
                UPDATE CUSTOMER_STUDENT
                   SET LOYAL_POINTS = LOYAL_POINTS + v_pts
                 WHERE EMAIL_ID = NEW.USER_EMAIL;
                INSERT INTO LOYALTY_LEDGER (USER_EMAIL, BOOKING_ID, POINTS_DELTA, REASON)
                VALUES (NEW.USER_EMAIL, NEW.BOOKING_ID, v_pts, 'Booking confirmed (5% loyalty points)');
            ELSEIF v_type = 'GENERAL' THEN
                UPDATE CUSTOMER_GENERAL
                   SET LOYAL_POINTS = LOYAL_POINTS + v_pts
                 WHERE EMAIL_ID = NEW.USER_EMAIL;
                INSERT INTO LOYALTY_LEDGER (USER_EMAIL, BOOKING_ID, POINTS_DELTA, REASON)
                VALUES (NEW.USER_EMAIL, NEW.BOOKING_ID, v_pts, 'Booking confirmed (5% loyalty points)');
            END IF;
        END IF;
    END IF;
END//

CREATE TRIGGER TRG_LOYALTY_BOOKING_AU
AFTER UPDATE ON BOOKING
FOR EACH ROW
BEGIN
    DECLARE v_type VARCHAR(10) DEFAULT NULL;
    DECLARE v_pts INT DEFAULT 0;
    SELECT USER_TYPE INTO v_type FROM USER_AUTH WHERE EMAIL_ID = NEW.USER_EMAIL;

    IF OLD.BOOKING_STATUS NOT IN ('CONFIRMED', 'COMPLETED')
       AND NEW.BOOKING_STATUS IN ('CONFIRMED', 'COMPLETED') THEN
        SET v_pts = ROUND(NEW.FINAL_COST * 0.05);
        IF v_pts > 0 THEN
            IF v_type = 'STUDENT' THEN
                UPDATE CUSTOMER_STUDENT
                   SET LOYAL_POINTS = LOYAL_POINTS + v_pts
                 WHERE EMAIL_ID = NEW.USER_EMAIL;
                INSERT INTO LOYALTY_LEDGER (USER_EMAIL, BOOKING_ID, POINTS_DELTA, REASON)
                VALUES (NEW.USER_EMAIL, NEW.BOOKING_ID, v_pts, 'Booking confirmed (5% loyalty points)');
            ELSEIF v_type = 'GENERAL' THEN
                UPDATE CUSTOMER_GENERAL
                   SET LOYAL_POINTS = LOYAL_POINTS + v_pts
                 WHERE EMAIL_ID = NEW.USER_EMAIL;
                INSERT INTO LOYALTY_LEDGER (USER_EMAIL, BOOKING_ID, POINTS_DELTA, REASON)
                VALUES (NEW.USER_EMAIL, NEW.BOOKING_ID, v_pts, 'Booking confirmed (5% loyalty points)');
            END IF;
        END IF;

    ELSEIF OLD.BOOKING_STATUS IN ('CONFIRMED', 'COMPLETED')
       AND NEW.BOOKING_STATUS = 'CANCELLED' THEN
        SET v_pts = ROUND(OLD.FINAL_COST * 0.05);
        IF v_pts > 0 THEN
            IF v_type = 'STUDENT' THEN
                UPDATE CUSTOMER_STUDENT
                   SET LOYAL_POINTS = GREATEST(LOYAL_POINTS - v_pts, 0)
                 WHERE EMAIL_ID = NEW.USER_EMAIL;
                INSERT INTO LOYALTY_LEDGER (USER_EMAIL, BOOKING_ID, POINTS_DELTA, REASON)
                VALUES (NEW.USER_EMAIL, NEW.BOOKING_ID, -v_pts, 'Booking cancelled - points reversed');
            ELSEIF v_type = 'GENERAL' THEN
                UPDATE CUSTOMER_GENERAL
                   SET LOYAL_POINTS = GREATEST(LOYAL_POINTS - v_pts, 0)
                 WHERE EMAIL_ID = NEW.USER_EMAIL;
                INSERT INTO LOYALTY_LEDGER (USER_EMAIL, BOOKING_ID, POINTS_DELTA, REASON)
                VALUES (NEW.USER_EMAIL, NEW.BOOKING_ID, -v_pts, 'Booking cancelled - points reversed');
            END IF;
        END IF;
    END IF;
END//

-- ----------------------------------------------------------------------------
-- 5. Review Gating (Completed Trip Required) & Exact Average Ratings
-- ----------------------------------------------------------------------------
CREATE TRIGGER TRG_GUIDE_REVIEW_BI
BEFORE INSERT ON GUIDE_REVIEW
FOR EACH ROW
BEGIN
    DECLARE v_cnt INT DEFAULT 0;
    SELECT COUNT(*) INTO v_cnt
      FROM BOOKING B
      JOIN TOUR_PACKAGE TP ON B.PACKAGE_ID = TP.PACKAGE_ID
     WHERE B.USER_EMAIL = NEW.EMAIL_ID
       AND B.BOOKING_STATUS = 'COMPLETED'
       AND TP.GUIDE_PH_NO = NEW.PH_NO
       AND TP.GUIDE_NAME  = NEW.GUIDE_NAME;

    IF v_cnt = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'You can only review a guide after completing a trip with them';
    END IF;
END//

CREATE TRIGGER TRG_HOTEL_REVIEW_BI
BEFORE INSERT ON HOTEL_REVIEW
FOR EACH ROW
BEGIN
    DECLARE v_cnt INT DEFAULT 0;
    SELECT COUNT(*) INTO v_cnt
      FROM BOOKING B
      JOIN TOUR_PACKAGE TP ON B.PACKAGE_ID = TP.PACKAGE_ID
     WHERE B.USER_EMAIL = NEW.EMAIL_ID
       AND B.BOOKING_STATUS = 'COMPLETED'
       AND TP.HOTEL_CITY = NEW.CITY
       AND TP.HOTEL_NAME = NEW.NAME;

    IF v_cnt = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'You can only review a hotel after completing a trip staying there';
    END IF;
END//

CREATE TRIGGER TRG_SPOT_REVIEW_BI
BEFORE INSERT ON SPOT_REVIEW
FOR EACH ROW
BEGIN
    DECLARE v_cnt INT DEFAULT 0;
    SELECT COUNT(*) INTO v_cnt
      FROM BOOKING B
      JOIN TOUR_PACKAGE TP ON B.PACKAGE_ID = TP.PACKAGE_ID
     WHERE B.USER_EMAIL = NEW.EMAIL_ID
       AND B.BOOKING_STATUS = 'COMPLETED'
       AND TP.TO_CITY = NEW.TO_CITY;

    IF v_cnt = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'You can only review a spot after completing a trip to that city';
    END IF;
END//

CREATE TRIGGER TRG_GUIDE_RATING_AI AFTER INSERT ON GUIDE_REVIEW FOR EACH ROW
BEGIN
    UPDATE GUIDE G
       SET G.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING), 2), 0.00)
                         FROM GUIDE_REVIEW R
                        WHERE R.PH_NO = NEW.PH_NO AND R.GUIDE_NAME = NEW.GUIDE_NAME)
     WHERE G.PH_NO = NEW.PH_NO AND G.NAME = NEW.GUIDE_NAME;
END//

CREATE TRIGGER TRG_GUIDE_RATING_AU AFTER UPDATE ON GUIDE_REVIEW FOR EACH ROW
BEGIN
    UPDATE GUIDE G
       SET G.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING), 2), 0.00)
                         FROM GUIDE_REVIEW R
                        WHERE R.PH_NO = NEW.PH_NO AND R.GUIDE_NAME = NEW.GUIDE_NAME)
     WHERE G.PH_NO = NEW.PH_NO AND G.NAME = NEW.GUIDE_NAME;
END//

CREATE TRIGGER TRG_GUIDE_RATING_AD AFTER DELETE ON GUIDE_REVIEW FOR EACH ROW
BEGIN
    UPDATE GUIDE G
       SET G.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING), 2), 0.00)
                         FROM GUIDE_REVIEW R
                        WHERE R.PH_NO = OLD.PH_NO AND R.GUIDE_NAME = OLD.GUIDE_NAME)
     WHERE G.PH_NO = OLD.PH_NO AND G.NAME = OLD.GUIDE_NAME;
END//

CREATE TRIGGER TRG_HOTEL_RATING_AI AFTER INSERT ON HOTEL_REVIEW FOR EACH ROW
BEGIN
    UPDATE HOTEL H
       SET H.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING), 2), 0.00)
                         FROM HOTEL_REVIEW R
                        WHERE R.CITY = NEW.CITY AND R.NAME = NEW.NAME)
     WHERE H.CITY = NEW.CITY AND H.NAME = NEW.NAME;
END//

CREATE TRIGGER TRG_HOTEL_RATING_AU AFTER UPDATE ON HOTEL_REVIEW FOR EACH ROW
BEGIN
    UPDATE HOTEL H
       SET H.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING), 2), 0.00)
                         FROM HOTEL_REVIEW R
                        WHERE R.CITY = NEW.CITY AND R.NAME = NEW.NAME)
     WHERE H.CITY = NEW.CITY AND H.NAME = NEW.NAME;
END//

CREATE TRIGGER TRG_HOTEL_RATING_AD AFTER DELETE ON HOTEL_REVIEW FOR EACH ROW
BEGIN
    UPDATE HOTEL H
       SET H.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING), 2), 0.00)
                         FROM HOTEL_REVIEW R
                        WHERE R.CITY = OLD.CITY AND R.NAME = OLD.NAME)
     WHERE H.CITY = OLD.CITY AND H.NAME = OLD.NAME;
END//

CREATE TRIGGER TRG_SPOT_RATING_AI AFTER INSERT ON SPOT_REVIEW FOR EACH ROW
BEGIN
    UPDATE SPOTS S
       SET S.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING), 2), 0.00)
                         FROM SPOT_REVIEW R
                        WHERE R.TO_CITY = NEW.TO_CITY AND R.SPOT_NAME = NEW.SPOT_NAME)
     WHERE S.TO_CITY = NEW.TO_CITY AND S.SPOT_NAME = NEW.SPOT_NAME;
END//

CREATE TRIGGER TRG_SPOT_RATING_AU AFTER UPDATE ON SPOT_REVIEW FOR EACH ROW
BEGIN
    UPDATE SPOTS S
       SET S.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING), 2), 0.00)
                         FROM SPOT_REVIEW R
                        WHERE R.TO_CITY = NEW.TO_CITY AND R.SPOT_NAME = NEW.SPOT_NAME)
     WHERE S.TO_CITY = NEW.TO_CITY AND S.SPOT_NAME = NEW.SPOT_NAME;
END//

CREATE TRIGGER TRG_SPOT_RATING_AD AFTER DELETE ON SPOT_REVIEW FOR EACH ROW
BEGIN
    UPDATE SPOTS S
       SET S.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING), 2), 0.00)
                         FROM SPOT_REVIEW R
                        WHERE R.TO_CITY = OLD.TO_CITY AND R.SPOT_NAME = OLD.SPOT_NAME)
     WHERE S.TO_CITY = OLD.TO_CITY AND S.SPOT_NAME = OLD.SPOT_NAME;
END//

-- ----------------------------------------------------------------------------
-- 6. Audit Log Triggers
-- ----------------------------------------------------------------------------
CREATE TRIGGER TRG_AUDIT_BOOKING_AI AFTER INSERT ON BOOKING FOR EACH ROW
BEGIN
    INSERT INTO AUDIT_LOG (TABLE_NAME, ACTION_TYPE, RECORD_KEY, CHANGED_BY, DETAILS)
    VALUES ('BOOKING', 'INSERT', CAST(NEW.BOOKING_ID AS CHAR), NEW.USER_EMAIL,
            CONCAT('Booked dep=', NEW.DEPARTURE_ID, ' seats=', NEW.NUM_SEATS, ' cost=', NEW.FINAL_COST));
END//

CREATE TRIGGER TRG_AUDIT_BOOKING_AU AFTER UPDATE ON BOOKING FOR EACH ROW
BEGIN
    INSERT INTO AUDIT_LOG (TABLE_NAME, ACTION_TYPE, RECORD_KEY, CHANGED_BY, DETAILS)
    VALUES ('BOOKING', 'UPDATE', CAST(NEW.BOOKING_ID AS CHAR), NEW.USER_EMAIL,
            CONCAT('Status ', OLD.BOOKING_STATUS, ' -> ', NEW.BOOKING_STATUS, ', refund=', NEW.REFUND_AMOUNT));
END//

CREATE TRIGGER TRG_AUDIT_PACKAGE_AI AFTER INSERT ON TOUR_PACKAGE FOR EACH ROW
BEGIN
    INSERT INTO AUDIT_LOG (TABLE_NAME, ACTION_TYPE, RECORD_KEY, CHANGED_BY, DETAILS)
    VALUES ('TOUR_PACKAGE', 'INSERT', CAST(NEW.PACKAGE_ID AS CHAR), USER(),
            CONCAT(NEW.FROM_CITY, ' -> ', NEW.TO_CITY, ' cost=', NEW.PACKAGE_COST));
END//

CREATE TRIGGER TRG_AUDIT_DISCOUNT_AI AFTER INSERT ON DISCOUNT FOR EACH ROW
BEGIN
    INSERT INTO AUDIT_LOG (TABLE_NAME, ACTION_TYPE, RECORD_KEY, CHANGED_BY, DETAILS)
    VALUES ('DISCOUNT', 'INSERT', NEW.DISCOUNT_COUPON, USER(),
            CONCAT('pct=', NEW.DISCOUNT_PERCENTAGE, ' student_only=', NEW.STUDENT_ONLY));
END//

CREATE TRIGGER TRG_AUDIT_GUIDE_AI AFTER INSERT ON GUIDE FOR EACH ROW
BEGIN
    INSERT INTO AUDIT_LOG (TABLE_NAME, ACTION_TYPE, RECORD_KEY, CHANGED_BY, DETAILS)
    VALUES ('GUIDE', 'INSERT', LEFT(CONCAT(NEW.NAME, ' (', NEW.PH_NO, ')'), 100),
            LEFT(COALESCE(NEW.OWNER_EMAIL, USER()), 50),
            LEFT(CONCAT('City=', NEW.CITY, ', Cost=', NEW.COST, ', Duration=', NEW.GUIDE_DURATION, 'd, Email=', NEW.EMAIL_ID), 255));
END//

CREATE TRIGGER TRG_AUDIT_GUIDE_AU AFTER UPDATE ON GUIDE FOR EACH ROW
BEGIN
    INSERT INTO AUDIT_LOG (TABLE_NAME, ACTION_TYPE, RECORD_KEY, CHANGED_BY, DETAILS)
    VALUES ('GUIDE', 'UPDATE', LEFT(CONCAT(NEW.NAME, ' (', NEW.PH_NO, ')'), 100),
            LEFT(COALESCE(NEW.OWNER_EMAIL, USER()), 50),
            LEFT(CONCAT('City=', NEW.CITY, ', Cost ', OLD.COST, '->', NEW.COST, ', Rating ', OLD.RATING, '->', NEW.RATING, ', Cancels=', NEW.VENDOR_CANCEL_COUNT), 255));
END//

CREATE TRIGGER TRG_AUDIT_GUIDE_AD AFTER DELETE ON GUIDE FOR EACH ROW
BEGIN
    INSERT INTO AUDIT_LOG (TABLE_NAME, ACTION_TYPE, RECORD_KEY, CHANGED_BY, DETAILS)
    VALUES ('GUIDE', 'DELETE', LEFT(CONCAT(OLD.NAME, ' (', OLD.PH_NO, ')'), 100),
            LEFT(COALESCE(OLD.OWNER_EMAIL, USER()), 50),
            LEFT(CONCAT('Removed guide in ', OLD.CITY, ', Email=', OLD.EMAIL_ID), 255));
END//

-- ----------------------------------------------------------------------------
-- 7. Stored Procedures (Atomic Booking, Cancellation, Trip Completion)
-- ----------------------------------------------------------------------------
CREATE PROCEDURE SP_CREATE_BOOKING(
    IN  p_user_email      VARCHAR(50),
    IN  p_departure_id    INT,
    IN  p_num_seats       INT,
    IN  p_discount_coupon VARCHAR(20),
    IN  p_redeem_points   INT,
    IN  p_payment_method  VARCHAR(20),
    IN  p_simulate_fail   BOOLEAN,
    OUT p_booking_id      INT,
    OUT p_final_cost      INT,
    OUT p_message         VARCHAR(255)
)
BEGIN
    DECLARE v_package_id    INT         DEFAULT NULL;
    DECLARE v_dep_date      DATE        DEFAULT NULL;
    DECLARE v_avail_seats   INT         DEFAULT NULL;
    DECLARE v_dep_status    VARCHAR(15) DEFAULT NULL;
    DECLARE v_pkg_cost      INT         DEFAULT NULL;
    DECLARE v_pct           INT         DEFAULT 0;
    DECLARE v_valid_date    DATE        DEFAULT NULL;
    DECLARE v_student_only  BOOLEAN     DEFAULT FALSE;
    DECLARE v_user_type     VARCHAR(10) DEFAULT NULL;
    DECLARE v_avail_points  INT         DEFAULT 0;
    DECLARE v_after_coupon  INT         DEFAULT 0;
    DECLARE v_tx_ref        VARCHAR(64);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    IF p_num_seats IS NULL OR p_num_seats < 1 OR p_num_seats > 10 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Seat count must be between 1 and 10';
    END IF;

    IF p_redeem_points IS NULL THEN
        SET p_redeem_points = 0;
    END IF;
    IF p_redeem_points < 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Redeemed points cannot be negative';
    END IF;

    START TRANSACTION;

    SELECT USER_TYPE INTO v_user_type
      FROM USER_AUTH
     WHERE EMAIL_ID = p_user_email;

    IF v_user_type IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'User account does not exist';
    END IF;

    IF v_user_type = 'STUDENT' THEN
        SELECT LOYAL_POINTS INTO v_avail_points FROM CUSTOMER_STUDENT WHERE EMAIL_ID = p_user_email FOR UPDATE;
    ELSEIF v_user_type = 'GENERAL' THEN
        SELECT LOYAL_POINTS INTO v_avail_points FROM CUSTOMER_GENERAL WHERE EMAIL_ID = p_user_email FOR UPDATE;
    END IF;

    IF p_redeem_points > v_avail_points THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Insufficient loyalty points';
    END IF;

    -- Lock the departure row so two concurrent users cannot take the last seat
    SELECT PD.PACKAGE_ID, PD.DEPARTURE_DATE, PD.AVAILABLE_SEATS, PD.STATUS, TP.PACKAGE_COST
      INTO v_package_id, v_dep_date, v_avail_seats, v_dep_status, v_pkg_cost
      FROM PACKAGE_DEPARTURE PD
      JOIN TOUR_PACKAGE TP ON PD.PACKAGE_ID = TP.PACKAGE_ID
     WHERE PD.DEPARTURE_ID = p_departure_id
       FOR UPDATE;

    IF v_package_id IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Departure does not exist';
    END IF;

    IF v_dep_status <> 'OPEN' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Departure is not open for booking';
    END IF;

    IF v_dep_date < CURDATE() THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cannot book a past departure';
    END IF;

    IF v_avail_seats < p_num_seats THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Not enough seats available on this departure';
    END IF;

    IF p_discount_coupon IS NOT NULL AND p_discount_coupon <> '' THEN
        SELECT DISCOUNT_PERCENTAGE, VALIDITY_DATE, STUDENT_ONLY
          INTO v_pct, v_valid_date, v_student_only
          FROM DISCOUNT
         WHERE DISCOUNT_COUPON = p_discount_coupon;

        IF v_valid_date IS NULL THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Invalid discount coupon';
        END IF;
        IF v_valid_date < CURDATE() THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Discount coupon has expired';
        END IF;
        IF v_student_only = TRUE AND v_user_type <> 'STUDENT' THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'This coupon is restricted to student accounts';
        END IF;
    ELSE
        SET p_discount_coupon = NULL;
        SET v_pct = 0;
    END IF;

    SET v_after_coupon = ROUND((v_pkg_cost * p_num_seats) * (100 - v_pct) / 100);
    SET p_final_cost = GREATEST(v_after_coupon - (p_redeem_points * 10), 0);

    IF p_simulate_fail = TRUE THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Simulated payment gateway failure; booking rolled back';
    END IF;

    INSERT INTO BOOKING (
        USER_EMAIL, PACKAGE_ID, DEPARTURE_ID, NUM_SEATS,
        TRAVEL_DATE, DISCOUNT_COUPON, POINTS_REDEEMED, FINAL_COST, BOOKING_STATUS
    ) VALUES (
        p_user_email, v_package_id, p_departure_id, p_num_seats,
        v_dep_date, p_discount_coupon, p_redeem_points, p_final_cost, 'CONFIRMED'
    );

    SET p_booking_id = LAST_INSERT_ID();

    IF p_redeem_points > 0 THEN
        IF v_user_type = 'STUDENT' THEN
            UPDATE CUSTOMER_STUDENT SET LOYAL_POINTS = LOYAL_POINTS - p_redeem_points WHERE EMAIL_ID = p_user_email;
        ELSEIF v_user_type = 'GENERAL' THEN
            UPDATE CUSTOMER_GENERAL SET LOYAL_POINTS = LOYAL_POINTS - p_redeem_points WHERE EMAIL_ID = p_user_email;
        END IF;
        INSERT INTO LOYALTY_LEDGER (USER_EMAIL, BOOKING_ID, POINTS_DELTA, REASON)
        VALUES (p_user_email, p_booking_id, -p_redeem_points, 'Redeemed at booking checkout');
    END IF;

    UPDATE PACKAGE_DEPARTURE
       SET AVAILABLE_SEATS = AVAILABLE_SEATS - p_num_seats,
           STATUS = IF(AVAILABLE_SEATS - p_num_seats = 0, 'FULL', STATUS)
     WHERE DEPARTURE_ID = p_departure_id;

    SET v_tx_ref = CONCAT('TXN-', p_booking_id, '-', REPLACE(UUID(), '-', ''));

    INSERT INTO PAYMENT (
        BOOKING_ID, AMOUNT, PAYMENT_METHOD, PAYMENT_STATUS, TRANSACTION_REF
    ) VALUES (
        p_booking_id, p_final_cost, p_payment_method, 'SUCCESS', LEFT(v_tx_ref, 64)
    );

    SET p_message = 'Booking confirmed and payment succeeded';
    COMMIT;
END//

CREATE PROCEDURE SP_CANCEL_BOOKING(
    IN  p_booking_id    INT,
    IN  p_user_email    VARCHAR(50),
    OUT p_refund_amount INT,
    OUT p_message       VARCHAR(255)
)
BEGIN
    DECLARE v_owner         VARCHAR(50) DEFAULT NULL;
    DECLARE v_status        VARCHAR(20) DEFAULT NULL;
    DECLARE v_departure_id  INT         DEFAULT NULL;
    DECLARE v_num_seats     INT         DEFAULT 0;
    DECLARE v_final_cost    INT         DEFAULT 0;
    DECLARE v_dep_date      DATE        DEFAULT NULL;
    DECLARE v_days_before   INT         DEFAULT 0;
    DECLARE v_refund_pct    INT         DEFAULT 0;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT B.USER_EMAIL, B.BOOKING_STATUS, B.DEPARTURE_ID, B.NUM_SEATS, B.FINAL_COST, PD.DEPARTURE_DATE
      INTO v_owner, v_status, v_departure_id, v_num_seats, v_final_cost, v_dep_date
      FROM BOOKING B
      JOIN PACKAGE_DEPARTURE PD ON B.DEPARTURE_ID = PD.DEPARTURE_ID
     WHERE B.BOOKING_ID = p_booking_id
       FOR UPDATE;

    IF v_owner IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Booking not found';
    END IF;

    IF v_owner <> p_user_email THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'You are not authorized to cancel this booking';
    END IF;

    IF v_status NOT IN ('CONFIRMED', 'PENDING') THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Only CONFIRMED or PENDING bookings can be cancelled';
    END IF;

    SET v_days_before = DATEDIFF(v_dep_date, CURDATE());
    IF v_days_before >= 14 THEN
        SET v_refund_pct = 100;
    ELSEIF v_days_before >= 7 THEN
        SET v_refund_pct = 50;
    ELSEIF v_days_before >= 1 THEN
        SET v_refund_pct = 25;
    ELSE
        SET v_refund_pct = 0;
    END IF;

    SET p_refund_amount = ROUND(v_final_cost * v_refund_pct / 100);

    UPDATE BOOKING
       SET BOOKING_STATUS = 'CANCELLED',
           REFUND_AMOUNT  = p_refund_amount,
           CANCELLED_AT   = CURRENT_TIMESTAMP,
           CANCELLED_BY   = 'CUSTOMER'
     WHERE BOOKING_ID = p_booking_id;

    UPDATE PACKAGE_DEPARTURE
       SET AVAILABLE_SEATS = AVAILABLE_SEATS + v_num_seats,
           STATUS = IF(STATUS = 'FULL' AND AVAILABLE_SEATS + v_num_seats > 0, 'OPEN', STATUS)
     WHERE DEPARTURE_ID = v_departure_id;

    IF p_refund_amount > 0 THEN
        UPDATE PAYMENT
           SET PAYMENT_STATUS = 'REFUNDED'
         WHERE BOOKING_ID = p_booking_id AND PAYMENT_STATUS = 'SUCCESS';
    END IF;

    SET p_message = CONCAT('Booking cancelled. ', v_refund_pct, '% refund applied.');
    COMMIT;
END//

CREATE PROCEDURE SP_VENDOR_CANCEL_BOOKING(
    IN  p_booking_id   INT,
    IN  p_vendor_email VARCHAR(50),
    IN  p_reason       VARCHAR(255),
    OUT p_message      VARCHAR(255)
)
BEGIN
    DECLARE v_status         VARCHAR(20) DEFAULT NULL;
    DECLARE v_user_email     VARCHAR(50) DEFAULT NULL;
    DECLARE v_user_type      VARCHAR(10) DEFAULT NULL;
    DECLARE v_points_redeemed INT        DEFAULT 0;
    DECLARE v_departure_id   INT         DEFAULT NULL;
    DECLARE v_num_seats      INT         DEFAULT 0;
    DECLARE v_final_cost     INT         DEFAULT 0;
    DECLARE v_guide_ph       VARCHAR(15) DEFAULT NULL;
    DECLARE v_guide_name     VARCHAR(50) DEFAULT NULL;
    DECLARE v_guide_owner    VARCHAR(50) DEFAULT NULL;
    DECLARE v_hotel_owner    VARCHAR(50) DEFAULT NULL;
    DECLARE v_cancel_count   INT         DEFAULT 0;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    IF p_reason IS NULL OR CHAR_LENGTH(TRIM(p_reason)) = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cancellation reason is required';
    END IF;

    START TRANSACTION;

    SELECT B.BOOKING_STATUS, B.USER_EMAIL, UA.USER_TYPE, COALESCE(B.POINTS_REDEEMED, 0),
           B.DEPARTURE_ID, B.NUM_SEATS, B.FINAL_COST,
           TP.GUIDE_PH_NO, TP.GUIDE_NAME, G.OWNER_EMAIL, H.OWNER_EMAIL
      INTO v_status, v_user_email, v_user_type, v_points_redeemed,
           v_departure_id, v_num_seats, v_final_cost,
           v_guide_ph, v_guide_name, v_guide_owner, v_hotel_owner
      FROM BOOKING B
      JOIN USER_AUTH UA ON UA.EMAIL_ID = B.USER_EMAIL
      JOIN TOUR_PACKAGE TP ON TP.PACKAGE_ID = B.PACKAGE_ID
      LEFT JOIN GUIDE G ON G.PH_NO = TP.GUIDE_PH_NO AND G.NAME = TP.GUIDE_NAME
      LEFT JOIN HOTEL H ON H.CITY = TP.HOTEL_CITY AND H.NAME = TP.HOTEL_NAME
     WHERE B.BOOKING_ID = p_booking_id
       FOR UPDATE;

    IF v_status IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Booking not found';
    END IF;

    IF (v_guide_owner IS NULL OR v_guide_owner <> p_vendor_email)
       AND (v_hotel_owner IS NULL OR v_hotel_owner <> p_vendor_email) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'You are not authorized to cancel this booking';
    END IF;

    IF v_status NOT IN ('CONFIRMED', 'PENDING') THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Only CONFIRMED or PENDING bookings can be cancelled';
    END IF;

    UPDATE BOOKING
       SET BOOKING_STATUS      = 'CANCELLED',
           REFUND_AMOUNT       = v_final_cost,
           CANCELLED_AT        = CURRENT_TIMESTAMP,
           CANCELLED_BY        = 'VENDOR',
           CANCELLATION_REASON = TRIM(p_reason)
     WHERE BOOKING_ID = p_booking_id;

    UPDATE PACKAGE_DEPARTURE
       SET AVAILABLE_SEATS = AVAILABLE_SEATS + v_num_seats,
           STATUS = IF(STATUS = 'FULL' AND AVAILABLE_SEATS + v_num_seats > 0, 'OPEN', STATUS)
     WHERE DEPARTURE_ID = v_departure_id;

    IF v_final_cost > 0 THEN
        UPDATE PAYMENT
           SET PAYMENT_STATUS = 'REFUNDED'
         WHERE BOOKING_ID = p_booking_id AND PAYMENT_STATUS = 'SUCCESS';
    END IF;

    IF v_points_redeemed > 0 THEN
        IF v_user_type = 'STUDENT' THEN
            UPDATE CUSTOMER_STUDENT SET LOYAL_POINTS = LOYAL_POINTS + v_points_redeemed WHERE EMAIL_ID = v_user_email;
        ELSEIF v_user_type = 'GENERAL' THEN
            UPDATE CUSTOMER_GENERAL SET LOYAL_POINTS = LOYAL_POINTS + v_points_redeemed WHERE EMAIL_ID = v_user_email;
        END IF;
        INSERT INTO LOYALTY_LEDGER (USER_EMAIL, BOOKING_ID, POINTS_DELTA, REASON)
        VALUES (v_user_email, p_booking_id, v_points_redeemed, 'Vendor cancelled - redeemed points refunded');
    END IF;

    SET p_message = 'Booking cancelled by vendor; full refund issued to traveler.';

    IF v_guide_ph IS NOT NULL AND v_guide_name IS NOT NULL AND v_guide_owner = p_vendor_email THEN
        UPDATE GUIDE
           SET VENDOR_CANCEL_COUNT = VENDOR_CANCEL_COUNT + 1,
               RATING = IF(VENDOR_CANCEL_COUNT + 1 >= 2, GREATEST(0.00, ROUND(RATING - 0.50, 2)), RATING)
         WHERE PH_NO = v_guide_ph AND NAME = v_guide_name;

        SELECT VENDOR_CANCEL_COUNT INTO v_cancel_count
          FROM GUIDE
         WHERE PH_NO = v_guide_ph AND NAME = v_guide_name;

        IF v_cancel_count >= 2 THEN
            SET p_message = CONCAT(p_message, ' Guide rating penalized (-0.50) due to multiple cancellations (', v_cancel_count, ').');
        END IF;
    END IF;

    COMMIT;
END//

CREATE PROCEDURE SP_COMPLETE_PAST_TRIPS(
    OUT p_updated_count INT
)
BEGIN
    UPDATE BOOKING
       SET BOOKING_STATUS = 'COMPLETED'
     WHERE BOOKING_STATUS = 'CONFIRMED'
       AND TRAVEL_DATE < CURDATE();

    SET p_updated_count = ROW_COUNT();
END//

CREATE PROCEDURE SP_CREATE_CUSTOM_BOOKING(
    IN  p_user_email        VARCHAR(50),
    IN  p_from_city         VARCHAR(30),
    IN  p_to_city           VARCHAR(30),
    IN  p_transport_type_id INT,
    IN  p_guide_ph_no       VARCHAR(15),
    IN  p_guide_name        VARCHAR(50),
    IN  p_hotel_city        VARCHAR(30),
    IN  p_hotel_name        VARCHAR(50),
    IN  p_travel_date       DATE,
    IN  p_hotel_checkin     DATE,
    IN  p_hotel_checkout    DATE,
    IN  p_guide_from_date   DATE,
    IN  p_guide_to_date     DATE,
    IN  p_num_seats         INT,
    IN  p_discount_coupon   VARCHAR(20),
    IN  p_redeem_points     INT,
    IN  p_payment_method    VARCHAR(20),
    IN  p_simulate_fail     BOOLEAN,
    OUT p_package_id        INT,
    OUT p_booking_id        INT,
    OUT p_final_cost        INT,
    OUT p_message           VARCHAR(255)
)
BEGIN
    DECLARE v_user_type      VARCHAR(10) DEFAULT NULL;
    DECLARE v_avail_points   INT         DEFAULT 0;
    DECLARE v_transport_cost INT         DEFAULT 0;
    DECLARE v_guide_cost     INT         DEFAULT 0;
    DECLARE v_hotel_price    INT         DEFAULT 0;
    DECLARE v_hotel_nights   INT         DEFAULT 1;
    DECLARE v_pkg_cost       INT         DEFAULT 0;
    DECLARE v_total_before   INT         DEFAULT 0;
    DECLARE v_after_coupon   INT         DEFAULT 0;
    DECLARE v_pct            INT         DEFAULT 0;
    DECLARE v_valid_date     DATE        DEFAULT NULL;
    DECLARE v_student_only   BOOLEAN     DEFAULT FALSE;
    DECLARE v_departure_id   INT         DEFAULT NULL;
    DECLARE v_main_date      DATE        DEFAULT NULL;
    DECLARE v_tx_ref         VARCHAR(64);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    IF p_num_seats IS NULL OR p_num_seats < 1 OR p_num_seats > 10 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Seat count must be between 1 and 10';
    END IF;

    IF p_redeem_points IS NULL THEN
        SET p_redeem_points = 0;
    END IF;
    IF p_redeem_points < 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Redeemed points cannot be negative';
    END IF;

    IF p_transport_type_id IS NULL AND (p_hotel_name IS NULL OR p_hotel_name = '') AND (p_guide_name IS NULL OR p_guide_name = '') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Select at least one option: Transport, Hotel, or Guide';
    END IF;

    SET v_main_date = COALESCE(p_travel_date, p_hotel_checkin, p_guide_from_date);
    IF v_main_date IS NULL OR v_main_date < CURDATE() THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Selected start/travel date cannot be empty or in the past';
    END IF;

    START TRANSACTION;

    SELECT USER_TYPE INTO v_user_type FROM USER_AUTH WHERE EMAIL_ID = p_user_email;
    IF v_user_type IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User account does not exist';
    END IF;

    IF v_user_type = 'STUDENT' THEN
        SELECT LOYAL_POINTS INTO v_avail_points FROM CUSTOMER_STUDENT WHERE EMAIL_ID = p_user_email FOR UPDATE;
    ELSEIF v_user_type = 'GENERAL' THEN
        SELECT LOYAL_POINTS INTO v_avail_points FROM CUSTOMER_GENERAL WHERE EMAIL_ID = p_user_email FOR UPDATE;
    END IF;

    IF p_redeem_points > v_avail_points THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient loyalty points';
    END IF;

    -- Optional Transport
    IF p_transport_type_id IS NOT NULL THEN
        IF p_from_city IS NULL OR p_from_city = '' THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Origin city is required when transport is included';
        END IF;
        SELECT BASE_COST INTO v_transport_cost FROM TRANSPORT_TYPE WHERE ID = p_transport_type_id;
        IF v_transport_cost IS NULL THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Selected transport type does not exist';
        END IF;
    ELSE
        SET p_from_city = NULL;
    END IF;

    -- Optional Guide
    IF p_guide_ph_no IS NOT NULL AND p_guide_ph_no <> '' AND p_guide_name IS NOT NULL AND p_guide_name <> '' THEN
        IF p_guide_from_date IS NOT NULL AND p_guide_from_date < CURDATE() THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Guide start date cannot be in the past';
        END IF;
        IF p_guide_from_date IS NOT NULL AND p_guide_to_date IS NOT NULL AND p_guide_to_date < p_guide_from_date THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Guide end date cannot be before start date';
        END IF;
        SELECT COST INTO v_guide_cost
          FROM GUIDE
         WHERE PH_NO = p_guide_ph_no AND NAME = p_guide_name AND CITY = p_to_city;
        IF v_guide_cost IS NULL THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Selected guide does not exist in destination city';
        END IF;
    ELSE
        SET p_guide_ph_no = NULL;
        SET p_guide_name = NULL;
        SET p_guide_from_date = NULL;
        SET p_guide_to_date = NULL;
    END IF;

    -- Optional Hotel
    IF p_hotel_name IS NOT NULL AND p_hotel_name <> '' THEN
        IF p_hotel_checkin IS NULL OR p_hotel_checkout IS NULL OR p_hotel_checkout < p_hotel_checkin THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Hotel check-out date cannot be before check-in date';
        END IF;
        IF p_hotel_checkin < CURDATE() THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Hotel check-in date cannot be in the past';
        END IF;
        SET v_hotel_nights = GREATEST(DATEDIFF(p_hotel_checkout, p_hotel_checkin), 1);
        SELECT PRICE_PER_NIGHT INTO v_hotel_price
          FROM HOTEL
         WHERE CITY = p_to_city AND NAME = p_hotel_name;
        IF v_hotel_price IS NULL THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Selected hotel does not exist in destination city';
        END IF;
        SET p_hotel_city = p_to_city;
    ELSE
        SET p_hotel_city = NULL;
        SET p_hotel_name = NULL;
        SET p_hotel_checkin = NULL;
        SET p_hotel_checkout = NULL;
        SET v_hotel_nights = 0;
    END IF;

    -- Transport & Hotel scale with seats/rooms; Guide is a flat trip fee + per-seat transport/hotel
    SET v_pkg_cost = GREATEST(v_transport_cost + (v_hotel_price * v_hotel_nights) + v_guide_cost, 1);
    SET v_total_before = ((v_transport_cost + (v_hotel_price * v_hotel_nights)) * p_num_seats) + v_guide_cost;

    IF p_discount_coupon IS NOT NULL AND p_discount_coupon <> '' THEN
        SELECT DISCOUNT_PERCENTAGE, VALIDITY_DATE, STUDENT_ONLY
          INTO v_pct, v_valid_date, v_student_only
          FROM DISCOUNT
         WHERE DISCOUNT_COUPON = p_discount_coupon;

        IF v_valid_date IS NULL THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid discount coupon';
        END IF;
        IF v_valid_date < CURDATE() THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Discount coupon has expired';
        END IF;
        IF v_student_only = TRUE AND v_user_type <> 'STUDENT' THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'This coupon is restricted to student accounts';
        END IF;
    ELSE
        SET p_discount_coupon = NULL;
        SET v_pct = 0;
    END IF;

    SET v_after_coupon = ROUND(v_total_before * (100 - v_pct) / 100);
    SET p_final_cost = GREATEST(v_after_coupon - (p_redeem_points * 10), 0);

    IF p_simulate_fail = TRUE THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Simulated payment gateway failure; custom booking rolled back';
    END IF;

    INSERT INTO TOUR_PACKAGE (
        FROM_CITY, TO_CITY, TRANSPORT_TYPE_ID, GUIDE_PH_NO, GUIDE_NAME,
        HOTEL_CITY, HOTEL_NAME, PACKAGE_COST, IS_CUSTOM, CREATED_BY_EMAIL
    ) VALUES (
        p_from_city, p_to_city, p_transport_type_id, p_guide_ph_no, p_guide_name,
        p_hotel_city, p_hotel_name, v_pkg_cost, TRUE, p_user_email
    );
    SET p_package_id = LAST_INSERT_ID();

    INSERT INTO PACKAGE_DEPARTURE (
        PACKAGE_ID, DEPARTURE_DATE, TOTAL_SEATS, AVAILABLE_SEATS, STATUS
    ) VALUES (
        p_package_id, v_main_date, 10, 10 - p_num_seats, IF(10 - p_num_seats = 0, 'FULL', 'OPEN')
    );
    SET v_departure_id = LAST_INSERT_ID();

    INSERT INTO BOOKING (
        USER_EMAIL, PACKAGE_ID, DEPARTURE_ID, NUM_SEATS,
        TRAVEL_DATE, HOTEL_CHECKIN, HOTEL_CHECKOUT, GUIDE_FROM_DATE, GUIDE_TO_DATE,
        DISCOUNT_COUPON, POINTS_REDEEMED, FINAL_COST, BOOKING_STATUS
    ) VALUES (
        p_user_email, p_package_id, v_departure_id, p_num_seats,
        v_main_date, p_hotel_checkin, p_hotel_checkout, p_guide_from_date, p_guide_to_date,
        p_discount_coupon, p_redeem_points, p_final_cost, 'CONFIRMED'
    );
    SET p_booking_id = LAST_INSERT_ID();

    IF p_redeem_points > 0 THEN
        IF v_user_type = 'STUDENT' THEN
            UPDATE CUSTOMER_STUDENT SET LOYAL_POINTS = LOYAL_POINTS - p_redeem_points WHERE EMAIL_ID = p_user_email;
        ELSEIF v_user_type = 'GENERAL' THEN
            UPDATE CUSTOMER_GENERAL SET LOYAL_POINTS = LOYAL_POINTS - p_redeem_points WHERE EMAIL_ID = p_user_email;
        END IF;
        INSERT INTO LOYALTY_LEDGER (USER_EMAIL, BOOKING_ID, POINTS_DELTA, REASON)
        VALUES (p_user_email, p_booking_id, -p_redeem_points, 'Redeemed at custom booking checkout');
    END IF;

    SET v_tx_ref = CONCAT('TXN-CUST-', p_booking_id, '-', REPLACE(UUID(), '-', ''));
    INSERT INTO PAYMENT (BOOKING_ID, AMOUNT, PAYMENT_METHOD, PAYMENT_STATUS, TRANSACTION_REF)
    VALUES (p_booking_id, p_final_cost, p_payment_method, 'SUCCESS', LEFT(v_tx_ref, 64));

    SET p_message = 'Custom package created and booking confirmed';
    COMMIT;
END//

DELIMITER ;
