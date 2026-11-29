<p align="center">
  <img src="./assets/sanchari-logo.svg" alt="SANCHARI — Tour Package &amp; Travel Management System" width="880" />
</p>

# SANCHARI — Tour Package & Travel Management System

A full-stack **Tour Package & Travel Management System** built with **React + Vite**, **Flask REST API**, and **MySQL 8.0**. Designed around a terminal-native monospaced UI (`OpenCodeDESIGN.md`) and backed by ACID stored procedures, triggers, views, `CHECK` constraints, and least-privilege MySQL connection pools.

---

## [+] Core Features

### Travelers (`STUDENT` & `GENERAL`)
- **Curated Package Catalog**: Browse 52 Indian destinations (prioritizing Jabalpur routes first) with popularity sorting, transport/price/rating filters, and incremental pagination (`Show More`).
- **Custom Package Builder**: Assemble custom trips with optional Transport (filtered to real geographically possible modes per route via `ROUTE_TRANSPORT`), Hotel (check-in/out date validation), and Local Guide.
- **Atomic Seat Reservations & Simulated Payment**: Bookings execute inside `SP_CREATE_BOOKING` / `SP_CREATE_CUSTOM_BOOKING` with row-level `FOR UPDATE` locking and optional gateway-failure rollback testing.
- **Loyalty Points & Ledger**: Earn **5% of booking amount** on confirmed/completed bookings (`TRG_LOYALTY_BOOKING_AI` / `AU`), redeem points (`1 pt = ₹10`), and inspect live balances via `VW_USER_POINTS_BALANCE` and `LOYALTY_LEDGER`.
- **Student-Exclusive Hidden Gems & Alumni Reviews**: `STUDENT` accounts can explore nearby less-travelled spots (defaulting to Jabalpur single-day trips near IIITDM Jabalpur) with senior batch reviews and one-click package links; hidden from `GENERAL` logins.
- **Review Gating & Trip Reports**: Guide, hotel, and spot reviews are enforced by MySQL `BEFORE INSERT` triggers requiring a `COMPLETED` trip; travelers can submit categorized trip reports to admins.

### Vendors (`VENDOR`)
- Register as **Hotel Owner**, **Tour Guide**, or **Both**, list hotels/guides, update pricing/duration, view assigned customer bookings, and cancel bookings with mandatory reasons (`SP_VENDOR_CANCEL_BOOKING`, issuing full refunds + loyalty point restoration and penalizing repeated guide cancellations).

### Administrators (`ADMIN`)
- **Overview Reports**: Switchable analytics tabs powered by read-only SQL views (`VW_REPORT_TOP_GUIDES`, `VW_REPORT_MONTHLY_REVENUE`, `VW_REPORT_POPULAR_ROUTES`).
- **Catalog & Departures**: Symmetrical management forms to add routes, departures, guides, hotels, spots, and pre-built packages.
- **Coupons Management**: Create, view, alter inline, and drop discount coupons (`DISCOUNT`) with student-only flags and expiry dates.
- **Customers, Vendors & Bookings Directory**: Tabbed directory of vendors (with expandable owned hotels/guides), student customers, general customers, and full booking history with quick links to each customer's completed bookings.
- **Trip Reports, Cancellations & Audit Log**: Triage traveler reports, inspect vendor/customer cancellations, and search/sort `AUDIT_LOG`.

---

## [+] Database Architecture

| Layer | Implementation |
|---|---|
| **Schema & Constraints** | [Backend/sql/01_schema.sql](Backend/sql/01_schema.sql) — 18 normalized tables including `ROUTE_TRANSPORT`, `CHECK` constraints for ages (`15–100` student, `18–120` general), phone lengths (`>= 10`), non-negative costs, and date order (`HOTEL_CHECKOUT >= HOTEL_CHECKIN`, `GUIDE_TO_DATE >= GUIDE_FROM_DATE`). |
| **Triggers & Procedures** | [Backend/sql/02_procedures_triggers.sql](Backend/sql/02_procedures_triggers.sql) — `SP_CREATE_BOOKING`, `SP_CREATE_CUSTOM_BOOKING`, `SP_CANCEL_BOOKING`, `SP_VENDOR_CANCEL_BOOKING`, `SP_COMPLETE_PAST_TRIPS`, review-gating triggers, exact average-rating triggers, 5% loyalty triggers, and audit triggers. |
| **Views** | [Backend/sql/03_views_reports.sql](Backend/sql/03_views_reports.sql) — `VW_PACKAGE_DETAILS`, `VW_USER_POINTS_BALANCE`, `VW_REPORT_TOP_GUIDES`, `VW_REPORT_MONTHLY_REVENUE`, `VW_REPORT_POPULAR_ROUTES`. |
| **Role-Based DB Users** | [Backend/sql/04_roles_users.sql](Backend/sql/04_roles_users.sql) — Least-privilege MySQL accounts: `sanchari_app`, `sanchari_admin`, and read-only `sanchari_reports`. |
| **Seed Data** | [Backend/sql/05_seed.sql](Backend/sql/05_seed.sql) — 52 Indian destinations, 535 spots (including 25 Jabalpur/Bhedaghat single-day campus trips), real per-route transport modes, guides, hotels, completed bookings, and 1,000+ reviews. |

---

## [+] Quick Start

### 1. Database Setup (MySQL 8.0)

Run in **PowerShell**:

```powershell
cd "Backend\sql"
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS sanchari_db; USE sanchari_db; SOURCE 01_schema.sql; SOURCE 02_procedures_triggers.sql; SOURCE 03_views_reports.sql; SOURCE 04_roles_users.sql; SOURCE 05_seed.sql;"
```

### 2. Backend Setup (Flask)

```powershell
cd Backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
python app.py
```

The API runs on `http://localhost:5000` (`GET /api/health`).

### 3. Frontend Setup (React + Vite)

```powershell
cd Frontend
npm install
npm run dev
```

The app runs on `http://localhost:5173`.

---

## [+] Demo Accounts

All seeded accounts share the demo password **`password`**:

| Role | Email | Notes |
|---|---|---|
| **Student** | `swaroop@iiitdmj.ac.in` | IIITDM Jabalpur · Senior reviews & Jabalpur hidden gems |
| **Student** | `alex@college.edu` | RV College of Engineering |
| **General** | `jane@gmail.com` | Standard traveler account |
| **Vendor** | `vendor@sanchari.com` | Hotel Owner & Guide (`BOTH`) |
| **Admin** | `admin@sanchari.com` | Full admin panel & analytics |

---

## [+] Project Structure

```text
DBMS Project/
├── assets/
│   └── sanchari-logo.svg        # OpenCode TUI block-pixel SVG logo
├── Backend/
│   ├── app.py                   # Flask app factory & blueprint registration
│   ├── config.py                # Role-based DB pool configuration
│   ├── db.py                    # Connection pooling, JSON serialization & SQL error mapping
│   ├── auth_utils.py            # JWT creation & @role_required middleware
│   ├── routes/                  # auth, catalog, bookings, loyalty, reviews, reports, vendor, admin
│   └── sql/                     # 01_schema .. 05_seed SQL scripts
├── Frontend/
│   ├── src/
│   │   ├── components/          # Navbar, TravelIcon
│   │   └── pages/               # Catalog, PackageDetail, CustomPackage, Bookings, Loyalty, ReportTrip, Profile, Vendor, Admin, Auth
│   └── vite.config.js
└── README.md
```
