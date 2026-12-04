# Ziggiz Backend Live Audit — 2026-12-03

Scope: current checkout, Spring Boot backend, packaged SPA, local H2 profile, and a
fake You Can Pay provider. This is an application and infrastructure review, not a
production penetration test. The earlier 132-test report is in
[`BACKEND_E2E_AUDIT.md`](BACKEND_E2E_AUDIT.md); the Azure SQL migration notes are in
[`BACKEND_VERIFICATION.md`](BACKEND_VERIFICATION.md).

## 1. Executive summary

- **Backend tests:** 145 tests, 0 failures, 0 errors, 0 skipped (`./mvnw -B -ntp clean verify`).
- **Frontend tests:** 9 tests, 0 failures; lint has 7 warnings; production build succeeds.
- **Live HTTP E2E:** 92 of 93 checks passed. The single failure is a real SPA routing bug:
  `/reservation/` returns 404 (the extensionless `/reservation` works).
- **No critical authentication bypass, payment forgery, SQL injection, or XSS was found.**
  Payment signatures, amount/currency/order validation, booking access tokens, admin RBAC,
  CORS behaviour, and the SQL Server concurrency tests all held.
- **Highest risks are operational and design-level:** production secrets in plaintext local
  Terraform state, a publicly reachable SQL Server using the server-admin login, unpaid
  `PENDING` bookings holding slots forever, no server-side payment reconciliation, and
  `ddl-auto=update` in production without a migration tool.
- The working tree was being edited concurrently during the audit (`Visit.jsx` changed at
  11:17). Final results were re-checked against the current tree, but re-run CI after the
  concurrent work lands.

## 2. Verification performed

| Check | Command / setup | Result |
| --- | --- | --- |
| Backend suite | `./mvnw -B -ntp clean verify` | 145 tests, 0 failures/skips; SQL Server Testcontainers test passed |
| Frontend suite | `npm test` | 9 tests, 0 failures |
| Frontend lint | `npm run lint` | 7 warnings, 0 errors |
| Frontend build | `npm run build` | Success; 480 kB JS (153 kB gzip) |
| Packaged JAR | `./mvnw -B -ntp -DskipTests clean package` | Success; fresh SPA assets in `BOOT-INF/classes/static` |
| Live app | `java -jar ... --server.port=18080` | Started; health 200; no `ERROR`/`WARN`/exceptions in the app log |
| Payment provider | Fake You Can Pay server on `127.0.0.1:19090` | Tokenize, transaction lookup, signed webhooks |
| Live E2E | 93 HTTP checks | 92 passed, 1 failed (`/reservation/` 404) |
| Read load smoke | 1,200 requests, 50 concurrent, local H2 | 0 errors; ~394 req/s; p50 118 ms, p95 208 ms |
| Admin metrics smoke | 300 requests, 10 concurrent, forged test ADMIN JWT | 0 errors; ~230 req/s; p50 34 ms, p95 77 ms |

The load numbers are a local H2 sanity check only. They are not a capacity plan for Azure
SQL Serverless or Azure Container Apps.

The live E2E covered: health and security headers, HSTS with `X-Forwarded-Proto`, all SPA
deep links, catalogue and public reviews, booking validation and duplicate-slot rejection,
card/cash/token access control, tokenize and signed webhook flows (paid, failed, refunded,
replay, wrong amount, wrong currency, wrong order), oversized webhook, admin auth/RBAC,
forged/expired JWT rejection, pagination cursors, status updates, metrics, review moderation,
delete conflicts, CORS preflight, malformed JSON, and login lockout.

## 3. Findings

### 3.1 High

#### H-1. Production secrets are stored in plaintext local Terraform state

Evidence:

- `infra/terraform.tfstate` is mode `-rw-rw-r--` (world-readable) and contains the SQL admin
  password, JWT secret, admin password, and You Can Pay keys. `terraform.tfstate.backup` has
  the same permissions. `terraform.tfvars` is mode `600`.
- `infra/main.tf:79-132` writes those secrets into Key Vault, and `infra/main.tf:179-211`
  duplicates them into Container App secrets as inline `value = var.*` values.
- `git check-ignore` confirms the files are ignored, and `git log --all` confirms they were
  never committed. That limits blast radius, but not local disclosure.
- The smoke instance accepted a JWT signed with the configured test secret. The production
  JWT secret is in the same state file, so read access to that file is equivalent to the
  ability to mint an ADMIN token until the secret is rotated.

Impact: anyone with read access to the workstation, a backup, or a copied state file gets
database-admin credentials and the ability to forge admin tokens.

Recommendation:

1. Treat every secret in that state as exposed if the machine is shared, backed up, synced, or
   has ever left your control; rotate SQL admin, JWT, admin password, and You Can Pay keys.
2. Move state to an encrypted remote backend with locking (for example Azure Storage with
   restricted RBAC) and set restrictive file permissions.
3. Reference Key Vault secrets from Container Apps with a managed identity instead of inline
   values; grant the app `Key Vault Secrets User`.
4. Remove local state/backups after migration; never copy them into tickets or chat.

#### H-2. Azure SQL has public network access and the app uses the server-admin login

Evidence:

- `infra/main.tf:37` sets `public_network_access_enabled = true`.
- `infra/main.tf:41-46` adds the `AllowAzureServices` rule (`0.0.0.0` to `0.0.0.0`), which
  permits any Azure-hosted service, not just this app.
- `infra/main.tf:248-254` connects the app with `var.sql_admin_login` and the server-admin
  password. There is no contained database user or least-privilege role.
- The Key Vault is provisioned, but the Container App secrets do not reference it; the app
  receives duplicated inline values. Key Vault rotation therefore does not reach the app.
- The Key Vault has `purge_protection_enabled = false` and default public network access.

Impact: any Azure-hosted service can reach the SQL endpoint, a leaked app credential is a
full database compromise, and the network target is much larger than the single application. The Key Vault gives a false sense of
centralised secret management because it is not wired into the runtime.

Recommendation: use a private endpoint/VNet integration or at minimum remove the broad
`AllowAzureServices` rule and restrict one outbound IP; create a contained SQL user limited to
the application schema; wire Container App secrets to Key Vault via managed identity; enable
Key Vault purge protection and network restrictions.

#### H-3. Unpaid `PENDING` bookings hold slots forever

Evidence:

- `BookingService.java:154` counts every booking whose status is not `CANCELLED` as occupying
  a slot, so `PENDING` and `CONFIRMED` both block it.
- `POST /api/bookings` is public and accepts `paymentMethod: CARD`; it creates a `PENDING`
  booking before any payment. There is no expiration, deposit, CAPTCHA, or rate limit.
- Timed options allow one booking per option/date/time. An unauthenticated script can hold
  every future slot with unpaid card bookings and deny legitimate customers.

Impact: calendar denial of service and manual cleanup work. This is a business-availability
issue independent of server capacity.

Recommendation:

1. Give unpaid card bookings a short hold (for example 20–30 minutes) and auto-cancel them
   with a scheduled job; free the slot when the hold expires.
2. Add per-IP and per-email rate limits to booking creation and payment initiation.
3. Consider requiring a deposit or payment before a timed slot is held.
4. Keep the one-slot-per-option rule only if it matches the real capacity model; otherwise add
   a capacity column and enforce it atomically.

#### H-4. Payment confirmation depends entirely on the webhook, with no reconciliation

Evidence:

- In production, `PaymentService.handleWebhook` is the only path that calls
  `paymentGateway.fetchTransaction`; there is no `@Scheduled` job or startup reconciliation.
- A missed, delayed, or misconfigured webhook leaves the payment and booking `PENDING`.
  The browser only polls while the customer keeps the page open.
- `PaymentService.initiatePayment` mints a new provider token on every call. If the provider
  keeps an older token valid, a stale tab can pay an old token after the payment row has
  moved to a newer transaction. `applyEvent` returns early once the payment is `PAID`, so a
  second successful charge is not refunded or flagged.

Impact: a customer can pay and still have an unconfirmed booking; a double charge can go
unnoticed. This is the highest money-flow risk after credential exposure.

Recommendation: add a scheduled reconciliation job that fetches `PENDING` transactions from
the provider and applies the same validation as the webhook; add a hold expiry; detect and
alert on more than one paid transaction for one booking; reuse a non-expired token instead of
minting one per click; and add an operational retry/replay tool for missed webhooks.

#### H-5. Production schema changes use `ddl-auto=update`, with no migration tool

Evidence:

- `backend/src/main/resources/application-prod.properties:11` sets
  `spring.jpa.hibernate.ddl-auto=update`.
- `backend/src/main/resources/sql/` contains a manual migration, but nothing runs it in CI or
  at startup. There is no Flyway or Liquibase dependency or history table.
- Hibernate `update` can add columns but does not safely rename, narrow, backfill, or roll back;
  different replica start orders can produce different schemas.

Impact: schema drift, failed deployments, and no auditable migration history. A manual SQL
step that is forgotten is a production outage waiting to happen.

Recommendation: introduce Flyway (or Liquibase), baseline the current schema, move the
existing SQL file into a versioned migration, set `ddl-auto=validate`, and run migrations as a
deployment step before the new revision receives traffic.

### 3.2 Medium

#### M-1. Unbounded list responses and no global request-body cap

Evidence:

- `ListWindow.java:13-18` returns `Limit.unlimited()` when neither `after` nor `limit` is
  supplied. `GET /api/reviews` is public and has no authentication; `GET /api/bookings`,
  `/api/bookings/status/{status}`, and `/api/reviews/all` have the same behaviour for admins.
- `PaymentController` bounds the webhook to 256 kB, but there is no global limit for JSON
  bodies. A live test posted an 8 MB review payload; the server accepted it with `201 Created`
  and discarded the unknown padding only after parsing it.
- Known DTO fields have `@Size` limits, but unknown fields and the raw body are not bounded
  before Jackson allocates them.

Impact: memory/CPU exhaustion from large payloads or accidental full-table reads as data
grows. The public reviews endpoint is the easiest target.

Recommendation: default to a bounded page (for example 50), require `limit` for new clients,
add a servlet filter or Tomcat connector limit for `/api` request size, and set a response-size
ceiling for public list endpoints. Keep the cursor pagination for the admin UI.

#### M-2. Health probes do not check the database, and Serverless SQL can be paused

Evidence:

- `HomeController.java:14` returns `ok` without touching the database.
- All three Container App probes use `/api/health` (`infra/main.tf:301-323`).
- The database is `GP_S_Gen5_1` with `auto_pause_delay_in_minutes = 60`
  (`infra/main.tf:51-53`), while Hikari has a 10-second connection timeout
  (`application-prod.properties:8-9`). A cold resume can exceed that.
- Hikari is capped at 5 connections per replica (`application-prod.properties:8`), while the
  HTTP scale rule targets 100 concurrent requests per replica.

Impact: a paused or unavailable database does not remove a replica from rotation; requests
fail while readiness still reports healthy. A cold database resume can cause avoidable 5xx
errors.

Recommendation: add a lightweight DB readiness check (or a custom health indicator) and use it
for readiness, not liveness; disable auto-pause for production or increase the connection
timeout and add a warm-up; tune the pool against measured concurrency rather than assuming 5
connections is enough.

Status (2026-12-03): resolved in the deployment. The database is now Basic
(no auto-pause), `min_replicas = 0`, Hikari uses `minimum-idle = 0` with a
60-second `idle-timeout`, and `connection-timeout` is 30 seconds.

#### M-3. Admin JWT is long-lived and stored in `localStorage`; there is no CSP

Evidence:

- `AuthContext.jsx:38-39` stores `auth_token` and `auth_user` in `localStorage`.
- `JwtUtil` defaults to a 24-hour expiry (`jwt.expiration-ms:86400000`), and there is no
  revocation, refresh, or server-side session record.
- `SecurityHeadersFilter.java:18` deliberately omits CSP because the SPA embeds Google Maps
  and the You Can Pay card form. The card SDK is loaded from
  `https://youcanpay.com/yp.js` (`PaymentForm.jsx:5`) without an integrity check.
- No `dangerouslySetInnerHTML`, `innerHTML`, or `eval` was found, so no current XSS sink was
  identified. The risk is defence-in-depth and third-party script compromise.

Impact: any future XSS, malicious dependency, or compromised third-party script can read the
admin token and use it for up to 24 hours. A leaked JWT secret amplifies this because there
is no revocation path.

Recommendation: use an HttpOnly, Secure, SameSite cookie session or a short-lived access token
with rotation; add a CSP that allows only the required Google Maps and You Can Pay origins;
add SRI where the provider supports it; shorten admin token lifetime and add a logout/revoke
mechanism; consider MFA or SSO for the admin account.

#### M-4. Login throttling is per replica, per IP, and in memory

Evidence:

- `LoginAttemptService.java:11-14` documents a per-instance design; the map is local and is
  lost on restart.
- `AuthController.java:60-63` keys the counter on `request.getRemoteAddr()`, not on the
  account or a trusted client identity.
- Production can run three replicas (`max_replicas = 3`), so an attacker can get up to 15
  attempts per 15 minutes by spreading requests. IP rotation or a botnet removes the limit.
- The lockout is shared by everyone behind a NAT; an attacker can lock out the real admin.
  If the ingress forwards a client-supplied `X-Forwarded-For`, the key may also be spoofable;
  validate the ingress behaviour before relying on it.
- An unknown email returns before BCrypt (`AuthController.java:40-48`), creating a small
  timing difference. The admin address is already public, so this is low impact.

Impact: reduced brute-force resistance and a possible targeted lockout. Not a direct bypass.

Recommendation: use a shared store (Redis or the database) keyed by account and IP, add
progressive delays, cap attempts per account, and ensure the ingress normalises forwarded
headers. Add a strong password policy and MFA for the single admin account.

#### M-5. No audit trail, request correlation, metrics endpoint, or alerting

Evidence:

- Admin mutations are not logged with actor, target, old/new state, or request ID.
- There is no Actuator/Micrometer/Prometheus endpoint; `/api/admin/metrics` is a business
  summary, not operational telemetry.
- Terraform provisions Log Analytics but no metric alerts or action groups.
- `GlobalExceptionHandler` logs unexpected exceptions but there is no request ID to correlate
  them with a customer report or an ingress log.

Impact: incident response and reconciliation are manual; payment or data-integrity problems
may be discovered only by a customer.

Recommendation: add structured logs with a request ID, an audit table for admin actions
(status changes, review moderation, deletions), Micrometer/Actuator health and metrics, and
Azure Monitor alerts for 5xx rate, latency, DB connection failures, and payment webhook
failures.

#### M-6. Cancellation and refund workflow is incomplete

Evidence:

- `BookingService.updateBookingStatus` can set a paid booking to `CANCELLED` without calling
  the provider or recording a refund.
- Refunds are only applied when a `transaction.refunded` webhook arrives.
- `AdminMetricsService` counts every `PAID` payment as paid revenue, including payments whose
  booking was later cancelled. The field is documented as revenue, not gross collections.
- There is no admin refund endpoint or reconciliation report.

Impact: the dashboard can overstate realised revenue, and staff have no supported way to
refund a cancellation.

Recommendation: define the cancellation policy; initiate or record refunds explicitly; exclude
cancelled paid bookings from realised revenue or label the metric as gross; add an admin refund
action with an audit trail.

#### M-7. Booking creation has no idempotency key

Evidence:

- `POST /api/bookings` always inserts a new row. Timed slots reject a second booking, but
  untimed options (for example hostel stays) can be duplicated by a double click or retry.
- There is no client-generated request ID or unique constraint to collapse retries.

Impact: duplicate rows and support work; for timed options the second request fails with a
slot conflict, which is a confusing UX rather than a data problem.

Recommendation: accept an idempotency key, store it with a unique constraint, and return the
original result for repeats. At minimum, disable the submit button while the request is in
flight and document retry behaviour.

#### M-8. No graceful shutdown

Evidence: neither `application.properties` nor `application-prod.properties` sets
`server.shutdown=graceful`, and the Container App has no explicit termination grace period.

Impact: deploys and scale-in can drop in-flight bookings or payment webhook processing.

Recommendation: set `server.shutdown=graceful` with a lifecycle timeout, add a termination
grace period to the Container App, and make webhook handling idempotent (it already is).

### 3.3 Low

#### L-1. SPA fallback does not handle trailing slashes

Confirmed live: `/reservation` returns 200, but `/reservation/` returns 404. The same applies to
`/signin/` and `/admin/`. `HomeController.java:9` maps only the exact extensionless paths.
This breaks copied URLs, some redirects, and crawlers that normalise with a trailing slash.

Recommendation: forward any non-API, non-asset GET path to `index.html`, or add explicit
trailing-slash mappings. Add a regression test for both forms.

#### L-2. Error semantics and an internal type leak

Confirmed live: `GET /api/bookings/999999` and `PATCH /api/bookings/999999/status` return
`400` with `Booking not found...` instead of `404`; `DELETE` of a missing booking/review
returns `204`. A bad cursor returns the Java conversion message
`Failed to convert value of type 'java.lang.String' to required type 'java.lang.Long'...`,
which exposes internal types and echoes input.

Recommendation: use `404` for missing resources, `204` only for an intentional idempotent
delete, and a generic validation message for type mismatches. Keep detailed causes in logs.

#### L-3. Dead request contract and stale documentation

- `PaymentController.java:43-49` accepts `@Valid PaymentInitiateRequest` but
  `PaymentService.initiatePayment` ignores it; the client only needs the access-token header.
- `README.md:318` still says "Compare passwords (plain)" while `README.md:738` says BCrypt and
  the code uses BCrypt. The diagram should be corrected.
- The social links in `Visit.jsx` currently use generic Lucide icons (`AtSign`, `Camera`,
  `Play`, `Share2`) because the installed `lucide-react` no longer exports the brand icons.
  The build passes, but the links do not visually identify Instagram/X/YouTube/TikTok.

Recommendation: remove or repurpose the unused DTO argument; fix the README diagram; use inline
brand SVGs or a maintained brand-icon package.

#### L-4. CI and supply-chain gaps

- CI runs lint, tests, build, and packaging, but no dependency or container scan (no
  `npm audit`, OWASP dependency-check, CodeQL, Trivy, or Dependabot configuration).
- Docker base images use floating tags (`node:22-alpine`, `maven:3.9.9-eclipse-temurin-21`,
  `eclipse-temurin:21-jre-jammy`) rather than digests.
- Terraform is plan-only from CI with `-backend=false` and local state; apply is deliberately
  manual, so the pipeline does not verify drift against live state.
- There are no Azure Monitor alerts, no backup restore test, and no documented RTO/RPO.
- `.gitignore` does not ignore `.env` or `.env.*`; only examples are tracked today.

Recommendation: add Dependabot/CodeQL/Trivy and `npm audit`/OWASP checks, pin image digests,
move Terraform to a remote backend with a controlled apply job, add alerts and a restore drill,
and ignore `.env*` by default.

## 4. Positive controls verified

- **Payment integrity:** HMAC-SHA256 over the raw webhook body with constant-time comparison;
  invalid signatures returned 401. Amount, currency, and order id mismatches were rejected.
  Paid, failed, refunded, and replayed events produced the expected state transitions.
- **Booking access:** CARD bookings receive a 36-character token; only its SHA-256 hash is
  stored, and comparison is constant-time (`Booking.java:71-87`). Missing/wrong tokens were
  rejected for initiate, cash, and status endpoints.
- **Admin RBAC:** missing, malformed, expired, and non-admin tokens were rejected; forged
  ADMIN tokens only worked because the test secret was deliberately configured. No token
  bypass was found.
- **Input handling:** SQL-injection-style strings were treated as data; malformed JSON and
  invalid enums returned 400; oversized known fields were rejected; React escapes stored
  review/booking text and no dangerous HTML sink exists.
- **Browser hardening:** `nosniff`, `DENY`, Referrer-Policy, Permissions-Policy, COOP, and
  HSTS on HTTPS/`X-Forwarded-Proto` were present. H2 console and debug endpoints returned 404
  in the packaged app. CORS did not reflect an arbitrary origin.
- **Data layer:** the SQL Server Testcontainers concurrency test passes; the N+1/query-count
  test passes; JPA queries are parameterised; the slot lock uses a primary-key `findForUpdate`.
- **Deployment shape:** single-origin SPA + API, non-root runtime container, TLS-only ingress,
  hashed assets with immutable caching, and production gzip enabled.

## 5. Capacity notes

- Local H2 read smoke: ~394 req/s, p95 208 ms at 50 concurrent requests (1,200 requests, no
  errors). Admin metrics: ~230 req/s, p95 77 ms at 10 concurrent (300 requests, no errors).
  These numbers do not include Azure SQL network latency, serverless resume, or ACA ingress.
- The main scale risks are not raw CPU: they are unbounded list queries, full-table aggregate
  metrics, a 5-connection pool per replica, serverless auto-pause, and large JSON bodies.
- Payment provider calls have a 3-second connect and 7-second read timeout
  (`YouCanPayGateway.java:45-58`). There is no retry, circuit breaker, or bulkhead around
  them, and webhook processing performs a synchronous provider lookup in production.
- The admin dashboard loads pages of 50; the public site loads 12 reviews. Those paths are
  bounded. The legacy no-parameter paths are the unbounded ones.

## 6. Recommended order

**P0 — this week**

1. Rotate exposed secrets if the state file is not strictly single-user/trusted; make state
   files `600`; move Terraform state to an encrypted remote backend.
2. Wire Key Vault into Container Apps with managed identity; remove inline secret values.
3. Disable public SQL access (private endpoint/VNet) or restrict the firewall, and replace
the server-admin app login with a contained user.
4. Add unpaid-booking expiry and rate limits to booking/payment initiation.
5. Add payment reconciliation for `PENDING` transactions and duplicate-charge detection.
6. Replace `ddl-auto=update` with a versioned migration and `validate`.

**P1 — next**

7. Default list limits, global request-size caps, DB-aware readiness, graceful shutdown.
8. CSP, shorter admin token lifetime/revocation, and a shared login-throttle store.
9. Audit logging, request IDs, Actuator/Micrometer, and Azure alerts.
10. Cancellation/refund workflow and revenue definition.

**P2 — backlog**

11. Trailing-slash routing, error semantics, dead DTO, README diagram, brand icons.
12. CI dependency/container scanning, Docker digest pinning, Terraform apply/drift, restore
    drill, and `.env*` ignore.

## 7. Limitations

- The live app ran with the default H2 profile, not Azure SQL, and the payment provider was a
  local fake. The SQL Server Testcontainers test covers dialect/concurrency, but not Azure
  network, firewall, serverless resume, or production configuration.
- The app ran as a single local replica. Multi-replica behaviour of the in-memory login
  throttle and ACA probes was reasoned from configuration, not exercised.
- No real You Can Pay sandbox/live credentials were used; the signed-body and amount-unit
  contract was tested against the local fake and the existing gateway tests.
- No browser rendering/E2E framework was available; frontend checks are Node-level tests,
  lint, and a production build. A browser test should cover the payment redirect, session
  restore, and admin flows.
- The audit did not include fuzzing, a full dependency CVE audit, a real load test, or a
  production penetration test.
- The working tree was changing during the audit. The frontend `Visit.jsx` change and the
  related build issue were handled by a concurrent process; re-run the full pipeline after
  all concurrent edits settle.

## 8. Evidence commands

```bash
# backend
cd backend && ./mvnw -B -ntp clean verify
./mvnw -B -ntp -DskipTests clean package

# frontend
cd frontend && npm test && npm run lint && npm run build

# live smoke (summary)
# 93 checks against http://127.0.0.1:18080 with a fake provider on :19090
# 92 passed; /reservation/ returned 404
```

No secret values are reproduced in this report.
