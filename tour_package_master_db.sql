-- =====================================================================
-- TOUR PACKAGE MANAGEMENT SYSTEM - MASTER DATABASE SCRIPT (REVISED)
-- =====================================================================
-- Target DBMS : MySQL 8.0.16+ (InnoDB). CHECK constraints are only
--               enforced from 8.0.16 onward; older versions ignore them.
-- How to run  : mysql -u <user> -p <database> < tour_package_master_db.sql
--               (or MySQL Workbench). The script uses DELIMITER, which is
--               a client feature: drivers such as mysql2 / JDBC cannot run
--               this whole file in one call, so run it with the CLI or
--               Workbench once, then let the app connect to the finished DB.
-- Re-runnable : Yes. Everything is dropped in dependency order first.
--
-- Contents
--   0. Reset (drop views/tables)
--   1. Location & transport tables
--   2. Discounts
--   3. Authentication & customer profiles
--   4. Guides & guide reviews
--   5. Hotels & hotel reviews
--   6. Tourist spots & spot reviews
--   7. Tour packages
--   8. Bookings
--   9. Indexes
--  10. Triggers (business rules)
--  11. Seed data
--  12. Views
--  13. Smoke tests
--
-- Design notes for the backend team
--   * Passwords: PASSWORD_HASH must hold a bcrypt/argon2 hash made by the
--     backend. Never store plaintext. Seed values are placeholders only.
--   * Booking price: the BEFORE INSERT trigger on BOOKING calculates
--     FINAL_COST from the package price and the coupon. Insert any
--     placeholder (use 0); the trigger overwrites it.
--   * Ratings: RATING columns on GUIDE / HOTEL / SPOTS are summary values
--     maintained automatically from the *_REVIEW tables. Do NOT update
--     them from application code.
--   * Never hard-delete users who have reviews. MySQL does not fire
--     triggers for rows removed by ON DELETE CASCADE, so the summary
--     ratings would go stale. Deactivate users instead of deleting them.
--   * Bookings are financial history: never delete them. Set
--     BOOKING_STATUS = 'CANCELLED' (loyalty points are adjusted by trigger).
-- =====================================================================


-- ---------------------------------------------------------------------
-- 0. RESET
--    Drop order matters: children first, parents last. The original
--    script forgot TOUR_PACKAGE and the view, which broke re-runs.
--    Dropping a table also drops the triggers attached to it.
-- ---------------------------------------------------------------------
DROP VIEW  IF EXISTS VW_PACKAGE_DETAILS;
DROP TABLE IF EXISTS BOOKING;
DROP TABLE IF EXISTS TOUR_PACKAGE;
DROP TABLE IF EXISTS SPOT_REVIEW;
DROP TABLE IF EXISTS SPOTS;
DROP TABLE IF EXISTS HOTEL_REVIEW;
DROP TABLE IF EXISTS HOTEL;
DROP TABLE IF EXISTS GUIDE_REVIEW;
DROP TABLE IF EXISTS GUIDE;
DROP TABLE IF EXISTS CUSTOMER_GENERAL;
DROP TABLE IF EXISTS CUSTOMER_STUDENT;
DROP TABLE IF EXISTS USER_AUTH;
DROP TABLE IF EXISTS DISCOUNT;
DROP TABLE IF EXISTS TRANSPORT_TYPE;
DROP TABLE IF EXISTS CITY;


-- ---------------------------------------------------------------------
-- 1. LOCATION & TRANSPORTATION
-- ---------------------------------------------------------------------

-- Available travel routes. One row = one directed route (From -> To).
-- 'New York -> Boston' and 'Boston -> New York' are separate rows.
CREATE TABLE CITY (
    FROM_CITY VARCHAR(30) NOT NULL,
    TO_CITY   VARCHAR(30) NOT NULL,
    PRIMARY KEY (FROM_CITY, TO_CITY),
    CONSTRAINT CHK_CITY_DIFFERENT CHECK (FROM_CITY <> TO_CITY)  -- a route must go somewhere
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Transport modes (BUS, TRAIN, AEROPLANE). IDs are fixed so the backend
-- can map them to constants.
CREATE TABLE TRANSPORT_TYPE (
    ID   INT         NOT NULL PRIMARY KEY,
    NAME VARCHAR(15) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ---------------------------------------------------------------------
-- 2. DISCOUNTS & PROMOTIONS
-- ---------------------------------------------------------------------

-- Coupon codes. A coupon is usable while VALIDITY_DATE >= today
-- (checked by the BOOKING trigger in section 10).
CREATE TABLE DISCOUNT (
    DISCOUNT_COUPON     VARCHAR(20) NOT NULL PRIMARY KEY,
    DISCOUNT_PERCENTAGE INT         NOT NULL,
    VALIDITY_DATE       DATE        NOT NULL,
    CONSTRAINT CHK_DISCOUNT_PCT CHECK (DISCOUNT_PERCENTAGE BETWEEN 1 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ---------------------------------------------------------------------
-- 3. AUTHENTICATION & CUSTOMER PROFILES
-- ---------------------------------------------------------------------

-- One row per account (login/signup for both user kinds).
-- USER_TYPE decides which profile table holds the user's details.
CREATE TABLE USER_AUTH (
    EMAIL_ID      VARCHAR(50)  NOT NULL PRIMARY KEY,
    PASSWORD_HASH VARCHAR(255) NOT NULL,                       -- hash only, never plaintext
    USER_TYPE     VARCHAR(10)  NOT NULL,
    CREATED_AT    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT CHK_USER_TYPE CHECK (USER_TYPE IN ('STUDENT', 'GENERAL'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Profile for USER_TYPE = 'STUDENT'. Shares its key with USER_AUTH (1:1).
-- A trigger (section 10) stops a non-student account from landing here.
CREATE TABLE CUSTOMER_STUDENT (
    EMAIL_ID     VARCHAR(50) NOT NULL PRIMARY KEY,
    NAME         VARCHAR(50) NOT NULL,
    AGE          INT         NOT NULL,
    COLLEGE_NAME VARCHAR(50) NOT NULL,
    LOYAL_POINTS INT         NOT NULL DEFAULT 0,               -- maintained by booking triggers
    FOREIGN KEY (EMAIL_ID) REFERENCES USER_AUTH(EMAIL_ID) ON DELETE CASCADE,
    CONSTRAINT CHK_STUDENT_AGE    CHECK (AGE > 0),
    CONSTRAINT CHK_STUDENT_POINTS CHECK (LOYAL_POINTS >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Profile for USER_TYPE = 'GENERAL'.
CREATE TABLE CUSTOMER_GENERAL (
    EMAIL_ID     VARCHAR(50) NOT NULL PRIMARY KEY,
    NAME         VARCHAR(50) NOT NULL,
    AGE          INT         NOT NULL,
    LOYAL_POINTS INT         NOT NULL DEFAULT 0,               -- maintained by booking triggers
    FOREIGN KEY (EMAIL_ID) REFERENCES USER_AUTH(EMAIL_ID) ON DELETE CASCADE,
    CONSTRAINT CHK_GENERAL_AGE    CHECK (AGE > 0),
    CONSTRAINT CHK_GENERAL_POINTS CHECK (LOYAL_POINTS >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ---------------------------------------------------------------------
-- 4. GUIDES & REVIEWS
-- ---------------------------------------------------------------------

-- Tour guide profile. Primary key is (phone, name) as in the blueprint.
-- RATING is an average of GUIDE_REVIEW.RATING, kept in sync by triggers
-- (0 = no reviews yet). It is stored as a rounded integer.
-- CITY is the city the guide works in; it is checked against the
-- package's destination by a TOUR_PACKAGE trigger.
CREATE TABLE GUIDE (
    PH_NO          VARCHAR(15) NOT NULL,
    NAME           VARCHAR(50) NOT NULL,
    RATING         INT         NOT NULL DEFAULT 0,
    EMAIL_ID       VARCHAR(50) NOT NULL,
    CITY           VARCHAR(30) NOT NULL,
    COST           INT         NOT NULL,
    GUIDE_DURATION INT         NOT NULL,                       -- length of the guide service (use one unit consistently, e.g. hours)
    PRIMARY KEY (PH_NO, NAME),
    CONSTRAINT CHK_GUIDE_RATING   CHECK (RATING BETWEEN 0 AND 5),
    CONSTRAINT CHK_GUIDE_COST     CHECK (COST >= 0),
    CONSTRAINT CHK_GUIDE_DURATION CHECK (GUIDE_DURATION > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One review per (guide, user). The composite PK enforces that.
CREATE TABLE GUIDE_REVIEW (
    PH_NO      VARCHAR(15)  NOT NULL,
    GUIDE_NAME VARCHAR(50)  NOT NULL,
    EMAIL_ID   VARCHAR(50)  NOT NULL,
    REVIEW     VARCHAR(255) NOT NULL,
    RATING     INT          NOT NULL,
    PRIMARY KEY (PH_NO, GUIDE_NAME, EMAIL_ID),
    FOREIGN KEY (PH_NO, GUIDE_NAME) REFERENCES GUIDE(PH_NO, NAME) ON DELETE CASCADE,
    FOREIGN KEY (EMAIL_ID)          REFERENCES USER_AUTH(EMAIL_ID) ON DELETE CASCADE,
    CONSTRAINT CHK_GUIDE_REVIEW_RATING CHECK (RATING BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ---------------------------------------------------------------------
-- 5. HOTELS & REVIEWS
-- ---------------------------------------------------------------------

-- Hotels per city. RATING is the synced average of HOTEL_REVIEW.
-- REVIEW is a short descriptive blurb/headline about the hotel (not
-- synced). LOYAL_POINTS is the points value attached to the hotel;
-- the current triggers do not use it, it is left for the backend.
CREATE TABLE HOTEL (
    CITY         VARCHAR(30)  NOT NULL,
    NAME         VARCHAR(50)  NOT NULL,
    RATING       INT          NOT NULL DEFAULT 0,
    REVIEW       VARCHAR(255),
    LOYAL_POINTS INT          NOT NULL DEFAULT 0,
    PRIMARY KEY (CITY, NAME),
    CONSTRAINT CHK_HOTEL_RATING CHECK (RATING BETWEEN 0 AND 5),
    CONSTRAINT CHK_HOTEL_POINTS CHECK (LOYAL_POINTS >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE HOTEL_REVIEW (
    CITY     VARCHAR(30)  NOT NULL,
    NAME     VARCHAR(50)  NOT NULL,
    EMAIL_ID VARCHAR(50)  NOT NULL,
    REVIEW   VARCHAR(255) NOT NULL,
    RATING   INT          NOT NULL,
    PRIMARY KEY (CITY, NAME, EMAIL_ID),
    FOREIGN KEY (CITY, NAME) REFERENCES HOTEL(CITY, NAME) ON DELETE CASCADE,
    FOREIGN KEY (EMAIL_ID)   REFERENCES USER_AUTH(EMAIL_ID) ON DELETE CASCADE,
    CONSTRAINT CHK_HOTEL_REVIEW_RATING CHECK (RATING BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ---------------------------------------------------------------------
-- 6. TOURIST SPOTS & REVIEWS
-- ---------------------------------------------------------------------

-- Sightseeing spots in a destination city. RATING is the synced average
-- of SPOT_REVIEW; REVIEW is a short descriptive blurb (not synced).
CREATE TABLE SPOTS (
    TO_CITY   VARCHAR(30)  NOT NULL,
    SPOT_NAME VARCHAR(50)  NOT NULL,
    SPOT_COST INT          NOT NULL,                           -- entry cost, 0 = free
    REVIEW    VARCHAR(255),
    RATING    INT          NOT NULL DEFAULT 0,
    PRIMARY KEY (TO_CITY, SPOT_NAME),
    CONSTRAINT CHK_SPOT_COST   CHECK (SPOT_COST >= 0),
    CONSTRAINT CHK_SPOT_RATING CHECK (RATING BETWEEN 0 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE SPOT_REVIEW (
    TO_CITY   VARCHAR(30)  NOT NULL,
    SPOT_NAME VARCHAR(50)  NOT NULL,
    EMAIL_ID  VARCHAR(50)  NOT NULL,
    REVIEW    VARCHAR(255) NOT NULL,
    RATING    INT          NOT NULL,
    PRIMARY KEY (TO_CITY, SPOT_NAME, EMAIL_ID),
    FOREIGN KEY (TO_CITY, SPOT_NAME) REFERENCES SPOTS(TO_CITY, SPOT_NAME) ON DELETE CASCADE,
    FOREIGN KEY (EMAIL_ID)           REFERENCES USER_AUTH(EMAIL_ID) ON DELETE CASCADE,
    CONSTRAINT CHK_SPOT_REVIEW_RATING CHECK (RATING BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ---------------------------------------------------------------------
-- 7. TOUR PACKAGES
-- ---------------------------------------------------------------------

-- A bookable package = route + transport + guide + hotel + a price.
-- PACKAGE_COST is the base price set by the admin; transport and hotel
-- have no price columns of their own, so this value is entered manually.
-- No ON DELETE actions on purpose: a guide/hotel/route that is used in a
-- package cannot be deleted (RESTRICT is the MySQL default).
-- Extra rules (guide and hotel must be in TO_CITY) are in section 10.
CREATE TABLE TOUR_PACKAGE (
    PACKAGE_ID        INT         NOT NULL AUTO_INCREMENT PRIMARY KEY,
    FROM_CITY         VARCHAR(30) NOT NULL,
    TO_CITY           VARCHAR(30) NOT NULL,
    TRANSPORT_TYPE_ID INT         NOT NULL,
    GUIDE_PH_NO       VARCHAR(15) NOT NULL,
    GUIDE_NAME        VARCHAR(50) NOT NULL,
    HOTEL_CITY        VARCHAR(30) NOT NULL,
    HOTEL_NAME        VARCHAR(50) NOT NULL,
    PACKAGE_COST      INT         NOT NULL,
    CONSTRAINT FK_PACKAGE_CITY      FOREIGN KEY (FROM_CITY, TO_CITY)           REFERENCES CITY(FROM_CITY, TO_CITY),
    CONSTRAINT FK_PACKAGE_TRANSPORT FOREIGN KEY (TRANSPORT_TYPE_ID)            REFERENCES TRANSPORT_TYPE(ID),
    CONSTRAINT FK_PACKAGE_GUIDE     FOREIGN KEY (GUIDE_PH_NO, GUIDE_NAME)      REFERENCES GUIDE(PH_NO, NAME),
    CONSTRAINT FK_PACKAGE_HOTEL     FOREIGN KEY (HOTEL_CITY, HOTEL_NAME)       REFERENCES HOTEL(CITY, NAME),
    CONSTRAINT CHK_PACKAGE_COST     CHECK (PACKAGE_COST > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ---------------------------------------------------------------------
-- 8. BOOKINGS
-- ---------------------------------------------------------------------

-- One row per booking, so a user can book many packages over time.
-- FINAL_COST is calculated by the BEFORE INSERT trigger
-- (package price minus coupon percentage); insert 0 as a placeholder.
-- No ON DELETE actions: bookings are history and block deletion of the
-- user/package. Cancel with BOOKING_STATUS = 'CANCELLED' instead.
CREATE TABLE BOOKING (
    BOOKING_ID      INT         NOT NULL AUTO_INCREMENT PRIMARY KEY,
    USER_EMAIL      VARCHAR(50) NOT NULL,
    PACKAGE_ID      INT         NOT NULL,
    BOOKING_DATE    TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    TRAVEL_DATE     DATE        NOT NULL,
    DISCOUNT_COUPON VARCHAR(20) NULL,                          -- NULL = no coupon used
    FINAL_COST      INT         NOT NULL,
    BOOKING_STATUS  VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED',
    FOREIGN KEY (USER_EMAIL)      REFERENCES USER_AUTH(EMAIL_ID),
    FOREIGN KEY (PACKAGE_ID)      REFERENCES TOUR_PACKAGE(PACKAGE_ID),
    FOREIGN KEY (DISCOUNT_COUPON) REFERENCES DISCOUNT(DISCOUNT_COUPON),
    CONSTRAINT CHK_BOOKING_STATUS CHECK (BOOKING_STATUS IN ('PENDING', 'CONFIRMED', 'CANCELLED')),
    CONSTRAINT CHK_BOOKING_COST   CHECK (FINAL_COST >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ---------------------------------------------------------------------
-- 9. INDEXES
--    MySQL already indexes every primary key and foreign key, and any
--    index that starts with a PK's first column is redundant. So the
--    original IDX_HOTEL_CITY (HOTEL PK starts with CITY) was removed.
-- ---------------------------------------------------------------------

-- Package search by route (home page search: from -> to)
CREATE INDEX IDX_PACKAGE_ROUTE ON TOUR_PACKAGE (FROM_CITY, TO_CITY);
-- Package filtering/sorting by price
CREATE INDEX IDX_PACKAGE_COST ON TOUR_PACKAGE (PACKAGE_COST);
-- "Guides in city X" lookups
CREATE INDEX IDX_GUIDE_CITY ON GUIDE (CITY);
-- "My bookings", newest first
CREATE INDEX IDX_BOOKING_USER_DATE ON BOOKING (USER_EMAIL, BOOKING_DATE);


-- ---------------------------------------------------------------------
-- 10. TRIGGERS (automated business rules)
--     Errors are raised with SIGNAL SQLSTATE '45000'. The backend can
--     catch error 1644 (ER_SIGNAL_EXCEPTION) and show MESSAGE_TEXT.
-- ---------------------------------------------------------------------

DELIMITER //

-- ===== 10.1 Account / profile consistency =============================

-- A student profile may only be created for a STUDENT account.
CREATE TRIGGER TRG_STUDENT_PROFILE_BI
BEFORE INSERT ON CUSTOMER_STUDENT
FOR EACH ROW
BEGIN
    DECLARE v_type VARCHAR(10) DEFAULT NULL;
    SELECT USER_TYPE INTO v_type FROM USER_AUTH WHERE EMAIL_ID = NEW.EMAIL_ID;
    -- If the account does not exist at all, the foreign key reports it.
    IF v_type IS NOT NULL AND v_type <> 'STUDENT' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Account is not a STUDENT account';
    END IF;
END//

-- A general profile may only be created for a GENERAL account.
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

-- The account type is fixed once created; changing it would orphan the
-- profile row in the other table.
CREATE TRIGGER TRG_USER_AUTH_BU
BEFORE UPDATE ON USER_AUTH
FOR EACH ROW
BEGIN
    IF NEW.USER_TYPE <> OLD.USER_TYPE THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'USER_TYPE cannot be changed after signup';
    END IF;
END//


-- ===== 10.2 Package consistency =======================================

-- The guide and the hotel of a package must be located in the package's
-- destination city. Runs on insert and on update.
CREATE TRIGGER TRG_PACKAGE_BI
BEFORE INSERT ON TOUR_PACKAGE
FOR EACH ROW
BEGIN
    DECLARE v_guide_city VARCHAR(30) DEFAULT NULL;
    SELECT CITY INTO v_guide_city
      FROM GUIDE
     WHERE PH_NO = NEW.GUIDE_PH_NO AND NAME = NEW.GUIDE_NAME;

    IF v_guide_city IS NOT NULL AND v_guide_city <> NEW.TO_CITY THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Guide does not work in the destination city';
    END IF;
    IF NEW.HOTEL_CITY <> NEW.TO_CITY THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Hotel is not in the destination city';
    END IF;
END//

CREATE TRIGGER TRG_PACKAGE_BU
BEFORE UPDATE ON TOUR_PACKAGE
FOR EACH ROW
BEGIN
    DECLARE v_guide_city VARCHAR(30) DEFAULT NULL;
    SELECT CITY INTO v_guide_city
      FROM GUIDE
     WHERE PH_NO = NEW.GUIDE_PH_NO AND NAME = NEW.GUIDE_NAME;

    IF v_guide_city IS NOT NULL AND v_guide_city <> NEW.TO_CITY THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Guide does not work in the destination city';
    END IF;
    IF NEW.HOTEL_CITY <> NEW.TO_CITY THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Hotel is not in the destination city';
    END IF;
END//


-- ===== 10.3 Booking validation and price calculation ==================

-- Runs before every new booking:
--   1. travel date must not be in the past
--   2. coupon (if any) must exist and not be expired
--   3. FINAL_COST is calculated here, so the stored price can never
--      disagree with the package price and coupon, whatever the backend sends.
CREATE TRIGGER TRG_BOOKING_BI
BEFORE INSERT ON BOOKING
FOR EACH ROW
BEGIN
    DECLARE v_pkg_cost INT  DEFAULT NULL;
    DECLARE v_pct      INT  DEFAULT NULL;
    DECLARE v_valid    DATE DEFAULT NULL;

    IF NEW.TRAVEL_DATE < CURDATE() THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Travel date cannot be in the past';
    END IF;

    SELECT PACKAGE_COST INTO v_pkg_cost
      FROM TOUR_PACKAGE
     WHERE PACKAGE_ID = NEW.PACKAGE_ID;

    IF v_pkg_cost IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Tour package does not exist';
    END IF;

    IF NEW.DISCOUNT_COUPON IS NULL THEN
        SET NEW.FINAL_COST = v_pkg_cost;
    ELSE
        SELECT DISCOUNT_PERCENTAGE, VALIDITY_DATE INTO v_pct, v_valid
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

        SET NEW.FINAL_COST = ROUND(v_pkg_cost * (100 - v_pct) / 100);
    END IF;
END//


-- ===== 10.4 Loyalty points ============================================
-- Points are only earned by CONFIRMED bookings:
--   student = 10 points, general customer = 15 points per booking.
-- Only one of the two UPDATEs below matches a row, because an email
-- exists in exactly one profile table (see 10.1).

-- New booking inserted already CONFIRMED (the default) -> award points
CREATE TRIGGER TRG_LOYALTY_BOOKING_AI
AFTER INSERT ON BOOKING
FOR EACH ROW
BEGIN
    IF NEW.BOOKING_STATUS = 'CONFIRMED' THEN
        UPDATE CUSTOMER_STUDENT
           SET LOYAL_POINTS = LOYAL_POINTS + 10
         WHERE EMAIL_ID = NEW.USER_EMAIL;

        UPDATE CUSTOMER_GENERAL
           SET LOYAL_POINTS = LOYAL_POINTS + 15
         WHERE EMAIL_ID = NEW.USER_EMAIL;
    END IF;
END//

-- Status changes:
--   PENDING/CANCELLED -> CONFIRMED : award points
--   CONFIRMED -> PENDING/CANCELLED : take the points back (never below 0)
CREATE TRIGGER TRG_LOYALTY_BOOKING_AU
AFTER UPDATE ON BOOKING
FOR EACH ROW
BEGIN
    IF OLD.BOOKING_STATUS <> 'CONFIRMED' AND NEW.BOOKING_STATUS = 'CONFIRMED' THEN
        UPDATE CUSTOMER_STUDENT
           SET LOYAL_POINTS = LOYAL_POINTS + 10
         WHERE EMAIL_ID = NEW.USER_EMAIL;

        UPDATE CUSTOMER_GENERAL
           SET LOYAL_POINTS = LOYAL_POINTS + 15
         WHERE EMAIL_ID = NEW.USER_EMAIL;

    ELSEIF OLD.BOOKING_STATUS = 'CONFIRMED' AND NEW.BOOKING_STATUS <> 'CONFIRMED' THEN
        UPDATE CUSTOMER_STUDENT
           SET LOYAL_POINTS = GREATEST(LOYAL_POINTS - 10, 0)
         WHERE EMAIL_ID = NEW.USER_EMAIL;

        UPDATE CUSTOMER_GENERAL
           SET LOYAL_POINTS = GREATEST(LOYAL_POINTS - 15, 0)
         WHERE EMAIL_ID = NEW.USER_EMAIL;
    END IF;
END//


-- ===== 10.5 Rating sync: GUIDE <- GUIDE_REVIEW ========================
-- After a review is added, changed or removed, recompute the average
-- (rounded to an integer; 0 when no reviews remain). Reviews are
-- identified by their keys; the key columns are not expected to change.

CREATE TRIGGER TRG_GUIDE_RATING_AI
AFTER INSERT ON GUIDE_REVIEW
FOR EACH ROW
BEGIN
    UPDATE GUIDE G
       SET G.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING)), 0)
                         FROM GUIDE_REVIEW R
                        WHERE R.PH_NO = NEW.PH_NO AND R.GUIDE_NAME = NEW.GUIDE_NAME)
     WHERE G.PH_NO = NEW.PH_NO AND G.NAME = NEW.GUIDE_NAME;
END//

CREATE TRIGGER TRG_GUIDE_RATING_AU
AFTER UPDATE ON GUIDE_REVIEW
FOR EACH ROW
BEGIN
    UPDATE GUIDE G
       SET G.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING)), 0)
                         FROM GUIDE_REVIEW R
                        WHERE R.PH_NO = NEW.PH_NO AND R.GUIDE_NAME = NEW.GUIDE_NAME)
     WHERE G.PH_NO = NEW.PH_NO AND G.NAME = NEW.GUIDE_NAME;
END//

CREATE TRIGGER TRG_GUIDE_RATING_AD
AFTER DELETE ON GUIDE_REVIEW
FOR EACH ROW
BEGIN
    UPDATE GUIDE G
       SET G.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING)), 0)
                         FROM GUIDE_REVIEW R
                        WHERE R.PH_NO = OLD.PH_NO AND R.GUIDE_NAME = OLD.GUIDE_NAME)
     WHERE G.PH_NO = OLD.PH_NO AND G.NAME = OLD.GUIDE_NAME;
END//


-- ===== 10.6 Rating sync: HOTEL <- HOTEL_REVIEW ========================

CREATE TRIGGER TRG_HOTEL_RATING_AI
AFTER INSERT ON HOTEL_REVIEW
FOR EACH ROW
BEGIN
    UPDATE HOTEL H
       SET H.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING)), 0)
                         FROM HOTEL_REVIEW R
                        WHERE R.CITY = NEW.CITY AND R.NAME = NEW.NAME)
     WHERE H.CITY = NEW.CITY AND H.NAME = NEW.NAME;
END//

CREATE TRIGGER TRG_HOTEL_RATING_AU
AFTER UPDATE ON HOTEL_REVIEW
FOR EACH ROW
BEGIN
    UPDATE HOTEL H
       SET H.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING)), 0)
                         FROM HOTEL_REVIEW R
                        WHERE R.CITY = NEW.CITY AND R.NAME = NEW.NAME)
     WHERE H.CITY = NEW.CITY AND H.NAME = NEW.NAME;
END//

CREATE TRIGGER TRG_HOTEL_RATING_AD
AFTER DELETE ON HOTEL_REVIEW
FOR EACH ROW
BEGIN
    UPDATE HOTEL H
       SET H.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING)), 0)
                         FROM HOTEL_REVIEW R
                        WHERE R.CITY = OLD.CITY AND R.NAME = OLD.NAME)
     WHERE H.CITY = OLD.CITY AND H.NAME = OLD.NAME;
END//


-- ===== 10.7 Rating sync: SPOTS <- SPOT_REVIEW =========================

CREATE TRIGGER TRG_SPOT_RATING_AI
AFTER INSERT ON SPOT_REVIEW
FOR EACH ROW
BEGIN
    UPDATE SPOTS S
       SET S.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING)), 0)
                         FROM SPOT_REVIEW R
                        WHERE R.TO_CITY = NEW.TO_CITY AND R.SPOT_NAME = NEW.SPOT_NAME)
     WHERE S.TO_CITY = NEW.TO_CITY AND S.SPOT_NAME = NEW.SPOT_NAME;
END//

CREATE TRIGGER TRG_SPOT_RATING_AU
AFTER UPDATE ON SPOT_REVIEW
FOR EACH ROW
BEGIN
    UPDATE SPOTS S
       SET S.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING)), 0)
                         FROM SPOT_REVIEW R
                        WHERE R.TO_CITY = NEW.TO_CITY AND R.SPOT_NAME = NEW.SPOT_NAME)
     WHERE S.TO_CITY = NEW.TO_CITY AND S.SPOT_NAME = NEW.SPOT_NAME;
END//

CREATE TRIGGER TRG_SPOT_RATING_AD
AFTER DELETE ON SPOT_REVIEW
FOR EACH ROW
BEGIN
    UPDATE SPOTS S
       SET S.RATING = (SELECT COALESCE(ROUND(AVG(R.RATING)), 0)
                         FROM SPOT_REVIEW R
                        WHERE R.TO_CITY = OLD.TO_CITY AND R.SPOT_NAME = OLD.SPOT_NAME)
     WHERE S.TO_CITY = OLD.TO_CITY AND S.SPOT_NAME = OLD.SPOT_NAME;
END//

DELIMITER ;


-- ---------------------------------------------------------------------
-- 11. SEED / SAMPLE DATA (for testing APIs and UI)
--     Inserted in dependency order, AFTER the triggers exist, so the
--     seed data also exercises the triggers:
--       * ratings on GUIDE / HOTEL / SPOTS come from the review rows
--       * FINAL_COST and loyalty points come from the booking rows
--     Dates are relative to today, so the script never goes stale.
-- ---------------------------------------------------------------------

-- Transport modes (IDs are constants the backend may rely on)
INSERT INTO TRANSPORT_TYPE (ID, NAME) VALUES
    (1, 'BUS'), (2, 'TRAIN'), (3, 'AEROPLANE');

-- Routes
INSERT INTO CITY (FROM_CITY, TO_CITY) VALUES
    ('New York', 'Boston'),
    ('Chicago',  'Miami');

-- Coupons: one long-valid, one mid-term, one deliberately EXPIRED
-- (to test that expired coupons are rejected).
INSERT INTO DISCOUNT (DISCOUNT_COUPON, DISCOUNT_PERCENTAGE, VALIDITY_DATE) VALUES
    ('STUDENT10', 10, DATE_ADD(CURDATE(), INTERVAL 365 DAY)),
    ('SUMMER20',  20, DATE_ADD(CURDATE(), INTERVAL 180 DAY)),
    ('EXPIRED10', 10, '2020-12-31');

-- Accounts (PASSWORD_HASH values are placeholders, not real hashes)
INSERT INTO USER_AUTH (EMAIL_ID, PASSWORD_HASH, USER_TYPE) VALUES
    ('alex@college.edu',  'hashed_pass_student',  'STUDENT'),
    ('sam@college.edu',   'hashed_pass_student2', 'STUDENT'),
    ('jane@gmail.com',    'hashed_pass_general',  'GENERAL'),
    ('maria@gmail.com',   'hashed_pass_general2', 'GENERAL');

-- Profiles. LOYAL_POINTS start at 0; confirmed bookings below add points.
INSERT INTO CUSTOMER_STUDENT (EMAIL_ID, NAME, AGE, COLLEGE_NAME, LOYAL_POINTS) VALUES
    ('alex@college.edu', 'Alex Smith', 20, 'State Tech', 0),
    ('sam@college.edu',  'Sam Patel',  22, 'City University', 0);

INSERT INTO CUSTOMER_GENERAL (EMAIL_ID, NAME, AGE, LOYAL_POINTS) VALUES
    ('jane@gmail.com',  'Jane Doe',     28, 0),
    ('maria@gmail.com', 'Maria Gomez',  35, 0);

-- Guides (RATING left at default 0; set by the review triggers)
INSERT INTO GUIDE (PH_NO, NAME, EMAIL_ID, CITY, COST, GUIDE_DURATION) VALUES
    ('9876543210', 'John Guide',  'john@guide.com', 'Boston', 500, 3),
    ('9123456780', 'Mia Rivera',  'mia@guide.com',  'Miami',  650, 4);

-- Hotels (RATING set by triggers; REVIEW is the hotel's short blurb)
INSERT INTO HOTEL (CITY, NAME, REVIEW, LOYAL_POINTS) VALUES
    ('Boston', 'Grand Plaza', 'Great location and service', 20),
    ('Miami',  'Ocean View',  'Beachfront rooms',           15);

-- Tourist spots (RATING set by triggers)
INSERT INTO SPOTS (TO_CITY, SPOT_NAME, SPOT_COST, REVIEW) VALUES
    ('Boston', 'Freedom Trail',  50, 'Historical and fun walk'),
    ('Boston', 'Boston Common',   0, 'Central public park'),
    ('Miami',  'South Beach',     0, 'Famous beach and nightlife'),
    ('Miami',  'Vizcaya Museum', 25, 'Historic villa and gardens');

-- Reviews (these fire the rating-sync triggers)
INSERT INTO GUIDE_REVIEW (PH_NO, GUIDE_NAME, EMAIL_ID, REVIEW, RATING) VALUES
    ('9876543210', 'John Guide', 'alex@college.edu', 'Knowledgeable and friendly', 5),
    ('9876543210', 'John Guide', 'jane@gmail.com',   'Good, a bit rushed',         4),
    ('9123456780', 'Mia Rivera', 'maria@gmail.com',  'Great local stories',        5);

INSERT INTO HOTEL_REVIEW (CITY, NAME, EMAIL_ID, REVIEW, RATING) VALUES
    ('Boston', 'Grand Plaza', 'alex@college.edu', 'Clean rooms, central',   4),
    ('Boston', 'Grand Plaza', 'jane@gmail.com',   'Excellent breakfast',    5),
    ('Miami',  'Ocean View',  'maria@gmail.com',  'Lovely view, noisy bar', 3);

INSERT INTO SPOT_REVIEW (TO_CITY, SPOT_NAME, EMAIL_ID, REVIEW, RATING) VALUES
    ('Boston', 'Freedom Trail',  'alex@college.edu', 'Loved the history', 5),
    ('Boston', 'Freedom Trail',  'jane@gmail.com',   'Long but worth it', 4),
    ('Miami',  'South Beach',    'maria@gmail.com',  'Crowded, fun',      4);

-- Packages. PACKAGE_ID is auto-generated: 1, 2, 3.
--   1 = New York -> Boston by TRAIN
--   2 = New York -> Boston by BUS
--   3 = Chicago  -> Miami  by AEROPLANE
INSERT INTO TOUR_PACKAGE
    (FROM_CITY, TO_CITY, TRANSPORT_TYPE_ID, GUIDE_PH_NO, GUIDE_NAME, HOTEL_CITY, HOTEL_NAME, PACKAGE_COST)
VALUES
    ('New York', 'Boston', 2, '9876543210', 'John Guide', 'Boston', 'Grand Plaza', 3500),
    ('New York', 'Boston', 1, '9876543210', 'John Guide', 'Boston', 'Grand Plaza', 2200),
    ('Chicago',  'Miami',  3, '9123456780', 'Mia Rivera', 'Miami',  'Ocean View',  6200);

-- Bookings. FINAL_COST 0 is a placeholder; the trigger calculates it.
-- Expected results:
--   alex  pkg 1 + STUDENT10 -> 3150, CONFIRMED -> alex +10 points
--   jane  pkg 2, no coupon  -> 2200, CONFIRMED -> jane +15 points
--   sam   pkg 3 + SUMMER20  -> 4960, PENDING   -> no points yet
--   maria pkg 3, no coupon  -> 6200, CONFIRMED -> maria +15 points
INSERT INTO BOOKING (USER_EMAIL, PACKAGE_ID, TRAVEL_DATE, DISCOUNT_COUPON, FINAL_COST, BOOKING_STATUS) VALUES
    ('alex@college.edu', 1, DATE_ADD(CURDATE(), INTERVAL 30 DAY), 'STUDENT10', 0, 'CONFIRMED'),
    ('jane@gmail.com',   2, DATE_ADD(CURDATE(), INTERVAL 45 DAY), NULL,        0, 'CONFIRMED'),
    ('sam@college.edu',  3, DATE_ADD(CURDATE(), INTERVAL 60 DAY), 'SUMMER20',   0, 'PENDING'),
    ('maria@gmail.com',  3, DATE_ADD(CURDATE(), INTERVAL 90 DAY), NULL,        0, 'CONFIRMED');


-- ---------------------------------------------------------------------
-- 12. VIEWS (simplify queries for backend developers)
-- ---------------------------------------------------------------------

-- Flat listing of packages for UI cards: route, transport name, guide,
-- hotel and the price. Includes the synced guide/hotel ratings.
CREATE VIEW VW_PACKAGE_DETAILS AS
SELECT
    TP.PACKAGE_ID,
    TP.FROM_CITY,
    TP.TO_CITY,
    TT.NAME   AS TRANSPORT_METHOD,
    TP.GUIDE_NAME,
    G.PH_NO   AS GUIDE_PHONE,
    G.COST    AS GUIDE_COST,
    G.RATING  AS GUIDE_RATING,
    TP.HOTEL_NAME,
    H.RATING  AS HOTEL_RATING,
    TP.PACKAGE_COST
FROM TOUR_PACKAGE   TP
JOIN TRANSPORT_TYPE TT ON TP.TRANSPORT_TYPE_ID = TT.ID
JOIN GUIDE          G  ON TP.GUIDE_PH_NO = G.PH_NO AND TP.GUIDE_NAME = G.NAME
JOIN HOTEL          H  ON TP.HOTEL_CITY  = H.CITY  AND TP.HOTEL_NAME = H.NAME;


-- ---------------------------------------------------------------------
-- 13. SMOKE TESTS
--     Run these after the script to confirm everything works.
-- ---------------------------------------------------------------------

-- 13.1 Package listing view works (expect 3 rows)
SELECT * FROM VW_PACKAGE_DETAILS;

-- 13.2 Bookings priced by the trigger (expect 3150, 2200, 4960, 6200)
SELECT BOOKING_ID, USER_EMAIL, PACKAGE_ID, DISCOUNT_COUPON, FINAL_COST, BOOKING_STATUS
  FROM BOOKING ORDER BY BOOKING_ID;

-- 13.3 Loyalty points (expect alex 10, sam 0, jane 15, maria 15)
SELECT EMAIL_ID, LOYAL_POINTS FROM CUSTOMER_STUDENT
UNION ALL
SELECT EMAIL_ID, LOYAL_POINTS FROM CUSTOMER_GENERAL;

-- 13.4 Ratings synced from reviews
--      (expect John Guide 5 [avg 4.5 rounded], Mia 5; Grand Plaza 5 [avg 4.5 rounded], Ocean View 3;
--       Freedom Trail 5 [avg 4.5 rounded], South Beach 4, others 0)
SELECT 'GUIDE' AS KIND, NAME AS ITEM, RATING FROM GUIDE
UNION ALL SELECT 'HOTEL', NAME, RATING FROM HOTEL
UNION ALL SELECT 'SPOT',  SPOT_NAME, RATING FROM SPOTS;

-- 13.5 Negative tests: each statement below SHOULD FAIL.
--      Uncomment one at a time to check the rules.
--
-- -- expired coupon
-- INSERT INTO BOOKING (USER_EMAIL, PACKAGE_ID, TRAVEL_DATE, DISCOUNT_COUPON, FINAL_COST)
--   VALUES ('jane@gmail.com', 1, DATE_ADD(CURDATE(), INTERVAL 10 DAY), 'EXPIRED10', 0);
--
-- -- travel date in the past
-- INSERT INTO BOOKING (USER_EMAIL, PACKAGE_ID, TRAVEL_DATE, FINAL_COST)
--   VALUES ('jane@gmail.com', 1, '2020-01-01', 0);
--
-- -- student profile for a GENERAL account
-- INSERT INTO CUSTOMER_STUDENT (EMAIL_ID, NAME, AGE, COLLEGE_NAME)
--   VALUES ('jane@gmail.com', 'Jane Doe', 28, 'State Tech');
--
-- -- guide is in Miami but destination is Boston
-- INSERT INTO TOUR_PACKAGE (FROM_CITY, TO_CITY, TRANSPORT_TYPE_ID, GUIDE_PH_NO, GUIDE_NAME, HOTEL_CITY, HOTEL_NAME, PACKAGE_COST)
--   VALUES ('New York', 'Boston', 1, '9123456780', 'Mia Rivera', 'Boston', 'Grand Plaza', 1000);
--
-- -- rating out of range
-- INSERT INTO HOTEL_REVIEW (CITY, NAME, EMAIL_ID, REVIEW, RATING)
--   VALUES ('Miami', 'Ocean View', 'jane@gmail.com', 'Bad rating value', 9);

-- 13.6 Cancellation takes loyalty points back (alex goes 10 -> 0).
--      Uncomment to try, then re-run section 13.3.
-- UPDATE BOOKING SET BOOKING_STATUS = 'CANCELLED' WHERE BOOKING_ID = 1;

-- =====================================================================
-- END OF SCRIPT
-- =====================================================================
