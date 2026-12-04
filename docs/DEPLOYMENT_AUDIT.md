# Ziggiz — Deployment Audit & Change Report

Date: 2026-12-02
Scope: full logical test pass, frontend/backend contract alignment, bottleneck
fixes, Azure deployment, and infrastructure hardening.

## 1. Executive summary

- The backend test suite now runs **111 tests, 0 failures** (up from 99).
- The frontend has **9 Node tests, 0 failures**, plus a clean production build.
- The app is live at a **single public HTTPS surface**:
  <https://ziggiz-app.whiteisland-efb0a2a8.germanywestcentral.azurecontainerapps.io>
- One Azure Container App serves the React SPA and the same-origin `/api`; the
  backend has no separate public hostname.
- Production now runs on **Azure SQL Basic** (not H2), with **Log
  Analytics**, **Key Vault**, a **managed identity** for ACR pulls, health
  probes, autoscaling, and immutable image tags.
- A SQL Server-only bug was found during live verification and fixed: Hibernate
  bound `LocalTime` as `datetime`, so the booking slot query failed against the
  `time` column. The fix uses an explicit `CAST(:sessionTime AS time)`.
- Verified live: health, SPA routes, services API, admin login, booking create,
  duplicate-slot rejection, admin listing, and booking delete.

## 2. Live deployment

| Item | Value |
| --- | --- |
| Public URL | <https://ziggiz-app.whiteisland-efb0a2a8.germanywestcentral.azurecontainerapps.io> |
| Resource group | `ziggiz-prod-rg` |
| Region | `Germany West Central` |
| Container App | `ziggiz-app` (Express environment) |
| Image | `ziggizacr75c729.azurecr.io/ziggiz-backend:v20261202-1` |
| ACR | `ziggizacr75c729.azurecr.io` (Basic, admin disabled) |
| SQL | `ziggiz-sql-75c729.database.windows.net`, database `ziggizdb` |
| Key Vault | `ziggiz-kv-75c729` (RBAC) |
| Log Analytics | `ziggiz-logs` (30 days) |
| Identity | `ziggiz-app-identity` (AcrPull) |
| Scaling | 0.5 CPU / 1 GiB, min 0 / max 2 replicas, HTTP scale at 100 concurrent requests |

## 3. Architecture

```mermaid
graph TB
    subgraph Internet
        Browser["Browser<br/>one HTTPS origin"]
    end

    subgraph Azure["Azure — ziggiz-prod-rg / Germany West Central"]
        App["Container App: ziggiz-app<br/>React SPA + Spring Boot /api<br/>0.5 CPU / 1 GiB<br/>min 0, max 2"]
        ACR["ACR: ziggizacr75c729<br/>Basic, admin disabled"]
        SQL["Azure SQL: ziggiz-sql-75c729"]
        DB[("ziggizdb<br/>Basic, 2 GB max")]
        KV["Key Vault: ziggiz-kv-75c729<br/>RBAC"]
        LOG["Log Analytics: ziggiz-logs<br/>30-day retention"]
        ID["Identity: ziggiz-app-identity"]
    end

    Browser -->|"HTTPS"| App
    App -->|"same-origin /api"| App
    App -->|"JDBC / TLS"| SQL
    SQL --- DB
    App -->|"pull image"| ACR
    App -->|"logs"| LOG
    ID -.->|"AcrPull"| ACR
    KV -.->|"canonical secrets"| App
```

Request flow:

1. `GET /` and SPA routes → Spring Boot static `index.html`.
2. `GET /assets/*` → long-lived immutable cache.
3. `GET /api/*` → Spring Boot → Azure SQL.

The React production client uses a relative `/api` base, so the browser talks to
the same origin and no CORS is involved.

## 4. Backend changes

### 4.1 Correctness

| Change | File | Why |
| --- | --- | --- |
| Slot conflicts are **option-scoped**, not service-scoped | `backend/src/main/java/com/ziggiz/backend/service/BookingService.java:49`, `backend/src/main/java/com/ziggiz/backend/repository/BookingRepository.java:43` | Two different excursions of the same service can depart at the same time; only the same option is a conflict. |
| Native SQL with `CAST(:sessionTime AS time)` | `backend/src/main/java/com/ziggiz/backend/repository/BookingRepository.java:43` | Hibernate binds `LocalTime` as `datetime`; SQL Server rejects comparing `time` with `datetime`. Found during live smoke testing (500). |
| Payment initiation no longer holds a DB transaction during the YouCan Pay HTTP call | `backend/src/main/java/com/ziggiz/backend/service/PaymentService.java:48` | Avoids holding a connection/row lock for the full external request; the payment snapshot is saved explicitly. |
| Admin seeding uses `app.admin-password` with a dev default and a required prod value | `backend/src/main/java/com/ziggiz/backend/config/DataSeeder.java:36`, `backend/src/main/resources/application-prod.properties` | The old `ADMIN_PASSWORD`-only path never seeded the documented dev admin. |
| Production profile fails fast without datasource/JWT/admin/YouCan Pay URLs | `backend/src/main/resources/application-prod.properties` | Prevents silently running production on H2 or with empty secrets. |
| YouCan Pay kill switch | `backend/src/main/java/com/ziggiz/backend/payment/YouCanPayProperties.java`, `YouCanPayGateway.java` | `YOUCANPAY_ENABLED=false` keeps the payment endpoint disabled until real keys are configured. |
| SPA routes forwarded to `index.html` | `backend/src/main/java/com/ziggiz/backend/controller/HomeController.java:9` | `/reservation`, `/signin`, `/admin` work on a hard refresh. |
| Static asset cache policy | `backend/src/main/java/com/ziggiz/backend/config/WebConfig.java` | Fingerprinted `/assets/**` cached for 365 days immutable; `/images/**` for 30 days. |

### 4.2 Tests added

| Test | Coverage |
| --- | --- |
| `AuthControllerTest` | Login success/failure, missing fields, non-admin rejection. |
| `BookingSlotIntegrationTest` | Same time on different options allowed; same option rejected. |
| `ApiContractIntegrationTest` | Real HTTP contract for health, services, reviews, booking, admin endpoints, auth failures. |
| `DataSeederTest` | Dev default admin seeding and idempotent password update. |
| `YouCanPayGatewayTest` | Disabled gateway is not configured and refuses calls. |
| `BookingServiceTest` | Updated mocks for the option-scoped/native slot query. |

Result: `./mvnw -B -ntp test` → **111 tests, 0 failures**.

## 5. Frontend changes

| Change | File | Why |
| --- | --- | --- |
| Reservation supports **all services**, not only Excursions/Surf Retreats | `frontend/src/pages/Reservation.jsx` | Home CTAs linked every service but the reservation page could not select them. |
| Service preselect from `?service=` | `frontend/src/pages/Reservation.jsx`, `frontend/src/components/HoverBanner.jsx` | CTAs now land on the correct service. |
| Option labels are `Service — Option` | `frontend/src/pages/Reservation.jsx` | Avoids duplicate option names across services. |
| Auth state validates JSON and JWT expiry | `frontend/src/context/AuthContext.jsx` | Prevents crashes on corrupted storage and stale admin tokens. |
| Admin 401 handling logs out and redirects | `frontend/src/pages/AdminDashboard.jsx` | Expired tokens no longer leave a broken dashboard. |
| API base works in Vite and Node tests | `frontend/src/lib/api.js` | `import.meta.env` is undefined under Node; tests and SSR-safe fallback now work. |
| Date validation rejects impossible dates | `frontend/src/lib/validate.js` | `2026-02-31` no longer rolls over to March. |
| Frontend logic tests | `frontend/tests/validate.test.mjs`, `frontend/tests/api.test.mjs` | Payload contracts, HTTP errors, network errors, date validation. |

Result: `npm test` → **9 tests, 0 failures**; `npm run build` succeeds.

## 6. Infrastructure changes

`infra/main.tf` now provisions:

- Resource group, Log Analytics workspace (30 days).
- ACR Basic with admin disabled.
- Azure SQL Server + `AllowAzureServices` firewall rule + Basic database
  (2 GB max, flat monthly cost).
- Key Vault with RBAC; SQL/JWT/admin/YouCan Pay secrets.
- User-assigned identity with `AcrPull`.
- Container Apps environment + app:
  - external ingress on 8080, TLS enforced;
  - `min_replicas = 0`, `max_replicas = 2`;
  - HTTP scale rule at 100 concurrent requests;
  - startup/readiness/liveness probes on `/api/health`;
  - production env vars and secrets;
  - `ignore_changes` for the CI-owned image and express-environment defaults.

`terraform plan` is clean (`No changes`) after the deployment.

### Express-environment adaptations

The student subscription creates Express Container Apps environments. They
reject Key Vault secret references and revision suffixes. The deployment:

- stores canonical secrets in Key Vault but injects them as encrypted ACA
  secrets;
- uses immutable image tags for rollouts;
- ignores provider-reported workload/profile/probe defaults to keep plans clean.

## 7. CI/CD changes

- `.github/workflows/backend-ci-cd.yml` now:
  - runs frontend lint/test/build in a dedicated job;
  - downloads `frontend/dist` into the backend job so `mvn verify` packages the
    SPA;
  - builds the image with local Docker (ACR Tasks is blocked on the student
    subscription) and pushes an immutable commit-SHA tag;
  - updates the Container App to that tag.
- `.github/workflows/terraform.yml` runs fmt/validate/plan. Apply is manual
  because the repo uses local Terraform state; a remote backend is required
  before CI apply is safe.

## 8. Deployment verification

Performed against the live URL:

| Check | Result |
| --- | --- |
| `GET /api/health` | `200 ok` |
| `GET /` | `200 text/html`, Ziggiz title |
| `GET /reservation`, `/signin`, `/admin` | `200 text/html` (SPA fallback) |
| `GET /api/services` | `200`, 6 services with options |
| `POST /api/auth/login` (admin) | `200`, role `ADMIN`, JWT returned |
| `POST /api/bookings` | `201` |
| Duplicate same option/date/time | `400` with “This time slot is already booked” |
| `GET /api/bookings` with admin token | `200` |
| `DELETE /api/bookings/{id}` | `204` |
| `/assets/*.js` cache header | `max-age=31536000, public, immutable` |
| Revision health | `Healthy`, image `v20261202-1` |

## 9. Bottlenecks addressed

1. **N+1 reads:** `@EntityGraph` on booking/payment reads plus
   `default_batch_fetch_size=25`.
2. **External payment call inside a transaction:** removed; no DB connection is
   held while waiting on YouCan Pay.
3. **SQL Server slot query failure:** fixed with the native cast; this was a
   hard 500 on every timed booking in production.
4. **Static delivery:** compression enabled, immutable asset caching, images
   cached for 30 days.
5. **Cold starts:** scale-to-zero with `min_replicas = 0`; the first request
   after idle pays the container start.
6. **Database cost:** Basic SQL has a flat monthly cost and no auto-pause; the
   health probe deliberately avoids SQL so it does not keep a connection busy.
7. **Connection pool:** Hikari is capped at 5 connections per replica,
   drains idle connections to zero, and retires them before Azure SQL's
   30-minute idle cutoff.

## 10. Remaining risks / recommendations

1. **Terraform state is local.** Use an encrypted Azure Storage backend before
   enabling CI apply.
2. **Express ACA limits.** Move to a standard environment to use Key Vault
   references + managed identity instead of injected ACA secrets.
3. **SQL network exposure.** `AllowAzureServices` is broad; prefer a private
   endpoint/VNet integration.
4. **Schema migrations.** `ddl-auto=update` is convenient but not a production
   migration strategy; adopt Flyway.
5. **Secret rotation.** Rotate SQL/JWT/admin secrets; keep `terraform.tfvars`
   out of version control.
6. **Payments disabled.** YouCan Pay stays disabled until real keys and webhook
   verification are configured.
7. **Custom domain.** Add a managed certificate/custom domain (and optionally
   Front Door/WAF) when the final domain is known.

## 11. Reproduce

```bash
# Backend
cd backend && ./mvnw -B -ntp test

# Frontend
cd frontend && npm ci && npm test && npm run lint && npm run build

# Infrastructure
cd infra && terraform fmt -check && terraform validate && terraform plan

# Live smoke test
APP=https://ziggiz-app.whiteisland-efb0a2a8.germanywestcentral.azurecontainerapps.io
curl -sS "$APP/api/health"
curl -sS -o /dev/null -w '%{http_code}\n' "$APP/"
```
