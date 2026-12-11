# MANCH — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with **JavaScript** across a layered Node.js/Express/MongoDB backend and an original React/Vite/Tailwind CSS Indian ticketing web application (**MANCH**). Developed using strict **Red-Green-Refactor Test-Driven Development (TDD)**.

---

## Overview

Patrons can register, sign in, search shows or filter by Indian city from the top bar, browse category chips and poster-style category rows with original SVG artwork, inspect show details with a sticky INR booking panel, and manage bookings split across **Upcoming**, **Past**, and **Cancelled** sections. Administrators manage events through a searchable admin table (create, edit, delete, and add seats).

### Tech Stack
- **Backend**: Node.js, Express, MongoDB Atlas, Mongoose, `jsonwebtoken`, `bcrypt`, `cors`, `dotenv`
- **Backend Testing**: Jest, Supertest (connected to a dedicated MongoDB test database)
- **Frontend**: React 19, Vite, Tailwind CSS v4, React Router DOM
- **Frontend Testing**: Vitest, React Testing Library, `jsdom`

---

## Project Structure

```text
Kata/
├── AGENTS.md               # Repository engineering, TDD, and commit rules
├── TEST_REPORT.md          # Captured Jest + Vitest test results & coverage
├── backend/
│   ├── src/
│   │   ├── config/         # Environment & MongoDB connection helpers
│   │   ├── controllers/    # HTTP request/response mapping
│   │   ├── middleware/     # JWT authentication, admin role guard, error handler
│   │   ├── models/         # Mongoose schemas (User, Event, Booking)
│   │   ├── routes/         # Express route definitions
│   │   ├── scripts/        # Idempotent admin seed script
│   │   ├── services/       # Business logic & MongoDB transactions
│   │   └── utils/          # AppError, transaction runner, validators
│   └── tests/              # Jest + Supertest integration & concurrency tests
└── frontend/
    └── src/
        ├── api/            # Fetch client configured via VITE_API_URL
        ├── components/     # Layout, TicketStub, EventFilters, RouteGuards, StatusStates
        ├── context/        # AuthContext (JWT & user persistence)
        ├── pages/          # Login, Register, Events, MyBookings, Admin
        ├── utils/          # Date & currency formatters
        └── __tests__/      # Vitest + React Testing Library specs
```

---

## Local Setup

### Prerequisites
- Node.js 20+ and npm
- MongoDB Atlas cluster (supporting transactions) with two separate databases/URIs: one for development (`MONGODB_URI`) and one for tests (`MONGODB_TEST_URI`)

### 1. Backend Setup

```powershell
cd backend
npm install
```

Create `backend/.env` based on [backend/.env.example](backend/.env.example):

```env
MONGODB_URI=<your-development-mongodb-atlas-uri>
MONGODB_TEST_URI=<your-separate-test-mongodb-atlas-uri>
JWT_SECRET=<your-jwt-signing-secret>
ADMIN_EMAIL=<admin-email>
ADMIN_PASSWORD=<admin-password>
SEED_USER_PASSWORD=<demo-users-password>
CORS_ORIGIN=http://localhost:5173
PORT=5000
```

Seed the initial admin user and optional Indian demo dataset (both idempotent and safe to re-run), then start the API server:

```powershell
npm run seed:admin
npm run seed:demo
npm run dev
```

Run backend tests and coverage:

```powershell
npm test
npm run test:coverage
```

### 2. Frontend Setup

```powershell
cd frontend
npm install
```

Create `frontend/.env` based on [frontend/.env.example](frontend/.env.example):

```env
VITE_API_URL=http://localhost:5000/api
```

Start the Vite dev server (opens on `http://localhost:5173`):

```powershell
npm run dev
```

Run frontend tests and production build:

```powershell
npm test
npm run build
```

---

## API Reference

All endpoints under `/api/events` and `/api/bookings` require an `Authorization: Bearer <token>` header.

| Method | Path | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a new user (`role` is never accepted; always assigned `'user'`). |
| `POST` | `/api/auth/login` | Public | Authenticate user and return `{ token, user }`. |
| `POST` | `/api/events` | Admin | Create an event with uppercase unique `eventCode`. |
| `GET` | `/api/events` | Authenticated | List upcoming events sorted by `dateTime` ascending. |
| `GET` | `/api/events/search` | Authenticated | Search upcoming events by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`. |
| `GET` | `/api/events/:id` | Authenticated | Fetch a single event by ID. |
| `PUT` | `/api/events/:id` | Admin | Update event details and enforce unique `eventCode`. |
| `DELETE` | `/api/events/:id` | Admin | Delete an event (blocked with `409` if confirmed upcoming bookings exist). |
| `POST` | `/api/events/:id/add-seats` | Admin | Atomically add positive whole-number `{ "seats": 50 }` to an event. |
| `GET` | `/api/events/:id/bookings` *(Extra beyond assignment)* | Admin | View event bookings (patron name/email, tickets, INR total, booked date, status) plus total confirmed tickets and revenue. |
| `POST` | `/api/events/:id/book` | Authenticated | Book whole-number `{ "tickets": 2 }` for an upcoming event (available to all logged-in users, including admins). |
| `GET` | `/api/bookings/me` | Authenticated | View the logged-in user's bookings, newest first. |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel a confirmed booking before the event starts and return seats. |

### Extras Beyond the Assignment
- **Admin Event Bookings View (`GET /api/events/:id/bookings` & Admin `"View Bookings"` panel)**: Added beyond the core assignment specification so administrators can see `Tickets Sold` directly in the scheduled events table and inspect per-event patron bookings (without exposing password fields), total confirmed tickets, and confirmed INR revenue.

---

## Design Decisions

1. **Layered Backend Architecture (`routes` → `controllers` → `services` → `models`)**: Keeps HTTP status mapping separate from domain validation and Mongoose queries.
2. **Case-Insensitive Unique Event Codes**: `eventCode` is trimmed and stored uppercase in MongoDB with a unique index, ensuring `"rock-2026"` and `"ROCK-2026"` cannot collide on create or update.
3. **Registration Role Isolation**: `POST /api/auth/register` whitelists only `name`, `email`, and `password` and explicitly sets `role: 'user'` so callers can never escalate privileges.
4. **Transactions & Atomic Seat/Status Updates**: Booking (`POST /api/events/:id/book`) and cancellation (`POST /api/bookings/:id/cancel`) execute inside MongoDB transactions (`session.withTransaction`) using conditional `findOneAndUpdate` filters (`seatsAvailable: { $gte: tickets }` and `status: 'confirmed'`) to prevent overselling and double-refunds under concurrent requests.
5. **Search Route Ordering & Date-Only End Dates**: `GET /api/events/search` is mounted before `GET /api/events/:id`, enforces `dateTime > now` even if `startDate` is in the past, and extends date-only `endDate` values (`YYYY-MM-DD`) through `23:59:59.999Z`.
6. **Event Delete Guard**: `DELETE /api/events/:id` checks inside a transaction for confirmed bookings on upcoming events and rejects deletion with `409 Conflict`, while permitting deletion when bookings are cancelled or the event is in the past.
7. **Price Locked at Booking Time**: Bookings compute and persist `totalPrice` at purchase time so subsequent admin price changes do not alter historical receipts.

---

## Screenshots

> Add screenshots captured from the running application below before final submission.

- **Login & Registration**: `![Auth Screen](docs/screenshots/auth.png)` *(placeholder)*
- **MANCH Discovery, Top-Bar Search/City Selector & Category Rows**: `![Events Dashboard](docs/screenshots/events-dashboard.png)` *(placeholder)*
- **Event Detail & Sticky INR Booking Panel**: `![Event Detail](docs/screenshots/event-detail.png)` *(placeholder)*
- **My Bookings (Upcoming, Past & Cancelled)**: `![My Bookings](docs/screenshots/my-bookings.png)` *(placeholder)*
- **Admin Table (`Tickets Sold` & `"View Bookings"` Panel — Extra)**: `![Admin Desk & Bookings Panel](docs/screenshots/admin-desk.png)` *(placeholder)*

---

## Test Report

See [TEST_REPORT.md](TEST_REPORT.md) for the full output and backend coverage metrics from running both test suites (89/89 tests passing: 72 backend integration/concurrency tests + 17 frontend component tests).

---

## My AI Usage

### Tools Used
- **Antigravity**
- **Claude**

### How They Were Used
- **Restarting on a Fresh Repository**: I originally started a first attempt, deleted it, and restarted cleanly in a fresh repository so the commit history, `AGENTS.md` guidelines, and Red-Green-Refactor workflow were structured properly from the first commit.
- **Antigravity**:
  - Initialized the fresh Git repository, `.gitignore`, `AGENTS.md`, and environment templates (`backend/.env.example`, `frontend/.env.example`), then paused so I could populate `backend/.env` with my own MongoDB Atlas and admin credentials.
  - Followed strict Red-Green-Refactor TDD across backend and frontend: wrote failing Jest/Supertest specs before implementing auth (`register`, `login`, `seedAdmin`), event CRUD/search/middleware, transactional booking/cancellation/concurrency controls, and env-configured CORS.
  - Audited backend test coverage (`96.64%` statements) and added edge-case tests, then scaffolded and implemented the React/Vite/Tailwind frontend (box-office ticket-stub UI) starting from Vitest tests for booking, cancellation, admin access control, and validation.
  - Ran the full backend and frontend test suites, verified the production build, and generated [TEST_REPORT.md](TEST_REPORT.md) and this `README.md`.
- **Claude**:
  - Used alongside Antigravity during this assessment (complete unedited session logs to be placed in `prompts/`).
- **Co-Author Email (`antigravity@example.com`)**:
  - Every AI-assisted commit includes two blank lines followed by `Co-authored-by: Antigravity <antigravity@example.com>` as specified in `AGENTS.md`. That placeholder email address was used intentionally to attribute Antigravity's contributions transparently without inventing or exposing a personal or internal email address.

### Reflection

<!-- Leave blank for author's personal reflection -->
