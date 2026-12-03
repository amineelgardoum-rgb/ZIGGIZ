# Ziggiz — Backend End-to-End Audit & Change Report

Date: 2026-12-03
Scope: full backend test pass, live HTTP smoke test, security hardening, admin
metrics endpoint, and verification of the YouCan Pay money semantics.

This report records the earlier 132-test baseline. The [backend verification and Azure SQL migration report](BACKEND_VERIFICATION.md) covers the subsequent run and current checkout behavior.

## 1. Executive summary

- The backend test suite now runs **132 tests, 0 failures** (baseline: 124
  tests, 1 failure).
- The frontend still passes **9 tests, 0 failures**; lint reports warnings
  only.
- A SQL Server-only concurrency bug was reproduced and fixed: creating a
  booking for a timed option could block a different option because Hibernate
  generated `updlock, holdlock, rowlock` on a non-unique `(service_id, name)`
  lookup.
- Added `GET /api/admin/metrics` for the admin dashboard: reservation counts
  by status, reservation amounts in MAD, paid revenue, and pending payments.
- Hardened authentication and input handling: login throttling with `429`,
  email normalization, bounded request fields, security headers, and HSTS on
  HTTPS requests.
- Verified the money units against the YouCan Pay documentation: tokenize uses
  the smallest currency unit, webhook `transaction.amount` is the smallest
  unit, and the v2 Transactions API returns a money object in major units. The
  existing conversions were correct.
- A live HTTP smoke test against the packaged jar passed all checks: health,
  headers, catalogue, reviews, booking creation, duplicate-slot rejection,
  auth, admin management, metrics, cleanup, and login lockout.

## 2. Stack

```mermaid
graph TB
    subgraph Browser
        UI["React 19 SPA<br/>Vite build in frontend/dist"]
    end

    subgraph SpringBoot["Spring Boot 4.1.3 / Java 17"]
        Static["Static SPA + SPA fallback<br/>HomeController"]
        Security["SecurityHeadersFilter<br/>CORS / frame / MIME / HSTS"]
        Auth["AuthController<br/>JWT + LoginAttemptService"]
        API["Controllers<br/>bookings / reviews / payments / admin"]
        Service["Services<br/>BookingService / PaymentService<br/>ReviewService / AdminMetricsService"]
        JPA["Spring Data JPA<br/>repositories + JPQL aggregates"]
    end

    subgraph Data
        H2[("H2 in-memory<br/>dev + tests")]
        SQL[("Azure SQL<br/>prod profile")]
    end

    subgraph Payments["YouCan Pay"]
        Tokenize["POST /api/tokenize<br/>amount in smallest unit"]
        Transactions["GET /api/v2/transactions/{id}<br/>amount in major units"]
        Webhook["Signed webhook<br/>HMAC-SHA256 raw body"]
    end

    UI -->|"same-origin /api"| Security
    Security --> Auth
    Security --> API
    API --> Service
    Service --> JPA
    JPA --> H2
    JPA --> SQL
    Service -->|"card initiation"| Tokenize
    Service -->|"live verification"| Transactions
    Webhook -->|"X-YOUCANPAY-SIGNATURE"| API
```

Runtime flow:

1. The browser calls the same origin. In development Vite proxies `/api`; in
   production Spring Boot serves `frontend/dist` and the API.
2. `SecurityHeadersFilter` adds `X-Content-Type-Options`, `X-Frame-Options`,
   `Referrer-Policy`, `Permissions-Policy`, COOP, and HSTS for HTTPS requests.
3. Admin requests carry a JWT; the admin metrics response is `no-store`.
4. Booking writes use `findByServiceIdAndName` for lookup and a primary-key
   `findForUpdateById` lock for timed slots, so unrelated options are not
   locked.
5. Payments remain disabled with `YOUCANPAY_ENABLED=false` unless keys are
   configured.

## 3. Baseline vs result

| Metric | Before | After |
| --- | --- | --- |
| Backend tests | 124 tests, 1 failure | **132 tests, 0 failures** |
| Frontend tests | 9 tests, 0 failures | **9 tests, 0 failures** |
| SQL Server concurrency test | Failed (`updlock` escalation) | Passes |
| Admin metrics endpoint | Missing | Implemented + tested |
| Login throttling | Missing | 5 failures / 15 min, then `429` |
| Security headers | Missing | Present on every response |
| Oversized request fields | Accepted | Rejected with `400` |

Baseline failure:

`SqlServerIntegrationTest.anotherOptionCanBeBookedWhileTheFirstBookingIsUncommitted`
timed out because `ServiceOptionRepository.findForUpdateByServiceIdAndName`
generated `with (updlock, holdlock, rowlock)` on a query SQL Server could
resolve with a scan, locking rows for other options in the same service.

## 4. Step-by-step verification performed

### 4.1 Backend suite

```bash
cd backend
./mvnw -B -ntp test
```

Result: `Tests run: 132, Failures: 0, Errors: 0, Skipped: 0`.

The suite includes the real-HTTP `ApiContractIntegrationTest`, admin metrics
integration tests, login throttling tests, and the SQL Server testcontainer
concurrency test.

### 4.2 Package and run the production artifact

```bash
cd backend
./mvnw -B -ntp -DskipTests package
ADMIN_PASSWORD=smoke-pass YOUCANPAY_ENABLED=false \
  java -jar target/backend-0.0.1-SNAPSHOT.jar --server.port=18080
```

The package step copies `frontend/dist` into `target/classes/static`, so the
smoke test exercises the same artifact shape used in production.

### 4.3 Live HTTP smoke test

The following checks were run against `http://localhost:18080` with a temporary
admin password and payments disabled:

| # | Check | Result |
| --- | --- | --- |
| 1 | `GET /api/health` | `200`, body `ok` |
| 2 | Security headers on health | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` present |
| 3 | `GET /api/services` | `200`, 6 services |
| 4 | `GET /api/reviews` | `200`, 3 displayed reviews |
| 5 | `GET /api/payments/availability` | `200`, `enabled=false`, `CARD` + `CASH` |
| 6 | `POST /api/bookings` (cash) | `201`, `PENDING`, 2 people, 600.00 MAD |
| 7 | Duplicate option/date/time | `400`, slot conflict message |
| 8 | `GET /api/bookings` without token | `401` |
| 9 | `POST /api/auth/login` | `200`, role `ADMIN` |
| 10 | `GET /api/bookings` with token | `200`, 1 booking |
| 11 | `GET /api/admin/metrics` | `200`, pending count 1, amount 600.00 |
| 12 | `PATCH /api/bookings/{id}/status` → `CONFIRMED` | `200` |
| 13 | Metrics after confirmation | confirmed count 1, amount 600.00 |
| 14 | Metrics without token | `401` |
| 15 | `POST /api/reviews` | `201`, `displayed=false` |
| 16 | Public reviews after pending review | still 3 (moderation works) |
| 17 | `GET /api/reviews/all` as admin | 4 reviews |
| 18 | Delete review + delete booking | `204` + `204` |
| 19 | Metrics after cleanup | total 0, amount 0.00 |
| 20 | Six bad logins | `401 401 401 401 401 429` |
| 21 | HSTS with `X-Forwarded-Proto: https` | `max-age=31536000; includeSubDomains` |
| 22 | Oversized review quote / oversized password | `400` + `400` |

The application log contained no `ERROR`, `WARN`, or exception entries during
the run.

## 5. Findings and fixes

### 5.1 SQL Server lock escalation in booking creation

**Symptom:** the concurrency test could not create a booking for a different
option while the first timed booking was uncommitted.

**Cause:** `findForUpdateByServiceIdAndName` used a pessimistic write lock on a
non-unique lookup. SQL Server escalated the `updlock` to unrelated option rows
in the same service.

**Fix:**

- Removed the locking lookup from `ServiceOptionRepository`.
- `BookingService.createBooking` now resolves the option with
  `findByServiceIdAndName`, then re-reads it with `findForUpdateById` (a
  primary-key seek) only when `sessionTime != null`.
- Updated `BookingServiceTest` stubs to match the two-step lookup.

**Verification:** `SqlServerIntegrationTest` now passes in the full suite.

### 5.2 Brute-force login protection

- Added `LoginAttemptService` with an in-memory window of 5 failures per 15
  minutes per client address.
- `AuthController` returns `429 Too Many Requests` with `Retry-After` and does
  not run the password comparison while blocked.
- A successful login clears the counter for that key.

**Files:** `backend/src/main/java/com/ziggiz/backend/config/LoginAttemptService.java`,
`backend/src/main/java/com/ziggiz/backend/controller/AuthController.java`.

### 5.3 Security headers

`SecurityHeadersFilter` now sets:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Cross-Origin-Opener-Policy: same-origin`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains` on HTTPS
  requests (direct TLS or `X-Forwarded-Proto: https`)

### 5.4 Email normalization

`AuthController` and `UserRepository.findOrCreateGuest` now trim and lowercase
emails, preventing duplicate guest users such as `A@x.com` and `a@x.com` and
making login lookup case-insensitive.

### 5.5 Bounded request fields

Added validation limits to reduce memory/abuse risk:

| DTO | Field | Limit |
| --- | --- | --- |
| `AuthRequest` | `email` | 255 |
| `AuthRequest` | `password` | 128 |
| `PaymentInitiateRequest` | `email` | 255 |
| `ReviewRequest` | `quote` | 10–2000 |
| `BookingRequest` | `time` | 8 |

Integration coverage: `ApiContractIntegrationTest.oversizedPayloadsAreRejected`
asserts a 2001-character review and a 129-character password both return
`400`.

### 5.6 Admin metrics endpoint

- New `AdminMetricsService` aggregates:
  - reservation counts: total, pending, confirmed, cancelled
  - reservation amounts: total and per status in MAD
  - paid reservations and paid revenue
  - pending payments and pending payment amount
  - currency (`MAD`)
- New `GET /api/admin/metrics` in `AdminController`, admin JWT required,
  `Cache-Control: no-store`.
- Repository aggregates use JPQL `sum/count` queries in `BookingRepository`
  and `PaymentRepository` rather than loading rows.
- Integration coverage: `AdminMetricsIntegrationTest` verifies auth, counts,
  amounts, and cache headers.

### 5.7 YouCan Pay units audit

Verified against the official documentation:

| Surface | Unit | Code handling |
| --- | --- | --- |
| `POST /api/tokenize` | smallest unit (`2500` = 25.00 MAD) | `toSmallestUnit` multiplies by 100 |
| Webhook `transaction.amount` | smallest unit (`"500"` = 5.00 MAD) | `transactionFromWebhook` moves the point left 2 |
| `GET /api/v2/transactions/{id}` | money object in major units (`"100.00"`) | `fetchTransaction` keeps as-is |

No conversion change was needed. The webhook signature check already uses
HMAC-SHA256 over the raw body with the private key, matching the documented
`X-YOUCANPAY-SIGNATURE` scheme.

## 6. Metrics API

```http
GET /api/admin/metrics
Authorization: Bearer <admin-jwt>
```

Example response:

```json
{
  "totalReservations": 1,
  "pendingReservations": 1,
  "confirmedReservations": 0,
  "cancelledReservations": 0,
  "totalReservationAmountMad": 600.00,
  "pendingReservationAmountMad": 600.00,
  "confirmedReservationAmountMad": 0.00,
  "cancelledReservationAmountMad": 0.00,
  "paidReservations": 0,
  "paidRevenueMad": 0.00,
  "pendingPayments": 0,
  "pendingPaymentAmountMad": 0.00,
  "currency": "MAD"
}
```

Amounts are the sum of `Booking.totalPriceMad` for reservation totals and
`Payment.amountMad` for paid revenue. Refunded payments are excluded from paid
revenue because only `PAID` rows are counted.

## 7. Residual risks and recommendations

- `LoginAttemptService` is per instance and in memory. With multiple replicas,
  each replica enforces its own limit; move the counter to Redis if the
  deployment scales out further.
- Public booking and review writes have no per-IP rate limit yet. Input sizes
  are bounded, but a determined client can still create many rows.
- The development default admin password (`admin123`) remains for local use.
  Production requires `ADMIN_PASSWORD`; keep using a unique value.
- HSTS is emitted only when the request is seen as secure. Azure Container Apps
  must keep forwarding HTTPS or set `X-Forwarded-Proto`.
- Metrics are computed from live tables per request. At large row counts,
  cache or pre-aggregate them.

## 8. Reproduce

```bash
# Backend
cd backend
./mvnw -B -ntp test
./mvnw -B -ntp -DskipTests package
ADMIN_PASSWORD=smoke-pass YOUCANPAY_ENABLED=false \
  java -jar target/backend-0.0.1-SNAPSHOT.jar --server.port=18080

# Frontend
cd ../frontend
npm test
npm run lint
npm run build
```
