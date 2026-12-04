# ZIGGIZ Surf Co.

<p align="center">
  <img src="frontend/public/images/surf/surf1.jpeg" alt="Ziggiz Surf Co — surfer riding a wave at golden hour" width="820">
</p>

A full-stack **surf-tourism platform** with a React frontend and Spring Boot backend — booking management, review system, YouCan Pay card payments, and an admin dashboard with JWT authentication.

## Live Deployment

**<https://ziggiz-app.whiteisland-efb0a2a8.germanywestcentral.azurecontainerapps.io>**

One Azure Container App serves the React SPA and the same-origin `/api`; there
is no separate public backend hostname. See
[`AZURE_DEPLOYMENT.md`](AZURE_DEPLOYMENT.md) for the full guide and
[`docs/DEPLOYMENT_AUDIT.md`](docs/DEPLOYMENT_AUDIT.md) for the change report and
architecture diagram.

---

## Tech Stack

| Layer               | Tool                        | Purpose                                       |
| ------------------- | --------------------------- | --------------------------------------------- |
| **Frontend**  | React 19 + Vite 8           | Component architecture, instant HMR           |
| **Styling**   | Tailwind CSS v4             | Utility classes + design tokens via`@theme` |
| **Motion**    | Framer Motion 13            | Scroll-linked transforms, reveals, loader     |
| **Scrolling** | Lenis                       | Inertial smooth scrolling                     |
| **Routing**   | React Router 7              | Client-side page routing                      |
| **Backend**   | Spring Boot 4.1.3 + Java 17 | REST API, JPA, JWT auth                       |
| **Database**  | H2 (dev) / Azure SQL Basic (prod) | Fast local dev; flat-cost SQL in production  |
| **ORM**       | Spring Data JPA + Hibernate | Entity management, lazy loading               |
| **Auth**      | JWT (jjwt 0.12.6)           | Token-based admin authentication              |
| **Payments**  | YouCan Pay API v2           | MAD card payments + signed webhooks           |
| **Icons**     | lucide-react                | Tree-shakeable icon set                       |

---

## Production Architecture

```mermaid
graph TB
    Browser["Browser<br/>one HTTPS origin"] -->|"HTTPS"| App
    subgraph Azure["Azure — ziggiz-prod-rg"]
        App["Container App: ziggiz-app<br/>React SPA + Spring Boot /api"]
        App -->|"JDBC / TLS"| SQL["Azure SQL Basic<br/>ziggizdb"]
        App -->|"pull"| ACR["ACR: ziggizacr75c729"]
        App -->|"logs"| LOG["Log Analytics"]
        KV["Key Vault"] -.->|"secrets"| App
    end
```

The SPA and API share the origin, so production uses a relative `/api` base and
needs no CORS.

---

## Development Architecture

```mermaid
graph TB
    subgraph Frontend["Frontend (React + Vite)"]
        Home["Home Page"]
        Reservation["Reservation Page"]
        SignIn["Sign In Page"]
        AdminDash["Admin Dashboard"]
    end

    subgraph Backend["Backend (Spring Boot)"]
        AuthAPI["AuthController"]
        BookingAPI["BookingController"]
        ReviewAPI["ReviewController"]
        ServiceAPI["ServiceController"]
        PaymentAPI["PaymentController"]
    end

    subgraph Database["Database (H2 dev / Azure SQL prod)"]
        Users[(Users)]
        Bookings[(Bookings)]
        Payments[(Payments)]
        Reviews[(Reviews)]
        Services[(Services)]
    end

    YCP["YouCan Pay API"]

    Home -->|"fetch services/reviews"| ServiceAPI
    Home -->|"submit review"| ReviewAPI
    Reservation -->|"create booking"| BookingAPI
    Reservation -->|"fetch services"| ServiceAPI
    Reservation -->|"initiate payment"| PaymentAPI
    SignIn -->|"login"| AuthAPI
    AdminDash -->|"manage bookings"| BookingAPI
    AdminDash -->|"manage reviews"| ReviewAPI

    PaymentAPI -->|"tokenize + verify"| YCP
    YCP -->|"signed webhook"| PaymentAPI
    BookingAPI --> Bookings
    BookingAPI --> Users
    PaymentAPI --> Payments
    PaymentAPI --> Bookings
    ReviewAPI --> Reviews
    ReviewAPI --> Users
    ServiceAPI --> Services
    AuthAPI --> Users
```

---

## Class Diagram

```mermaid
classDiagram
    class User {
        +Long id
        +String fullName
        +String email
        +String password
        +Role role
        +List~Booking~ bookings
        +List~Review~ reviews
    }

    class Role {
        <<enum>>
        ADMIN
        CLIENT
    }

    class Booking {
        +Long id
        +ServiceOption option
        +LocalDate date
        +LocalTime sessionTime
        +Integer people
        +BigDecimal unitPriceMad
        +BigDecimal totalPriceMad
        +User user
        +String message
        +BookingStatus status
        +LocalDateTime createdAt
    }

    class BookingStatus {
        <<enum>>
        PENDING
        CONFIRMED
        CANCELLED
    }

    class SurfService {
        +Long id
        +String name
        +String description
        +String image
        +boolean requiresTime
        +List~ServiceOption~ options
    }

    class ServiceOption {
        +Long id
        +String name
        +String note
        +BigDecimal priceMad
        +SurfService service
    }

    class Payment {
        +Long id
        +Booking booking
        +PaymentStatus status
        +BigDecimal amountMad
        +String currency
        +String provider
        +String providerTransactionId
        +String providerTokenId
        +String failureReason
    }

    class PaymentStatus {
        <<enum>>
        PENDING
        PAID
        FAILED
        REFUNDED
    }

    class Review {
        +Long id
        +String quote
        +User user
        +String authorRole
        +Integer rating
        +Boolean displayed
    }

    User "1" --> "*" Booking : makes
    User "1" --> "*" Review : writes
    SurfService "1" --> "*" ServiceOption : contains
    ServiceOption "1" --> "*" Booking : referenced by
    Booking "1" --> "0..1" Payment : paid by
    User --> Role
    Booking --> BookingStatus
    Payment --> PaymentStatus
```

---

## Sequence Diagram — Booking Flow

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend
    participant BE as Backend
    participant DB as Database

    User->>FE: Fill reservation form
    FE->>FE: Client-side validation
    FE->>BE: POST /api/bookings
    BE->>BE: Validate request (Bean Validation)
    BE->>DB: Find or create User by email
    BE->>DB: Check time-slot overlap
    alt Slot available
        BE->>DB: Save Booking (status=PENDING)
        BE-->>FE: 201 Created { booking }
        FE-->>User: Show confirmation screen
    else Slot conflict
        BE-->>FE: 400 { error: "Time slot already booked" }
        FE-->>User: Show error with retry button
    end
```

---

## Sequence Diagram — Payment Flow

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend
    participant BE as Backend
    participant YCP as YouCan Pay
    participant DB as Database

    User->>FE: Open booking and click Pay
    FE->>BE: POST /api/payments/bookings/{id}/initiate { email }
    BE->>DB: Load booking + price snapshot
    BE->>YCP: POST /api/tokenize (amount in centimes, MAD)
    YCP-->>BE: transaction_id + token.id
    BE->>DB: Save Payment(status=PENDING)
    BE-->>FE: tokenId, publicKey, sandbox
    FE->>YCP: yp.js card form + 3-D Secure
    YCP-->>User: Payment result
    YCP->>BE: POST /api/payments/webhook/youcanpay
    BE->>BE: Verify X-YOUCANPAY-SIGNATURE (HMAC-SHA256)
    BE->>YCP: GET /api/v2/transactions/{id}
    YCP-->>BE: Settled transaction
    BE->>DB: Payment PAID + Booking CONFIRMED
```

---

## Sequence Diagram — Review Flow

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend
    participant BE as Backend
    participant DB as Database

    Note over User,DB: User submits review
    User->>FE: Fill review form
    FE->>BE: POST /api/reviews
    BE->>DB: Find or create User by email
    BE->>DB: Save Review (displayed=false)
    BE-->>FE: 201 Created { review }

    Note over User,DB: Admin approves review
    actor Admin
    Admin->>FE: Open Admin Dashboard
    FE->>BE: GET /api/reviews/all (Bearer token)
    BE->>DB: Find all reviews
    DB-->>BE: Reviews list
    BE-->>FE: Reviews (pending + approved)
    FE-->>Admin: Show reviews tab
    Admin->>FE: Click approve on pending review
    FE->>BE: PATCH /api/reviews/{id}/approve (Bearer token)
    BE->>DB: Update displayed=true
    BE-->>FE: 200 OK { review }
    FE-->>Admin: Review moves to approved section

    Note over User,DB: Review appears on homepage
    User->>FE: Refresh homepage
    FE->>BE: GET /api/reviews/latest
    BE->>DB: Find reviews where displayed=true
    DB-->>BE: Approved reviews
    BE-->>FE: Reviews list
    FE-->>User: Show in testimonial carousel
```

---

## Sequence Diagram — Authentication Flow

```mermaid
sequenceDiagram
    actor Admin
    participant FE as Frontend
    participant BE as Backend
    participant DB as Database

    Admin->>FE: Enter email + password
    FE->>BE: POST /api/auth/login
    BE->>DB: Find user by email
    DB-->>BE: User record
    BE->>BE: Compare passwords (plain)
    alt Credentials valid
        BE->>BE: Generate JWT token
        BE-->>FE: 200 { token, user }
        FE->>FE: Store token + user in localStorage
        FE-->>Admin: Redirect to /admin
    else Invalid credentials
        BE-->>FE: 401 { error: "Invalid credentials" }
        FE-->>Admin: Show error message
    end

    Note over Admin,DB: Subsequent admin requests
    Admin->>FE: Perform admin action
    FE->>BE: Request with Authorization: Bearer token
    BE->>BE: Extract & validate JWT
    alt Token valid + role=ADMIN
        BE->>BE: Process request
        BE-->>FE: 200 OK
    else Invalid/expired token
        BE-->>FE: 401 Unauthorized
        FE-->>Admin: Redirect to /signin
    end
```

---

## Activity Diagram — Reservation Process

```mermaid
flowchart TD
    Start([User visits /reservation]) --> FetchServices[Fetch services from API]
    FetchServices --> ShowForm[Show reservation form]
    ShowForm --> SelectService[Select service type]
    SelectService --> SelectOption[Select service option]
    SelectOption --> IsActivity{Is activity service?}
    IsActivity -->|Yes| SelectTime[Select time slot]
    IsActivity -->|No| SelectDate[Select date]
    SelectTime --> SelectDate
    SelectDate --> FillDetails[Fill name, email, people, message]
    FillDetails --> Submit[Click Confirm reservation]
    Submit --> ClientValidate{Client validation passes?}
    ClientValidate -->|No| ShowErrors[Show validation errors]
    ShowErrors --> FillDetails
    ClientValidate -->|Yes| SendAPI[POST /api/bookings]
    SendAPI --> ServerValidate{Server validation passes?}
    ServerValidate -->|No| ShowServerErrors[Show server error + retry button]
    ShowServerErrors --> Submit
    ServerValidate -->|Yes| CheckOverlap{Time slot available?}
    CheckOverlap -->|No| ShowOverlap["Show "Slot already booked""]
    ShowOverlap --> SelectTime
    CheckOverlap -->|Yes| SaveBooking[Save booking as PENDING]
    SaveBooking --> ShowConfirm[Show confirmation screen]
    ShowConfirm --> End([Done])

    style Start fill:#071B2E,color:#fff
    style End fill:#071B2E,color:#fff
    style ShowConfirm fill:#2E86C1,color:#fff
    style ShowErrors fill:#F2B705,color:#000
    style ShowServerErrors fill:#F2B705,color:#000
    style ShowOverlap fill:#F2B705,color:#000
```

---

## Activity Diagram — Review Approval Process

```mermaid
flowchart TD
    Start([User submits review]) --> Validate{Valid input?}
    Validate -->|No| Reject[Return 400 error]
    Reject --> Fail([End])
    Validate -->|Yes| CreateUser[Find or create User]
    CreateUser --> SaveReview[Save review with displayed=false]
    SaveReview --> Success[Return 201 Created]
    Success --> Pending([Review is pending])

    Pending --> AdminDash[Admin opens dashboard]
    AdminDash --> FetchAll[GET /api/reviews/all]
    FetchAll --> ShowPending[Show pending reviews]
    ShowPending --> AdminAction{Admin action}

    AdminAction -->|Approve| SetDisplayed[PATCH /approve - set displayed=true]
    AdminAction -->|Reject| SetHidden[PATCH /reject - set displayed=false]
    AdminAction -->|Delete| DeleteReview["DELETE /reviews/:id"]

    SetDisplayed --> Approved([Review visible on homepage])
    SetHidden --> Hidden([Review hidden from homepage])
    DeleteReview --> Removed([Review deleted])

    style Start fill:#071B2E,color:#fff
    style Approved fill:#2E86C1,color:#fff
    style Hidden fill:#B5793F,color:#fff
    style Removed fill:#F2B705,color:#000
    style Reject fill:#F2B705,color:#000
```

---

## API Endpoints

### Public

| Method   | Path                | Description                      |
| -------- | ------------------- | -------------------------------- |
| `GET`  | `/`               | Health check                     |
| `POST` | `/api/auth/login` | Admin login → JWT token         |
| `GET`  | `/api/services`   | List all services with options   |
| `POST` | `/api/bookings`   | Create a booking                 |
| `GET`  | `/api/reviews`    | Get displayed (approved) reviews |
| `GET`  | `/api/reviews/latest` | Get up to three of the newest approved reviews |
| `POST` | `/api/reviews`    | Submit a review (starts hidden)  |

### Guest payments and signed provider webhooks

| Method   | Path                                      | Description                                      |
| -------- | ----------------------------------------- | ------------------------------------------------ |
| `POST` | `/api/payments/bookings/{id}/initiate`  | Tokenize a booking payment with YouCan Pay       |
| `POST` | `/api/payments/bookings/{id}/cash` | Switch an active, unsettled booking to cash |
| `GET`  | `/api/payments/bookings/{id}` | Get payment status for the booking owner         |
| `POST` | `/api/payments/webhook/youcanpay`       | Receive signed YouCan Pay transaction events     |

### Admin (requires `Authorization: Bearer <token>`)

| Method     | Path                              | Description                         |
| ---------- | --------------------------------- | ----------------------------------- |
| `GET`    | `/api/bookings`                 | List all bookings                   |
| `GET`    | `/api/bookings/{id}`            | Get booking by ID                   |
| `GET`    | `/api/bookings/status/{status}` | Filter bookings by status           |
| `PATCH`  | `/api/bookings/{id}/status`     | Update booking status               |
| `DELETE` | `/api/bookings/{id}`            | Delete a booking without payment history |
| `GET`    | `/api/reviews/all`              | List all reviews (including hidden) |
| `PATCH`  | `/api/reviews/{id}/approve`     | Approve review (displayed=true)     |
| `PATCH`  | `/api/reviews/{id}/reject`      | Hide review (displayed=false)       |
| `DELETE` | `/api/reviews/{id}`             | Delete a review                     |
| `GET`    | `/api/admin/metrics`            | Reservation and revenue metrics     |

`GET /api/admin/metrics` returns reservation counts by status, total and
per-status reservation amounts in MAD, paid reservation/revenue totals, and
pending payment totals. It requires an admin token and is sent with
`Cache-Control: no-store`.

Booking and review lists accept `limit` (1–100) and `after` (the last ID received).
Rows are ordered by ascending ID. With neither parameter, older clients receive the full list.

For local admin access, set `ADMIN_PASSWORD` before starting the backend and sign in as `admin@ziggiz.com`.

---

## Online Payments (YouCan Pay)

The backend implements the server side of the YouCan Pay card flow for MAD
payments, and the React reservation page renders the browser card form. The
reservation form offers two payment methods — **Pay now by card** (the flow
below) and **Pay on arrival** (the booking stays `PENDING` and is settled in
cash at check-in; no payment record is created).

1. Creating a card booking returns `booking.paymentAccessToken` once. Send it
   in the `X-Booking-Token` header when initiating or reading its payment.
   `POST /api/payments/bookings/{id}/initiate` takes the booking email in the JSON body
   and returns a YouCan Pay token. The amount is the booking price snapshot (unit price ×
   people), converted to centimes.
2. The frontend renders the card form with `yp.js` and completes 3-D Secure.
3. YouCan Pay calls `POST /api/payments/webhook/youcanpay`. The backend verifies
   the `X-YOUCANPAY-SIGNATURE` HMAC-SHA256 header, re-fetches the transaction
   from `GET /api/v2/transactions/{id}`, and checks the amount, currency and
   `order_id` before changing anything. In sandbox mode the transaction is read
   from the signed webhook body instead, because the v2 Transactions API only
   accepts live keys.
4. A paid event confirms an active booking. If the booking was already cancelled,
   the payment is recorded as paid and the booking stays cancelled. A failed event
   marks the payment failed. A refund cancels the booking.
5. The frontend never trusts the browser result: after `confirm()` resolves it
   polls `GET /api/payments/bookings/{id}` every 2s (60s cap) until the
   webhook has moved the payment to `PAID`, then shows the confirmation screen.

Guests with older bookings that predate checkout tokens should contact the crew for payment help. Signed provider events still settle outstanding charges. Payment status requests carry the booking token in the header.

With `YOUCANPAY_SANDBOX=true`, tokenization uses
`https://youcanpay.com/sandbox/api/tokenize` and the backend expects sandbox
keys (`pri_sandbox_...` / `pub_sandbox_...`). Use the test cards from the
YouCan Pay sandbox documentation; live and sandbox keys cannot be mixed.

### Configuration

Set these environment variables before starting the backend:

| Variable                    | Description                                      |
| --------------------------- | ------------------------------------------------ |
| `YOUCANPAY_PRIVATE_KEY`   | Server API key (also used to verify webhooks)    |
| `YOUCANPAY_PUBLIC_KEY`    | Public key used by `yp.js` in the browser       |
| `YOUCANPAY_BASE_URL`      | Root API URL; defaults to `https://youcanpay.com` |
| `YOUCANPAY_SUCCESS_URL`   | Browser redirect after success                   |
| `YOUCANPAY_ERROR_URL`     | Browser redirect after failure                   |
| `YOUCANPAY_SANDBOX`       | `true` for the sandbox environment               |

Register the webhook once in the YouCan Pay dashboard (or `POST
/api/v2/webhooks`) with the events `transaction.paid`, `transaction.failed` and
`transaction.refunded`. The URL must be public HTTPS; local development needs a
tunnel such as ngrok or Cloudflare Tunnel.

### Seeded prices

Prices are stored per person on `ServiceOption.priceMad` and snapshotted onto
`Booking` when the booking is created. `null` means “price on request” and such
options cannot be paid online.

| Service       | Option                    | Price (MAD/person) |
| ------------- | ------------------------- | -----------------: |
| Quad Trips    | Sunset Dune Run           |                450 |
| Quad Trips    | Paradise Valley Ride      |                500 |
| Boat Trips    | Sunset Coast Cruise       |                600 |
| Boat Trips    | Snorkel & Hidden Coves    |                600 |
| Surf Lessons  | Grom Camp / Adult / Private | On request       |
| Surf Hostel   | Shared / Private / Surf & Stay | On request   |

---

## Getting Started

### Prerequisites

- Java 17+
- Node.js 18+
- npm

### Backend

```bash
cd backend
./mvnw spring-boot:run
# Runs on http://localhost:8080
```

### Frontend

```bash
cd frontend
npm install
npm run dev
# Runs on http://localhost:5173
```

### H2 Console

To enable the local console, set `SPRING_H2_CONSOLE_ENABLED=true` when starting the backend. Open `http://localhost:8080/h2-console/` and use `jdbc:h2:mem:ziggizdb` with user `sa`.

### Tests

```bash
# Backend unit, HTTP contract and SQL integration tests. Start Docker for the SQL Server suite.
cd backend && ./mvnw -B -ntp verify

# Frontend: 9 Node tests (payload contracts, errors, date validation)
cd frontend && npm test

# Frontend lint + production build
cd frontend && npm run lint && npm run build
```

The backend contract tests hit the real HTTP stack, database, and seeder. The
frontend tests run the same `api.js` and `validate.js` used by the app under
Node, so a field rename or status-code change fails before deployment.

---

## Project Structure

```
surf-co/
├── backend/
│   ├── src/main/java/com/ziggiz/backend/
│   │   ├── BackendApplication.java          # Entry point
│   │   ├── config/
│   │   │   ├── CorsConfig.java              # CORS for localhost:5173
│   │   │   ├── JwtUtil.java                 # JWT generate/parse
│   │   │   ├── GlobalExceptionHandler.java  # Error handling
│   │   │   ├── DataSeeder.java              # Seeds admin + services
│   │   │   └── H2ConsoleConfig.java         # H2 web console
│   │   ├── model/
│   │   │   ├── User.java                    # User entity
│   │   │   ├── Booking.java                 # Booking entity
│   │   │   ├── SurfService.java             # Service entity
│   │   │   ├── ServiceOption.java           # Service option entity
│   │   │   ├── Review.java                  # Review entity
│   │   │   ├── Payment.java                 # Payment entity
│   │   │   ├── Role.java                    # ADMIN, CLIENT
│   │   │   ├── BookingStatus.java           # PENDING, CONFIRMED, CANCELLED
│   │   │   └── PaymentStatus.java           # PENDING, PAID, FAILED, REFUNDED
│   │   ├── payment/
│   │   │   ├── PaymentGateway.java           # Provider interface (mockable)
│   │   │   ├── YouCanPayGateway.java         # Tokenize + transaction API
│   │   │   ├── YouCanPayProperties.java      # payment.youcanpay.* config
│   │   │   └── PaymentException.java         # HTTP-status error
│   │   ├── controller/
│   │   │   ├── AuthController.java          # POST /api/auth/login
│   │   │   ├── BookingController.java       # Booking CRUD
│   │   │   ├── ReviewController.java        # Review CRUD + approve/reject
│   │   │   ├── ServiceController.java       # Service listing
│   │   │   ├── PaymentController.java       # Payment initiate/status/webhook
│   │   │   ├── HomeController.java          # Health check
│   │   │   └── DebugController.java         # Debug endpoint
│   │   ├── service/
│   │   │   ├── BookingService.java          # Booking business logic
│   │   │   ├── ReviewService.java           # Review business logic
│   │   │   ├── PaymentService.java          # Payment business logic
│   │   │   └── SurfServiceService.java      # Service business logic
│   │   ├── repository/
│   │   │   ├── UserRepository.java
│   │   │   ├── BookingRepository.java
│   │   │   ├── SurfServiceRepository.java
│   │   │   ├── ServiceOptionRepository.java
│   │   │   ├── PaymentRepository.java
│   │   │   └── ReviewRepository.java
│   │   └── dto/
│   │       ├── AuthRequest.java / AuthResponse.java
│   │       ├── BookingRequest.java / BookingResponse.java
│   │       ├── PaymentInitiateRequest.java / PaymentInitiateResponse.java
│   │       ├── PaymentResponse.java
│   │       ├── ReviewRequest.java / ReviewResponse.java
│   │       └── ServiceResponse.java / ServiceOptionResponse.java
│   └── src/main/resources/
│       └── application.properties
├── frontend/
│   ├── src/
│   │   ├── App.jsx                          # Routes: /, /reservation, /signin, /admin
│   │   ├── main.jsx                         # Entry: BrowserRouter + AuthProvider + I18nProvider
│   │   ├── index.css                        # Design tokens, fonts, keyframes
│   │   ├── pages/
│   │   │   ├── Home.jsx                     # Landing page composition
│   │   │   ├── Reservation.jsx              # Booking form + payment method choice
│   │   │   ├── SignIn.jsx                   # Admin login
│   │   │   └── AdminDashboard.jsx           # Manage bookings + reviews
│   │   ├── components/
│   │   │   ├── Hero.jsx                     # Scroll-linked pinned hero
│   │   │   ├── SurfScene.jsx                # Image cross-fade engine
│   │   │   ├── Header.jsx                   # Top nav + menu trigger
│   │   │   ├── TopBar.jsx                   # Announcement marquee
│   │   │   ├── Ticker.jsx                   # Guides carousel
│   │   │   ├── Lessons.jsx                  # Services section
│   │   │   ├── Pricing.jsx                  # Prices & packages (from client rate sheets)
│   │   │   ├── HoverBanner.jsx              # Expandable panel
│   │   │   ├── Stats.jsx                    # Animated KPIs
│   │   │   ├── Testimonials.jsx             # Reviews carousel + form
│   │   │   ├── PaymentForm.jsx              # YouCan Pay card form (yp.js)
│   │   │   ├── Footer.jsx                   # Contact + map + social
│   │   │   ├── MenuOverlay.jsx              # Full-screen nav
│   │   │   ├── Loader.jsx                   # Intro loading curtain
│   │   │   ├── LanguageSwitcher.jsx         # EN/FR/AR selector
│   │   │   ├── Logo.jsx                     # Brand wordmark
│   │   │   ├── RevealText.jsx               # Text animations
│   │   │   └── UI.jsx                       # Shared primitives
│   │   ├── context/
│   │   │   └── AuthContext.jsx              # JWT auth state
│   │   ├── hooks/
│   │   │   └── useLenis.js                  # Smooth scroll
│   │   ├── lib/
│   │   │   ├── api.js                       # API client (fetch + timeout)
│   │   │   ├── validate.js                  # Form validation
│   │   │   └── motion.js                    # Framer Motion presets
│   │   └── i18n/
│   │       ├── I18nContext.jsx              # Language context (EN/FR/AR)
│   │       └── translations.js              # All translation strings
│   └── public/
│       └── images/                          # Photography assets
└── README.md
```

---

## Design System

Tokens in `frontend/src/index.css`:

| Token                       | Value                     | Use              |
| --------------------------- | ------------------------- | ---------------- |
| `sand`                    | `#060B12`               | Page background  |
| `ocean-deep`              | `#071B2E`               | Section surfaces |
| `ocean` / `ocean-light` | `#0F3D63` / `#2E86C1` | Brand blues      |
| `sun` / `coral`         | `#FFD23F` / `#F2B705` | CTAs, highlights |
| `clay`                    | `#B5793F`               | Hostel accent    |
| `ink` / `ink-soft`      | `#F5F5F0` / `#A8B0B8` | Text             |

**Typography:** Fraunces (display) + Plus Jakarta Sans (body). Cairo for Arabic.

---

## Internationalization

3 languages with full RTL support:

- **English** (en)
- **French** (fr)
- **Arabic** (ar) — auto-switches to RTL layout

---

## Deploying

The production artifact is a single image built from the repository root:

```bash
docker build -f backend/Dockerfile -t <acr>.azurecr.io/ziggiz-backend:<tag> .
```

The multi-stage Dockerfile builds the React app, packages `frontend/dist` into
the Spring Boot JAR, and runs the JAR on Java 21 as a non-root user. Terraform
provisions the Azure resources; CI pushes immutable tags and rolls the
Container App. Full instructions:

- [`AZURE_DEPLOYMENT.md`](AZURE_DEPLOYMENT.md) — architecture, Terraform,
  first-time deployment, CI secrets, operations, troubleshooting.
- [Backend verification and Azure SQL migration](docs/BACKEND_VERIFICATION.md) covers feature tests, security fixes, and the database upgrade.
- [`docs/DEPLOYMENT_AUDIT.md`](docs/DEPLOYMENT_AUDIT.md) — detailed change
  report, live verification results, and remaining risks.

---

## Notes

- H2 is in-memory in dev — data resets on restart. Production uses Azure SQL
  Basic via `application-prod.properties`.
- Admin passwords are BCrypt-hashed. The admin account is seeded from
  `ADMIN_PASSWORD`. A fresh local database creates a login only when a password is configured.
- JWT signing uses `JWT_SECRET` in production; the dev fallback is for local
  work only.
- Booking rows do not duplicate customer or service data: customer fields are derived from `User`, and the service is derived from the selected `ServiceOption`. Prices are intentionally snapshotted on the booking so later price changes do not alter existing charges.
- Service and review list endpoints use JPA entity graphs to avoid N+1 queries.
- YouCan Pay webhook registration is manual and needs a public HTTPS URL; the backend only implements the receiver.
- The React card form (`yp.js`) is implemented: `frontend/index.html` loads
  `https://youcanpay.com/yp.js`, `PaymentForm.jsx` mounts the embedded form with
  the v3 `window.yp(publicKey).elements({ token, container })` API, and the page
  only treats a payment as successful after polling
  `GET /api/payments/bookings/{id}` for the webhook-driven `PAID`
  status (the browser result is never trusted).

---

<p align="center">
  <sub>Built with salt in the air — Ziggiz Surf Co.</sub>
</p>
