# Test Report

Generated from real test runs executed on **2026-12-11** against a dedicated MongoDB Atlas test database (`MONGODB_TEST_URI`) for the backend and Vitest (`jsdom`) for the frontend.

---

## Summary

| Suite | Runner | Test Files | Tests | Status |
|---|---|---:|---:|---|
| Backend API & Services | Jest + Supertest (`npm run test:coverage`) | 8 | 68 | Passed (68/68) |
| Frontend SPA | Vitest + React Testing Library (`npm test`) | 4 | 15 | Passed (15/15) |
| **Total** | | **12** | **83** | **Passed (83/83)** |

---

## 1. Backend Test Suite (`cd backend; npm run test:coverage`)

- **Database**: Separate real MongoDB Atlas test database (`MONGODB_TEST_URI`, verified distinct from `MONGODB_URI`).
- **Duration**: `36.41 s`
- **Result**: **8 test suites passed, 68 passed, 0 failed**

### Test Suites Executed
- `tests/auth.test.js` (12 tests): registration, bcrypt hashing, JWT claims, `role` rejection/forcing to `'user'`, case-insensitive email normalization, duplicate email rejection (`409`), login validation, and admin login.
- `tests/seedAdmin.test.js` (3 tests): idempotent admin creation, hashed password login verification, and missing credential validation.
- `tests/seedDemo.test.js` (3 tests): 36 Indian-venue demo events across 7 categories (28 upcoming, 8 past, 2 sold-out, low-seat events), 4 users, 4–6 valid bookings per user (`totalPrice` consistency, `bookedAt < event.dateTime`, seat consistency), idempotency, non-destructive preservation of existing data, and verification that `seedDemo.js` targets only `MONGODB_URI`.
- `tests/events.test.js` (16 tests): JWT enforcement (`401`), admin role enforcement (`403`), event creation with uppercase `eventCode`, case-insensitive duplicate `eventCode` rejection on create & update (`409`), upcoming-only list, invalid/missing ID handling (`400`/`404`), and `add-seats` validation.
- `tests/eventSearch.test.js` (8 tests): `/search` matched before `/:id`, past events excluded, case-insensitive partial `name` & `venue`, safe regex escaping, `category` filtering, date range with inclusive date-only `endDate`, price range, and invalid query rejection (`400`).
- `tests/bookings.test.js` (17 tests): booking creation & seat decrement, `totalPrice` locked at booking time, invalid ticket counts (`0`, `-1`, `1.5`, `"2"`, `null`, missing), insufficient seats, past event rejection, `GET /api/bookings/me` scoping & ordering, cancellation rules (owner check `403`, started event `400`, double cancel `409`), parallel concurrency tests preventing overselling and double-refunds via MongoDB transactions, and blocking `DELETE /api/events/:id` when confirmed upcoming bookings exist.
- `tests/edgeCases.test.js` (7 tests): `404` unknown routes, empty/malformed JWT payloads, sold-out & free events, decimal price precision, `GET /api/bookings/me` after deleted past event, single-bound search filters, non-admin promotion in `seedAdmin`, and `errorHandler` mappings.
- `tests/cors.test.js` (2 tests): `CORS_ORIGIN` allowlist and rejection of unlisted origins.

### Backend Coverage

```text
-----------------------|---------|----------|---------|---------|-------------------
File                   | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-----------------------|---------|----------|---------|---------|-------------------
All files              |   96.83 |       88 |   94.56 |   96.74 |                   
 src                   |     100 |      100 |     100 |     100 |                   
  app.js               |     100 |      100 |     100 |     100 |                   
 src/config            |   66.66 |       50 |      50 |   66.66 |                   
  env.js               |   66.66 |       50 |      50 |   66.66 | 9,15-17,20-25     
 src/controllers       |   96.55 |       50 |     100 |   96.55 |                   
  authController.js    |     100 |       50 |     100 |     100 | 6-16              
  bookingController.js |   93.33 |       50 |     100 |   93.33 | 22                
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
 src/services          |   98.02 |    90.85 |     100 |   97.93 |                   
  authService.js       |     100 |      100 |     100 |     100 |                   
  bookingService.js    |   95.91 |    92.59 |     100 |   95.83 | 15,119            
  eventService.js      |   97.36 |    88.75 |     100 |   97.32 | 46-49             
  seedDemoService.js   |   98.85 |    85.18 |     100 |   98.68 | 562               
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
- **Duration**: `4.48 s`
- **Result**: **4 test files passed, 15 passed, 0 failed**

### Test Files Executed
- `src/__tests__/auth.test.jsx` (2 tests): registration submits without a `role` field and redirects to `/`; failed login surfaces `role="alert"` error.
- `src/__tests__/booking.test.jsx` (7 tests): loading state, featured banner, category poster rows with original SVG artwork, `"Sold out"` and `"Few seats left"` labels, top-bar search & city selector, category chips & 7-category filter form, `/events/:id` detail view with sticky booking panel, live INR total, disabled state when sold out or started, and quantity validation.
- `src/__tests__/bookings.test.jsx` (2 tests): `My Bookings` split into Upcoming, Past, and Cancelled sections, cancelling moves booking from Upcoming to Cancelled, and empty state.
- `src/__tests__/adminAccess.test.jsx` (4 tests): hiding Admin nav and blocking `/admin` for standard users, searchable admin table, and admin create, edit, add-seats, delete, delete-error alert, and missing date validation.
