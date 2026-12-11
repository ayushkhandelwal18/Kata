# Test Report

Generated from real test runs executed on **2026-12-11** against a dedicated MongoDB Atlas test database (`MONGODB_TEST_URI`) for the backend and Vitest (`jsdom`) for the frontend.

---

## Summary

| Suite | Runner | Test Files | Tests | Status |
|---|---|---:|---:|---|
| Backend API & Services | Jest + Supertest (`npm run test:coverage`) | 9 | 72 | Passed (72/72) |
| Frontend SPA | Vitest + React Testing Library (`npm test`) | 4 | 18 | Passed (18/18) |
| **Total** | | **13** | **90** | **Passed (90/90)** |

---

## 1. Backend Test Suite (`cd backend; npm run test:coverage`)

- **Database**: Separate real MongoDB Atlas test database (`MONGODB_TEST_URI`, verified distinct from `MONGODB_URI`).
- **Duration**: `64.60 s`
- **Result**: **9 test suites passed, 72 passed, 0 failed**

### Test Suites Executed
- `tests/auth.test.js` (12 tests): registration, bcrypt hashing, JWT claims, `role` rejection/forcing to `'user'`, case-insensitive email normalization, duplicate email rejection (`409`), login validation, and admin login.
- `tests/seedAdmin.test.js` (3 tests): idempotent admin creation, hashed password login verification, and missing credential validation.
- `tests/seedDemo.test.js` (4 tests): 36 Indian-venue demo events across 7 categories scheduled at realistic IST hours (10 AM–10 PM IST), 28 upcoming / 8 past, 2 sold-out, low-seat events, 4 users, 4–6 valid bookings per user (`totalPrice` consistency, `bookedAt < event.dateTime`, seat consistency), idempotency, IST refresh on rerun without touching seats or non-demo data, and verification that `seedDemo.js` targets only `MONGODB_URI`.
- `tests/events.test.js` (16 tests): JWT enforcement (`401`), admin role enforcement (`403`), event creation with uppercase `eventCode`, case-insensitive duplicate `eventCode` rejection on create & update (`409`), upcoming-only list, invalid/missing ID handling (`400`/`404`), and `add-seats` validation.
- `tests/eventSearch.test.js` (8 tests): `/search` matched before `/:id`, past events excluded, case-insensitive partial `name` & `venue`, safe regex escaping, `category` filtering, date range with inclusive date-only `endDate`, price range, and invalid query rejection (`400`).
- `tests/bookings.test.js` (17 tests): booking creation & seat decrement, `totalPrice` locked at booking time, invalid ticket counts (`0`, `-1`, `1.5`, `"2"`, `null`, missing), insufficient seats, past event rejection, `GET /api/bookings/me` scoping & ordering, cancellation rules (owner check `403`, started event `400`, double cancel `409`), parallel concurrency tests preventing overselling and double-refunds via MongoDB transactions, and blocking `DELETE /api/events/:id` when confirmed upcoming bookings exist.
- `tests/eventBookingsAdmin.test.js` (3 tests): admin-only `GET /api/events/:id/bookings` (`401`, `403`, `400`, `404`), patron name/email without password fields, confirmed ticket & revenue totals excluding cancelled bookings, `ticketsSold` on `GET /api/events`, and admin users booking/cancelling as patrons.
- `tests/edgeCases.test.js` (7 tests): `404` unknown routes, empty/malformed JWT payloads, sold-out & free events, decimal price precision, `GET /api/bookings/me` after deleted past event, single-bound search filters, non-admin promotion in `seedAdmin`, and `errorHandler` mappings.
- `tests/cors.test.js` (2 tests): `CORS_ORIGIN` allowlist and rejection of unlisted origins.

### Backend Coverage

```text
-----------------------|---------|----------|---------|---------|-------------------
File                   | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-----------------------|---------|----------|---------|---------|-------------------
All files              |   96.75 |    87.81 |   94.84 |   96.66 |                   
 src                   |     100 |      100 |     100 |     100 |                   
  app.js               |     100 |      100 |     100 |     100 |                   
 src/config            |   66.66 |       50 |      50 |   66.66 |                   
  env.js               |   66.66 |       50 |      50 |   66.66 | 9,15-17,20-25     
 src/controllers       |   96.77 |       50 |     100 |   96.77 |                   
  authController.js    |     100 |       50 |     100 |     100 | 6-16              
  bookingController.js |   94.73 |       50 |     100 |   94.73 | 22                
  eventController.js   |   96.77 |       50 |     100 |   96.77 | 17                
 src/middleware        |   96.66 |    96.15 |     100 |   96.66 |                   
  authMiddleware.js    |   95.23 |    93.75 |     100 |   95.23 | 15                
  errorHandler.js      |     100 |      100 |     100 |     100 |                   
 src/models            |     100 |      100 |     100 |     100 |                   
  Booking.js           |     100 |      100 |     100 |     100 |                   
  Event.js             |     100 |      100 |     100 |     100 |                   
  User.js              |     100 |      100 |     100 |     100 |                   
 src/routes            |     100 |      100 |     100 |     100 |                   
  authRoutes.js        |     100 |      100 |     100 |     100 |                   
  bookingRoutes.js     |     100 |      100 |     100 |     100 |                   
  eventRoutes.js       |     100 |      100 |     100 |     100 |                   
 src/services          |    97.7 |    90.19 |     100 |   97.59 |                   
  authService.js       |     100 |      100 |     100 |     100 |                   
  bookingService.js    |   96.82 |     90.9 |     100 |   96.77 | 15,119            
  eventService.js      |   97.63 |    89.53 |     100 |   97.54 | 63-66             
  seedDemoService.js   |   97.14 |    84.09 |     100 |   96.84 | 609,636,652       
  seedService.js       |     100 |    94.11 |     100 |     100 | 37                
 src/utils             |   97.05 |       88 |     100 |   97.05 |                   
  AppError.js          |     100 |        0 |     100 |     100 | 2                 
  transaction.js       |     100 |      100 |     100 |     100 |                   
  validators.js        |   95.23 |    91.66 |     100 |   95.23 | 19                
-----------------------|---------|----------|---------|---------|-------------------
```

---

## 2. Frontend Test Suite (`cd frontend; npm test`)

- **Runner**: Vitest `v3.2.7` (`jsdom`) + React Testing Library
- **Duration**: `4.76 s`
- **Result**: **4 test files passed, 18 passed, 0 failed**

### Test Files Executed
- `src/__tests__/auth.test.jsx` (3 tests): registration submits without a `role` field and redirects to `/`; failed login surfaces `role="alert"` error; header and auth pages render `Kata` branding, `K` logo, and `Event Ticket Booking System` subtitle.
- `src/__tests__/booking.test.jsx` (8 tests): loading state, featured banner, category poster rows with original SVG artwork, `"Sold out"` and `"Few seats left"` labels, top-bar search & city selector, category chips & 7-category filter form, `/events/:id` detail view with sticky booking panel, live INR total, disabled state when sold out or started, quantity validation, and admin users booking as patrons.
- `src/__tests__/bookings.test.jsx` (2 tests): `My Bookings` split into Upcoming, Past, and Cancelled sections, cancelling moves booking from Upcoming to Cancelled, and empty state.
- `src/__tests__/adminAccess.test.jsx` (5 tests): hiding Admin nav and blocking `/admin` for standard users, searchable admin table with `Tickets Sold`, `"View Bookings"` panel (loading, summary totals, empty state), and admin create, edit, add-seats, delete, delete-error alert, and missing date validation.
