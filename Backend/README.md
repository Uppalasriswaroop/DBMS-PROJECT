# SANCHARI — Tour Package & Travel Management Backend

Flask REST API backed by MySQL stored procedures, triggers, views, and role-based DB users (`sanchari_app`, `sanchari_admin`, `sanchari_reports`).

## 1. MySQL Setup

Run the SQL scripts in order inside MySQL:

```sql
CREATE DATABASE IF NOT EXISTS sanchari_db;
USE sanchari_db;

SOURCE sql/01_schema.sql;
SOURCE sql/02_procedures_triggers.sql;
SOURCE sql/03_views_reports.sql;
SOURCE sql/04_roles_users.sql;
SOURCE sql/05_seed.sql;
```

### Demo Accounts (from `05_seed.sql`)
All seeded accounts use the password: `password`
- **Student**: `alex@college.edu`, `sam@college.edu`
- **General**: `jane@gmail.com`, `maria@gmail.com`
- **Admin**: `admin@sanchari.com`

## 2. Python / Flask Setup

```powershell
cd Backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
python app.py
```

The API runs on `http://localhost:5000` (health check: `GET /api/health`).

## 3. API Endpoints

- **Auth & Profile**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/profile`, `PUT /api/profile`
- **Catalog**: `GET /api/packages`, `GET /api/packages/<id>`, `GET /api/cities`, `GET /api/transports`
- **Bookings & Coupons**: `POST /api/bookings`, `GET /api/bookings/my`, `POST /api/bookings/<id>/cancel`, `POST /api/coupons/validate`
- **Loyalty**: `GET /api/loyalty/balance`, `GET /api/loyalty/ledger`
- **Reviews**: `GET/POST /api/reviews/guide`, `GET/POST /api/reviews/hotel`, `GET/POST /api/reviews/spot`
- **Admin & Reports**: `POST /api/admin/{cities,guides,hotels,spots,packages,departures,coupons}`, `POST /api/admin/bookings/<id>/complete`, `POST /api/admin/bookings/complete-past`, `GET /api/admin/audit-logs`, `GET /api/admin/reports/{top-guides,monthly-revenue,popular-routes}`
