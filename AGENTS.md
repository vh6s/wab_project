# AI Agent Guidelines & Engineering Standards (AGENTS.md)

This document defines the strict architectural, coding, and operational standards for AI coding assistants and developers working on this repository (Board Game Club & Player Platform). Every generated line of code, refactoring step, and architectural decision must adhere to these guidelines.

---

## 1. Core Software Engineering Principles

All code must strictly follow industry-standard software engineering principles:

- **DRY (Don't Repeat Yourself):** 
  - Extract duplicated business logic, validation schemas, UI patterns, and API calls into reusable functions, custom hooks, or shared modules.
  - Never copy-paste blocks of code across components or controllers. If logic is used more than twice, abstract it.
- **KISS (Keep It Simple, Stupid):** 
  - Prefer clear, readable, and straightforward solutions over overly clever or convoluted abstractions.
  - Write code that is easy for both humans and LLMs to reason about at a glance.
- **YAGNI (You Aren't Gonna Need It):** 
  - Only implement features, parameters, and abstractions that are directly required for the current task. Do not build speculative infrastructure.
- **SOLID Principles:**
  - *Single Responsibility Principle (SRP):* Every React component, hook, Express middleware, controller, and service function must have one clear responsibility. Keep files focused and concise (aim for < 250 lines per file). For complex TanStack Router route pages (e.g., pages with large modals, multi-step wizards, or complex forms), delegate sub-forms and layout sections into dedicated domain components in `src/components/` rather than keeping everything in a monolithic route file.
  - *Open/Closed Principle:* Design UI components and backend services to be easily extensible via props or configuration without modifying core logic.
  - *Dependency Inversion:* Controllers should depend on service abstractions rather than raw database queries where applicable.
- **Separation of Concerns (SoC):**
  - Strictly decouple UI rendering, client-side state management, network communication, business logic, and database persistence.
- **Fail Fast & Defensive Programming:**
  - Validate inputs immediately at system boundaries (API endpoints, form submissions, environment variables on startup). Use early returns (`guard clauses`) to avoid deeply nested `if/else` statements.

---

## 2. UI, UX & Frontend Copy Standards

### 2.1 No Technical or Developer Details in the User Interface
- **NEVER** expose internal developer, architectural, or technical jargon in user-facing text, page headings, subheadings, labels, tooltips, or error messages. This strictly prohibits:
  - API endpoint paths or HTTP methods (e.g., `GET /api/games`, `POST /api/...`, `404`, `500 Internal Server Error`).
  - Names of backend tools, databases, ORMs, auth providers, or frameworks (e.g., `Prisma`, `Express`, `PostgreSQL`, `REST API`, `Docker`, `Seed`, `JWT`, `Keycloak`, `OIDC`, `OAuth`, `SSO`, `JWKS`, `TanStack`).
  - Terminal or shell commands (e.g., `npm run db:seed:...`, `npm run dev`).
  - Raw stack traces, database constraint error codes (e.g., `P2002`), or raw JSON dumps.
- All text in the UI must remain natural, clean, friendly, and intended strictly for the end user (board game players and club/venue operators).

### 2.2 Standard User-Facing Copy Conventions
- **Sections in development:** Use standard, friendly phrases such as *"This section is coming soon"* or *"Under preparation"*.
- **Network / API errors:** Display generic, polite notices such as *"Failed to load data. Please check your network connection and try again."* or *"Something went wrong while saving your changes. Please try again."*
- **Empty lists / Zero states:** Display contextual, natural messages with helpful calls to action where appropriate, such as *"No games found."* or *"No open gaming sessions available at this time."*
- **Loading states:** Always provide smooth visual feedback (skeletons, spinners, or disabled button states with *"Saving..."* / *"Loading..."* labels) to prevent double-submissions and layout shifts.

### 2.3 Accessibility (a11y) & Responsiveness
- Use semantic HTML5 elements (`<main>`, `<nav>`, `<section>`, `<article>`, `<button>`, `<header>`) instead of generic `<div>` tags with click handlers.
- Every interactive element must be keyboard-accessible (`Tab`, `Enter`, `Escape`) and include appropriate `aria-*` attributes when text labels are not visible.
- All views must follow a **Mobile-First** responsive design approach, ensuring seamless usability on mobile phones (at the gaming table) as well as desktop screens.

---

## 3. Frontend Architecture (React + TypeScript + TanStack)

### 3.1 Directory & Module Boundaries
Keep frontend logic cleanly separated into strict domain responsibilities:
- `src/lib/api.ts`: All HTTP/API requests, Fetch wrapper, automatic pre-request Keycloak token refresh (`setTokenRefresher`), and error handling. **Never call `fetch()` or `axios` directly inside a React component.**
- `src/lib/keycloak.ts`: Singleton `keycloak-js` OIDC client configuration (`boardgames` realm, `deskoverz-frontend` public client, PKCE `S256`).
- `src/context/AuthContext.tsx`: Keycloak SSO session lifecycle (`check-sso`), automatic token refresh, `GET /api/auth/me` profile sync, and `login()` / `register()` / `logout()` helpers.
- `src/types/`: Shared TypeScript interfaces, types, and DTO definitions.
- `src/components/ui/`: Reusable, stateless, generic UI primitives (Buttons, Inputs, Modals, Cards, Badges).
- `src/components/`: Domain-specific feature components (e.g., game cards, session booking forms).
- `src/hooks/`: Custom React hooks encapsulating complex state, side effects, or data-fetching logic.
- `src/routes/`: TanStack Router route definitions and page-level layout containers.

### 3.2 React & TanStack Best Practices
- **Routing:** Ensure all TanStack Router routes are properly typed and compile cleanly (`npm run generate-routes` and `npm run build`).
- **Component Purity & Size:** Keep page/route components lean (< 250 lines). They should orchestrate layout, routing, and high-level data passing, delegating multi-step wizard screens, complex modals, and stateful form segments to dedicated domain components in `src/components/` and custom hooks in `src/hooks/`.
- **State Placement:** 
  - Keep state as local as possible.
  - Derive values during render instead of syncing state with `useEffect` (e.g., calculate `filteredGames` directly or via `useMemo` rather than storing a separate `useState` synchronized by `useEffect`).
  - Avoid `useEffect` for handling user events; handle actions directly inside event handlers.
- **Lists & Keys:** Never use array indices as `key` props in dynamic lists. Always use stable, unique entity IDs (e.g., `game.id`, `session.id`).

### 3.3 Community Extensions & Mini Apps Architecture
- Community extensions (plugins) are implemented strictly as standalone, sandboxed **HTML/JS Mini Apps** (no legacy widget JSONs).
- **Strict Sandbox Isolation:** All Mini Apps must run inside an isolated `iframe` configured with:
  - `sandbox="allow-scripts allow-forms"` (strictly omitting `allow-same-origin` to ensure a `null` origin, isolating local storage, session storage, and cookies from the main Deskoverz application).
  - Strict Content Security Policy (CSP) injected via `srcDoc`: `connect-src 'none'; default-src 'self' data: https: 'unsafe-inline' 'unsafe-eval';`. Outbound networking is strictly prohibited.
  - Disabled top-level redirection (`allow-top-navigation` and `allow-popups` are omitted).
- **SDK Bridge (`window.Deskoverz`):** Mini Apps communicate with the parent table exclusively through a secure, postMessage-based bridge exposing state synchronization (`setState`, `onStateChange`), turn management (`nextTurn`, `onTurnChange`), and scoring (`saveScore`).
- **Never re-introduce old widget JSON architectures:** Always preserve pure HTML Mini Apps compatibility across catalog, gaming sessions, and admin approvals.

---

## 4. Backend Architecture (Express + Prisma/PostgreSQL)

### 4.1 Layered Architecture (Controller -> Service -> Data Access)
Never mix HTTP handling, business logic, and database queries in a single function:
1. **Routes (`src/routes/`):** Define endpoint paths, attach authentication/authorization middlewares, and bind request validation schemas.
2. **Controllers (`src/controllers/`):** Parse HTTP requests (`req.params`, `req.query`, `req.body`), invoke the appropriate Service method, and format standard HTTP responses (`res.status(...).json(...)`).
3. **Services (`src/services/`):** Contain pure business logic, domain rules (e.g., checking if a gaming table has free seats before joining), and transactions. Services must be agnostic of Express `req`/`res` objects.
4. **Data Access / ORM (`Prisma`):** Executed within Services or dedicated Repositories.

### 4.2 Database & Prisma Guidelines
- **Prevent N+1 Queries:** Use Prisma's `include` or `select` strategically to fetch related records in a single query.
- **Over-fetching Prevention:** Never return sensitive fields (such as `passwordHash`, internal tokens, or private admin notes) from queries. Explicitly use `select` or DTO mapping functions before sending data to the client.
- **Transactions:** Wrap multi-step database mutations (e.g., creating a gaming session + adding the host as the first participant + updating table availability) inside `prisma.$transaction()`.
- **Pagination:** Any endpoint returning a potentially large list (games catalog, session history, club members) must support pagination (`limit`/`offset` or cursor-based).

### 4.3 API Design & Error Handling
- **RESTful Conventions:** Use logical resource naming (plural nouns like `/api/games`, `/api/sessions`, `/api/clubs`) and proper HTTP status codes (`200 OK`, `201 Created`, `204 No Content`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`, `500 Internal Server Error`).
- **Centralized Error Handling:** All async route handlers must forward errors to a global Express error-handling middleware.
- **Sanitized Error Responses:** The backend must log detailed errors internally for debugging, but return safe, structured error codes/messages to the client without leaking stack traces or SQL/Prisma details.

---

## 5. TypeScript & Code Quality Standards

- **Strict Type Safety:** 
  - **NEVER** use `any`. If a type is truly dynamic, use `unknown` and narrow it using type guards or validation libraries (e.g., `Zod`).
  - Avoid non-null assertions (`!`) and unsafe type casting (`as SomeType`) unless strictly unavoidable and proven safe.
- **Naming Conventions:**
  - `PascalCase`: React components, TypeScript interfaces, types, enums, and classes.
  - `camelCase`: Variables, functions, methods, properties, and instances.
  - `useCamelCase`: Custom React hooks.
  - `UPPER_SNAKE_CASE`: Global constants and environment variables.
  - *Booleans:* Prefix boolean variables and props with auxiliary verbs (`isLoading`, `hasJoined`, `canEdit`, `shouldRefetch`).
- **Immutability:** Prefer `const` over `let`. Never use `var`. Treat arrays and objects in React state as strictly immutable.
- **No Dead Code:** Remove unused imports, commented-out code blocks, and debugging `console.log` statements before completing any task.

---

## 6. Security Standards

- **Input Validation & Sanitization:** Trust nothing from the client. Validate all incoming `req.body`, `req.query`, and `req.params` on the backend using schema validation (e.g., `Zod`) before executing logic.
- **Keycloak OIDC Authentication & Authorization (RBAC):**
  - **Exclusively Keycloak Auth (No Local Passwords):** Never re-introduce local email/password login or registration forms on the frontend or password-based `/api/auth/login` and `/api/auth/register` endpoints on the backend. All sign-in, sign-up, and sign-out flows must delegate to Keycloak via `useAuth()` (`login()`, `register()`, `logout()`).
  - **Unified Backend Verification & JIT Sync:** Protect all private REST endpoints using `authenticate`, `optionalAuthenticate`, and `requireRole(...)` from `backend/src/middlewares/auth.ts`, and authenticate WebSocket connections via `authenticateAndSyncUser()` from `backend/src/services/keycloak-auth.service.ts`. Never write custom `jwt.verify()` logic in controllers or routes.
  - **JWKS & Client Validation:** Production/development tokens are verified against Keycloak's remote JWKS endpoint (`jose`) with strict `issuer` and `azp` (`KEYCLOAK_CLIENT_ID`) validation. In Vitest (`NODE_ENV="test"`), `verifyAccessToken()` deterministically validates test tokens so integration tests stay fast and isolated without needing a live Keycloak server.
  - **Nullable `passwordHash` & `keycloakId` Compatibility:** Users provisioned Just-In-Time (JIT) from Keycloak have `keycloakId = sub` and `passwordHash = null`. Never assume `user.passwordHash` is non-null or require local password verification for user actions (such as account deletion or profile changes).
  - **Roles, Realm Sync & Bans:** Roles (`USER`, `BUSINESS_OWNER`, `BUSINESS_EMPLOYEE`, `ADMIN`) are mapped from Keycloak `realm_access.roles` into PostgreSQL. When introducing new roles or development demo accounts, keep `keycloak/realm-export.json` and `backend/prisma/seeds/` in sync. Always enforce ownership, role checks (`requireRole`), and local ban status (`isBanned`) on the backend. **Hiding a button in the React UI is not security.**
  - **Token Freshness Across REST & Socket.IO:** Frontend HTTP calls must go through `src/lib/api.ts` (which refreshes expiring Keycloak tokens via `setTokenRefresher`), and any new Socket.IO client must pass a dynamic auth callback `auth: (cb) => cb({ token: api.getToken() })` so reconnects always send the latest refreshed access token.
- **Environment Variables:** Never hardcode secrets, API keys, JWT secrets, Keycloak URLs/realms, or database URLs in source files. Access them exclusively via validated environment configurations.
- **Sandboxed Mini Apps Isolation:** Untrusted community Mini Apps run in a strictly isolated `iframe` (`sandbox="allow-scripts allow-forms"`, strictly no `allow-same-origin`, CSP `connect-src 'none'`) communicating only via the sanitized `window.Deskoverz` postMessage bridge. Never bypass or loosen these sandbox boundaries.

---

## 7. Testing & TDD Standards (Vitest + Integration Testing)

All new backend features, endpoints, and business rules must be developed using **Test-Driven Development (TDD)** following the **Red – Green – Refactor** cycle.

### 7.1 Testing Stack & Structure
- **Test Runner:** **Vitest** (`vitest.config.ts`) using standard `describe`, `it`, and `expect` syntax.
- **Directory Structure:**
  - `test/integration/*.test.ts`: End-to-end HTTP integration tests covering complete domain scenarios (Controller -> Service -> Database).
  - `test/bootstrap.ts`: Global test lifecycle hooks (`beforeAll`, `beforeEach`, `afterAll`) handling database connection, test data seeding/cleanup, and teardown.
  - `test/request.ts`: Shared HTTP request wrapper (e.g., `supertest` bound to the Express `app` instance) for executing requests without manually binding a network port.
- **Isolated Test Database:**
  - Tests must **NEVER** run against the development or production database.
  - Always load `.env.test` pointing to a dedicated, isolated test database instance (e.g., separate PostgreSQL database or test container port).
  - Reset or re-seed database state deterministically before test suites (`beforeEach` / `beforeAll`) so tests remain completely independent and repeatable.

### 7.2 TDD Workflow (Red – Green – Refactor)
1. **RED (Write a Failing Test First):**
   - Before writing any new route, controller, or service method, create or update an integration test in `test/integration/`.
   - Define the expected HTTP request, status code (`200`, `201`, `400`, `403`, `404`, etc.), and response payload shape, including edge cases and validation failures.
   - Run `npm test` (`npx vitest run`) to verify the test fails as expected.
2. **GREEN (Write Minimal Passing Code):**
   - Implement the DTO/validation schema, route, controller handler, and service business logic required to satisfy the test.
   - Run the test suite until all tests pass.
3. **REFACTOR (Clean Up & Optimize):**
   - Refactor duplicated code, optimize Prisma queries, and ensure strict adherence to SOLID and TypeScript rules while keeping all tests green.

### 7.3 What Every Integration Test Suite Must Cover
- **Happy Path:** Valid payload/request returns expected status code (`200`/`201`) and persists accurate changes in the database.
- **Validation & Bad Input:** Missing or malformed fields trigger validation middleware and return `400 Bad Request`.
- **Domain & Business Rules:** Invalid state transitions (e.g., joining a full gaming session, cancelling an already finished session) return appropriate error codes (`400`/`409`).
- **Authorization & Ownership:** Unauthenticated requests return `401` and unauthorized role/ownership attempts return `403`.
- **Not Found Cases:** Requests targeting non-existent entity IDs return `404`.

---

## 8. AI Agent Operational Workflow (Step-by-Step Rules)

When executing any user prompt, the AI Agent must follow this exact workflow:

1. **Understand Context First:** Before generating or modifying files, inspect existing types in `src/types/`, API helpers in `src/lib/api.ts`, test helpers in `test/`, and neighbouring components to match established patterns.
2. **Apply TDD for Backend & Logic Changes:**
   - Write or update the corresponding integration test in `test/integration/` first (**Red**).
   - Implement the feature across Route -> Controller -> Service (**Green**).
   - Refactor and clean up (**Refactor**).
3. **Preserve Existing Functionality:** Do not break or silently remove existing features, props, API contracts, or passing tests while implementing a new task.
4. **Incremental & Atomic Changes:** Modify only the files relevant to the request. Avoid unrelated formatting changes in untouched files.
5. **Verify Tests, Compilation & Routes:**
   - Run the test suite via `npm test` and ensure all integration tests pass.
   - Whenever routes are added or modified, run `npm run generate-routes`.
   - Always verify that TypeScript compiles cleanly and the production build succeeds via `npm run build`.
6. **Self-Review Checklist before Finishing:**
   - [ ] Did I write/update integration tests in `test/integration/` following the TDD cycle?
   - [ ] Do all tests pass against the isolated `.env.test` database without side effects?
   - [ ] Did I accidentally include any developer jargon, endpoint paths, or tool names in the UI text?
   - [ ] Are all API calls placed inside `src/lib/api.ts` and types inside `src/types/`?
   - [ ] Are loading, empty, and error states handled gracefully with friendly user copy?
   - [ ] Is there any duplicated code that violates DRY?
   - [ ] Are there any `any` types or unhandled Promise rejections?
   - [ ] Are all new protected endpoints, WebSocket handlers, and frontend auth actions compatible with Keycloak OIDC (using `authenticate` / `authenticateAndSyncUser`, handling nullable `passwordHash`, dynamic Socket.IO token callback, no local password forms, and no Keycloak/OIDC/JWT jargon in the UI)?
   - [ ] Are third-party Mini Apps rendered exclusively within the secure, isolated `MiniAppSandbox`?
   - [ ] Does `npm run build` pass with zero errors?