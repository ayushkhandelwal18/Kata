# Agent Guidelines (AGENTS.md)

These rules govern all work in this repository and must be followed in every task.

## 1. Source of Truth & Tech Stack
- **Requirements**: `assignment.pdf` is the source of truth on functional and business requirements.
- **Tech Stack (JavaScript only, no TypeScript)**:
  - **Backend** (`backend/`): Node.js, Express, MongoDB Atlas, Mongoose, JWT (`jsonwebtoken`), `bcrypt`, Jest + Supertest.
  - **Frontend** (`frontend/`): React (Vite), Tailwind CSS, HTML5, CSS3, Vitest + React Testing Library.
  - **Folders**: `backend/`, `frontend/`, `prompts/`.
- **Design Decisions**:
  - All event and booking endpoints require a valid JWT.
  - Registration (`POST /api/auth/register`) must never accept a `role` from the request body; new registrations always receive the standard user role.
  - Event codes are stored uppercase so uniqueness ignores case.
  - Search (`GET /api/events/search`) never returns past events; a date-only end date includes that entire day.
  - An event with confirmed upcoming bookings cannot be deleted.

## 2. Strict Test-Driven Development (TDD)
- Follow a strict **Red -> Green -> Refactor** workflow for every feature and bug fix:
  1. **Red**: Write tests first, run them, and show they FAIL. Commit with `"test: ..."`.
  2. **Green**: Implement the minimum clean code to make the tests pass, run tests, and confirm they PASS. Commit with `"feat: ..."` (or `"fix: ..."`).
  3. **Refactor**: When there is a real improvement (readability, duplication removal, structure), refactor while keeping tests green, then commit with `"refactor: ..."`.
- Never fake, skip, squash, amend, or backdate commit history.
- **Real Database for Tests**: Backend tests MUST connect to a separate real MongoDB test database (`MONGODB_TEST_URI`), never an in-memory database (no `mongodb-memory-server`).

## 3. Architecture & Code Quality
- **Layered Backend Architecture**: `routes` -> `controllers` -> `services` -> `models`.
  - Routes define endpoints, middleware, and delegate to controllers.
  - Controllers handle HTTP request/response mapping and status codes, delegating business logic to services.
  - Services contain business logic and orchestrate models.
  - Models define Mongoose schemas, indexes, and persistence constraints.
- Follow **SOLID** principles, clear descriptive naming, and write useful comments only (explain *why*, not *what*).

## 4. Git & Commit Rules
- Every commit message must end with **two empty lines** followed by the co-author trailer:

  ```
  Co-authored-by: Antigravity <antigravity@example.com>
  ```

- Always pass `--cleanup=verbatim` to `git commit` (e.g. `git commit --cleanup=verbatim -F <msgfile>` or `-m ...`) so git does not strip trailing/multiple blank lines before the trailer.
- Push to `origin` after each completed task and show `git log --oneline`.

## 5. Security & Hygiene
- **Never commit** `.env` (including `backend/.env`), `assignment.pdf` (`Assignment.pdf`), or `ASSIGNMENT.md`.
- **Never print secrets**, tokens, passwords, or connection strings containing credentials in logs, code, tests, or responses.
