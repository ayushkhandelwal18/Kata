# Kata — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with **JavaScript** across a layered Node.js/Express/MongoDB backend and an original React/Vite/Tailwind CSS Indian ticketing web application (**Kata**). Developed using strict **Red-Green-Refactor Test-Driven Development (TDD)**.

**Live Demo:** [https://kata-event-booking.vercel.app](https://kata-event-booking.vercel.app)

---

## Overview

Users can register, sign in, search shows or filter by Indian city from the top bar, browse category chips and poster-style category rows with original SVG artwork, inspect show details with a sticky INR booking panel, and manage bookings split across **Upcoming**, **Past**, and **Cancelled** sections. Administrators manage events through a searchable admin table (create, edit, delete, and add seats).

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
│   │   ├── scripts/        # Idempotent admin (seedAdmin) & demo (seedDemo) scripts
│   │   ├── services/       # Business logic & MongoDB transactions
│   │   └── utils/          # AppError, transaction runner, validators
│   └── tests/              # Jest + Supertest integration & concurrency tests
└── frontend/
    └── src/
        ├── api/            # Fetch client configured via VITE_API_URL
        ├── components/     # Layout, PosterArtwork, EventPosterCard, EventFilters, RouteGuards, StatusStates
        ├── context/        # AuthContext (JWT & user persistence)
        ├── pages/          # Login, Register, Events, EventDetail, MyBookings, Admin
        ├── utils/          # Constants, date & INR currency formatters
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

## Seeded Credentials

For evaluating the application with seeded data (passwords are read from `backend/.env` and intentionally omitted from version control):

- **Admin Account** (`cd backend; npm run seed:admin`):
  - Email: `<ADMIN_EMAIL from backend/.env>`
  - Password: `<ADMIN_PASSWORD from backend/.env>`
- **Demo Users** (`cd backend; npm run seed:demo` — 4 users with Indian names):
  - `aarav.mehta@example.com`
  - `priya.nair@example.com`
  - `rohan.kulkarni@example.com`
  - `ananya.iyer@example.com`
  - Password: `<SEED_USER_PASSWORD from backend/.env>`

> Note: If you are sharing a live deployment for evaluation, replace the `<...>` placeholders above with your chosen demo-only credentials before committing manually.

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
| `GET` | `/api/events/:id/bookings` *(Extra beyond assignment)* | Admin | View event bookings (user name/email, tickets, INR total, booked date, status) plus total confirmed tickets and revenue. |
| `POST` | `/api/events/:id/book` | Authenticated | Book whole-number `{ "tickets": 2 }` for an upcoming event (available to all logged-in users, including admins). |
| `GET` | `/api/bookings/me` | Authenticated | View the logged-in user's bookings, newest first. |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel a confirmed booking before the event starts and return seats. |

### Extras Beyond the Assignment
- **Admin Event Bookings View (`GET /api/events/:id/bookings` & Admin `"View Bookings"` panel)**: Added beyond the core assignment specification so administrators can see `Tickets Sold` directly in the scheduled events table and inspect per-event user bookings (without exposing password fields), total confirmed tickets, and confirmed INR revenue.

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

### 1. Registration (Create Pass)
![Registration Screen](docs/screenshots/register.png)

### 2. Home Discovery, Featured Show & Search Filters
![Home Discovery and Filters](docs/screenshots/home-featured-filters.png)

### 3. Category Poster Rows (Movies & Concert)
![Movies and Concert Poster Rows](docs/screenshots/category-rows-movies-concert.jpg)

### 4. Category Poster Rows (Comedy & Theatre with Sold Out Label)
![Comedy and Theatre Poster Rows](docs/screenshots/category-rows-comedy-theatre.jpg)

### 5. My Bookings (Upcoming, Past & Cancelled)
![My Bookings](docs/screenshots/my-bookings.png)

### 6. Admin Controls — Add New Event
![Admin Create Event](docs/screenshots/admin-create.png)

### 7. Admin Scheduled Events Table (Sold Counts & View Bookings)
![Admin Scheduled Events Table](docs/screenshots/admin-table.png)

---

## Test Report

See [TEST_REPORT.md](TEST_REPORT.md) for the full output and backend coverage metrics from running both test suites (90/90 tests passing: 72 backend integration/concurrency tests + 18 frontend component tests).

---

## My AI Usage

### Tools Used
- **Antigravity**
- **Claude**

### How They Were Used
- **Repository Restart**: I deleted a first attempt and restarted in a fresh repository.
- **Claude**:
  - Used for planning, drafting `ASSIGNMENT.md`, writing the prompts, design direction, code review, and git guidance.
- **Antigravity**:
  - Initialized the fresh Git repository, `.gitignore`, `AGENTS.md`, and environment templates (`backend/.env.example`, `frontend/.env.example`).
  - Implemented the backend and frontend following Red-Green-Refactor TDD: auth (`register`, `login`, `seed:admin`), event CRUD/search/middleware, transactional booking/cancellation/concurrency controls, env-configured CORS, the `seed:demo` script (36 Indian-venue events across 7 categories with IST showtimes, 4 users, and 20 bookings), the admin `GET /api/events/:id/bookings` endpoint and `"View Bookings"` panel, and the Kata React/Vite/Tailwind UI with original SVG category artwork.
  - Audited backend test coverage (`96.75%` statements) and regenerated [TEST_REPORT.md](TEST_REPORT.md) and this `README.md` from real Jest and Vitest runs.
- **Co-Author Email (`antigravity@example.com`)**:
  - Commits end with two blank lines followed by `Co-authored-by: Antigravity <antigravity@example.com>`. The co-author email differs from the sample address in the assignment instructions because that sample address links to an unrelated GitHub account.

### Reflection
Antigravity was my main tool for development, testing, debugging and code review. Alongside it, I manually checked the APIs, the UI and the working of the project, inspected the features, and fixed the errors I found with help from Claude and Antigravity.

Claude helped me get started: understanding the requirements, planning the development flow and steps, writing the prompts, and drafting the main rules that went into `AGENTS.md`. Antigravity wrote the code and tests, debugged errors, made changes, and often completed a specific task from a single prompt, which saved me a lot of time.

AI tools helped accelerate development, explore implementation approaches, identify edge cases, and reduce repetitive work. They were especially useful when working through TDD cycles and debugging complex functionality.

However, AI-generated code was treated as a suggestion rather than automatically accepted. I reviewed the implementation, ran tests, checked the business logic, and made sure I could understand and explain the final code.

This assessment helped me understand how to use AI productively while maintaining ownership of code quality, testing, and engineering decisions.

### AI Conversation History
The complete AI conversation histories used during this assessment are included in the `prompts/` directory in their original exported or saved formats.
- `prompts/antigravity-session.jsonl`: raw Antigravity session history.
- `prompts/antigravity_prompts.txt`: reference list of the main development prompts.
- `prompts/claude_prompts.md`: share link to the complete Claude conversation.
