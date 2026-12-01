Error: API error (attempt 1): request failed: Post "https://daily-cloudcode-pa.googleapis.com/v1internal:streamGenerateContent?alt=sse": write tcp [2401:4900:51fd:2d34:3ca1:5e7d:3980:7652]:50331->[2001:4860:4844:400::]:443: wsasend: An existing connection was forcibly closed by the remote host. (Error ID: 25669fbb-c75c-4705-baa3-c17d2d9b1c76-1268)

Error: API error (attempt 2): request failed: Post "https://daily-cloudcode-pa.googleapis.com/v1internal:streamGenerateContent?alt=sse": net/http: TLS handshake timeout (Error ID: 25669fbb-c75c-4705-baa3-c17d2d9b1c76-1269)

Ran list all Flask API endpoints

Here are all the REST API endpoints in the Flask backend (`Backend/routes/`), grouped by module with their **Read (`GET`)** / **Write (`POST`/`PUT`/`DELETE`)** operation and the MySQL tables/views/procedures they use:

### 1. Authentication & Profile ([auth.py](file:///c:/Users/yogee/Downloads/DBMS%20Project/Backend/routes/auth.py))
| Method | Endpoint | Operation | MySQL Objects |
|---|---|---|---|
| `POST` | `/api/auth/register` | Store | `USER_AUTH`, `CUSTOMER_STUDENT` / `CUSTOMER_GENERAL` / `VENDOR_PROFILE` |
| `POST` | `/api/auth/login` | Retrieve | `USER_AUTH` |
| `GET` | `/api/profile` | Retrieve | `USER_AUTH`, `CUSTOMER_STUDENT` / `CUSTOMER_GENERAL` / `VENDOR_PROFILE` |
| `PUT` | `/api/profile` | Store (Update) | `CUSTOMER_STUDENT` / `CUSTOMER_GENERAL` / `VENDOR_PROFILE` |

### 2. Catalog & Discovery ([catalog.py](file:///c:/Users/yogee/Downloads/DBMS%20Project/Backend/routes/catalog.py))
| Method | Endpoint | Operation | MySQL Objects |
|---|---|---|---|
| `GET` | `/api/packages` | Retrieve | `VW_PACKAGE_DETAILS`, `BOOKING` |
| `GET` | `/api/packages/<package_id>` | Retrieve | `VW_PACKAGE_DETAILS`, `PACKAGE_DEPARTURE`, `SPOTS` |
| `GET` | `/api/cities` | Retrieve | `CITY` |
| `GET` | `/api/transports` | Retrieve | `TRANSPORT_TYPE`, `ROUTE_TRANSPORT` |
| `GET` | `/api/hotels` | Retrieve | `HOTEL` |
| `GET` | `/api/guides` | Retrieve | `GUIDE` |
| `GET` | `/api/spots/hidden-gems` | Retrieve | `SPOTS`, `SPOT_REVIEW`, `USER_AUTH`, `TOUR_PACKAGE` |

### 3. Bookings & Coupons ([bookings.py](file:///c:/Users/yogee/Downloads/DBMS%20Project/Backend/routes/bookings.py))
| Method | Endpoint | Operation | MySQL Objects |
|---|---|---|---|
| `POST` | `/api/bookings` | Store | `SP_CREATE_BOOKING` -> `BOOKING`, `PACKAGE_DEPARTURE`, `PAYMENT`, `LOYALTY_LEDGER` |
| `POST` | `/api/bookings/custom` | Store | `SP_CREATE_CUSTOM_BOOKING` -> `TOUR_PACKAGE`, `PACKAGE_DEPARTURE`, `BOOKING`, `PAYMENT`, `LOYALTY_LEDGER` |
| `GET` | `/api/bookings/my` | Retrieve | `BOOKING`, `TOUR_PACKAGE`, `TRANSPORT_TYPE`, `PAYMENT` |
| `POST` | `/api/bookings/<booking_id>/cancel` | Store (Update) | `SP_CANCEL_BOOKING` -> `BOOKING`, `PACKAGE_DEPARTURE`, `PAYMENT` |
| `POST` | `/api/coupons/validate` | Retrieve | `DISCOUNT` |

### 4. Loyalty Points ([loyalty.py](file:///c:/Users/yogee/Downloads/DBMS%20Project/Backend/routes/loyalty.py))
| Method | Endpoint | Operation | MySQL Objects |
|---|---|---|---|
| `GET` | `/api/loyalty/balance` | Retrieve | `VW_USER_POINTS_BALANCE` |
| `GET` | `/api/loyalty/ledger` | Retrieve | `LOYALTY_LEDGER` |

### 5. Reviews ([reviews.py](file:///c:/Users/yogee/Downloads/DBMS%20Project/Backend/routes/reviews.py))
| Method | Endpoint | Operation | MySQL Objects |
|---|---|---|---|
| `GET` | `/api/reviews/guide` | Retrieve | `GUIDE_REVIEW` |
| `POST` | `/api/reviews/guide` | Store | `GUIDE_REVIEW` (triggers `GUIDE.RATING` update) |
| `GET` | `/api/reviews/hotel` | Retrieve | `HOTEL_REVIEW` |
| `POST` | `/api/reviews/hotel` | Store | `HOTEL_REVIEW` (triggers `HOTEL.RATING` update) |
| `GET` | `/api/reviews/spot` | Retrieve | `SPOT_REVIEW` |
| `POST` | `/api/reviews/spot` | Store | `SPOT_REVIEW` (triggers `SPOTS.RATING` update) |

### 6. Trip & Customer Reports ([reports.py](file:///c:/Users/yogee/Downloads/DBMS%20Project/Backend/routes/reports.py))
| Method | Endpoint | Operation | MySQL Objects |
|---|---|---|---|
| `GET` | `/api/reports/my` | Retrieve | `TRIP_REPORT`, `TOUR_PACKAGE` |
| `POST` | `/api/reports` | Store | `TRIP_REPORT` (supports `STUDENT`, `GENERAL`, and `VENDOR`) |

### 7. Vendor Portal ([vendor.py](file:///c:/Users/yogee/Downloads/DBMS%20Project/Backend/routes/vendor.py))
| Method | Endpoint | Operation | MySQL Objects |
|---|---|---|---|
| `GET` | `/api/vendor/listings` | Retrieve | `VENDOR_PROFILE`, `HOTEL`, `GUIDE` |
| `POST` | `/api/vendor/hotels` | Store | `HOTEL` |
| `POST` | `/api/vendor/guides` | Store | `GUIDE` |
| `POST` | `/api/vendor/hotels/cost` | Store (Update) | `HOTEL` |
| `POST` | `/api/vendor/guides/cost` | Store (Update) | `GUIDE` |
| `GET` | `/api/vendor/bookings` | Retrieve | `BOOKING`, `TOUR_PACKAGE`, `GUIDE`, `HOTEL` |
| `POST` | `/api/vendor/bookings/<booking_id>/cancel` | Store (Update) | `SP_VENDOR_CANCEL_BOOKING` -> `BOOKING`, `PACKAGE_DEPARTURE`, `PAYMENT`, `GUIDE`, `LOYALTY_LEDGER` |

### 8. Admin Panel & Analytics ([admin.py](file:///c:/Users/yogee/Downloads/DBMS%20Project/Backend/routes/admin.py))
| Method | Endpoint | Operation | MySQL Objects |
|---|---|---|---|
| `POST` | `/api/admin/cities` | Store | `CITY` |
| `POST` | `/api/admin/guides` | Store | `GUIDE` |
| `POST` | `/api/admin/hotels` | Store | `HOTEL` |
| `POST` | `/api/admin/spots` | Store | `SPOTS` |
| `POST` | `/api/admin/packages` | Store | `TOUR_PACKAGE` |
| `POST` | `/api/admin/departures` | Store | `PACKAGE_DEPARTURE` |
| `GET` | `/api/admin/coupons` | Retrieve | `DISCOUNT` |
| `POST` | `/api/admin/coupons` | Store | `DISCOUNT` |
| `PUT` | `/api/admin/coupons/<coupon_code>` | Store (Update) | `DISCOUNT` |
| `DELETE` | `/api/admin/coupons/<coupon_code>` | Store (Delete) | `DISCOUNT` |
| `POST` | `/api/admin/bookings/<booking_id>/complete` | Store (Update) | `BOOKING` |
| `POST` | `/api/admin/bookings/complete-past` | Store (Update) | `SP_COMPLETE_PAST_TRIPS` -> `BOOKING` |
| `GET` | `/api/admin/audit-logs` | Retrieve | `AUDIT_LOG`, `BOOKING`, `TOUR_PACKAGE`, `GUIDE` |
| `GET` | `/api/admin/reports/top-guides` | Retrieve | `VW_REPORT_TOP_GUIDES` |
| `GET` | `/api/admin/reports/monthly-revenue` | Retrieve | `VW_REPORT_MONTHLY_REVENUE` |
| `GET` | `/api/admin/reports/popular-routes` | Retrieve | `VW_REPORT_POPULAR_ROUTES` |
| `GET` | `/api/admin/trip-reports` | Retrieve | `TRIP_REPORT`, `USER_AUTH`, `TOUR_PACKAGE` |
| `POST` | `/api/admin/trip-reports/<report_id>/status` | Store (Update) | `TRIP_REPORT` |
| `GET` | `/api/admin/cancellations` | Retrieve | `BOOKING`, `TOUR_PACKAGE`, `GUIDE` |
| `GET` | `/api/admin/users` | Retrieve | `USER_AUTH`, `CUSTOMER_STUDENT`, `CUSTOMER_GENERAL`, `VENDOR_PROFILE`, `HOTEL`, `GUIDE`, `BOOKING` |
| `GET` | `/api/admin/bookings` | Retrieve | `BOOKING`, `USER_AUTH`, `TOUR_PACKAGE`, `TRANSPORT_TYPE` |

*(Health check in [app.py](file:///c:/Users/yogee/Downloads/DBMS%20Project/Backend/app.py#L29-L40): `GET /` and `GET /api/health`.)*