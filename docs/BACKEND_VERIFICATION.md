# Backend verification and Azure SQL migration

On 3 December 2026, the deployed Ziggiz app already used the Azure SQL database `ziggizdb`. The database needed three columns and two indexes for the backend in this checkout. The upgrade ran against the existing database at 11:05 UTC. The application fixes below are in the working tree. The deployed application image has its own release cycle.

## Production database

The production Container App uses the `prod` profile and connects to `ziggiz-sql-75c729.database.windows.net` with TLS and certificate validation. A read through the deployed catalogue returned six services and 26 options. The local development database is in-memory H2. No separate persistent Ziggiz source or backup was identified in the checkout.

The migration added nullable `bookings.customer_name`, `bookings.payment_access_hash`, and `reviews.author_name`. It added `ix_booking_slot` for option/date/time/status lookups and `ix_payment_transaction` for provider transaction lookups. Existing bookings and reviews can still display names from their linked users. Each new card booking stores a hash of its checkout token. [SQL migration](../backend/src/main/resources/sql/20261203-booking-access.sql)

| Production table | Rows before | Rows after |
| --- | ---: | ---: |
| services | 6 | 6 |
| service_options | 26 | 26 |
| users | 9 | 9 |
| bookings | 1 | 1 |
| payments | 0 | 0 |
| reviews | 4 | 4 |

Direct SQL queries confirmed the columns and both indexes after commit. The migration contains schema changes only. The operator used the existing Key Vault credential over an encrypted connection and removed the temporary single-IP SQL firewall rule. A subsequent firewall-rule listing confirmed removal. After the upgrade, the deployed health, catalogue, public reviews and payment availability endpoints all returned HTTP 200. The public reviews endpoint returned three displayed reviews. Card checkout was disabled.

### Reapplying or recovering

Run the SQL file as one batch against an existing Ziggiz schema. In SQL Server Management Studio or Azure SQL Query Editor, select the target database and confirm `SELECT DB_NAME()` before running it. The script acquires a transaction-scoped application lock, limits lock waits to five seconds, and rolls back on failure. It checks column and index names so a second run skips objects already present. A new, empty installation still follows the application's existing schema bootstrap.

The previous application can run with the additional nullable columns and indexes. Leave them in place during an application rollback to preserve names and payment access hashes written by a newer release. For data recovery, Azure reported an earliest restore time of 2 December 2026 at 10:34:26 UTC during this check. A point-in-time restore creates a separate database. Verify it before redirecting traffic. [Microsoft’s Azure SQL restore guide](https://learn.microsoft.com/en-us/azure/azure-sql/database/recovery-using-backups?view=azuresql)

## Feature verification

| Area | Checks |
| --- | --- |
| Startup and catalogue | Application startup, health, seed idempotence, service list and detail, options, and eager-loading query counts |
| Reservations | Timed and untimed bookings, allowed departures, cash and card, price snapshots, duplicate slots, independent concurrent options, cancellation and rebooking, admin list/detail/status changes, deletion and payment history protection |
| Reviews | Guest submission, pending visibility, approval, rejection, deletion, pagination, concurrent guest creation, and seed behavior after moderation |
| Authentication and access | Admin login, signed JWT checks, role restrictions, failed-login throttling, request validation, cache headers and development diagnostics |
| Payments | Booking token checks, start and poll checkout, switch to cash, signed notifications, amount/currency/order checks, failure, late settlement, refunds and duplicate delivery |
| Admin reporting | Reservation counts and amounts by status, pending payment total, paid revenue, and revenue after refund |
| Database compatibility | Shared HTTP contracts on H2 and SQL Server 2022, production-profile startup, native slot query, concurrent writes, and running the upgrade twice with an existing booking |

The application HTTP tests start Spring on a real port and use the real repositories and seeder. Payment flow tests use a local gateway double. Separate adapter tests verify the requests sent to YouCan Pay and map provider responses. Live card processing and browser 3-D Secure require provider credentials and were outside the tested path.

### Security and bug fixes

- Guest payment status and changes require the booking token. An email address no longer grants access to a legacy booking, and the frontend keeps guest email out of status URLs. Guests whose bookings predate tokens can contact the crew for assistance. Already initiated charges can still settle through signed notifications.
- API responses carrying checkout or admin credentials use `Cache-Control: no-store`. The webhook reads at most 256 KiB plus one byte before returning HTTP 413 for an oversized request.
- A fresh local installation seeds the admin login only when `ADMIN_PASSWORD` is configured. Login throttling tracks at most 10,000 client addresses per replica and evicts the least recently used entry. Each replica enforces its own limit.
- The production profile explicitly selects the SQL Server driver. Development diagnostics are excluded when production is active. The opt-in local H2 console allows its own same-origin frames.
- OSV returned zero matching advisories for all 86 Maven coordinates in the resolved runtime dependency list. This check covered application dependencies at the time of the run. The container OS, JDK and third-party gateway were outside the dependency scan. [OSV batch query reference](https://google.github.io/osv.dev/post-v1-querybatch/)

### Reproduce the verification

From the repository root, with Docker running and Java 21 available, run the following commands. The SQL Server suite starts one disposable container. CI checks its Surefire report for skipped tests before accepting the backend build.

```bash
(cd frontend && npm ci && npm test && npm run build)
(cd backend && ./mvnw -B -ntp clean verify)
```

Maven writes per-suite results under `backend/target/surefire-reports/` and the executable JAR under `backend/target/`. Building the frontend first puts the reservation, sign-in and admin pages in the same JAR that serves the API. These tests use temporary databases and local payment fixtures.
