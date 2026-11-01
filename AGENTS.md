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
  - Names of backend tools, databases, ORMs, or frameworks (e.g., `Prisma`, `Express`, `PostgreSQL`, `REST API`, `Docker`, `Seed`, `JWT`, `TanStack`).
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
- `src/lib/api.ts`: All HTTP/API requests, Axios/Fetch instances, and request/response interceptors. **Never call `fetch()` or `axios` directly inside a React component.**
- `src/context/AuthContext.tsx`: Authentication state, user session lifecycle, and auth-related helper methods.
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
- **Authentication & Authorization (RBAC):**
  - Verify JWT / session validity on all protected endpoints.
  - Always enforce ownership and role checks on the backend (e.g., verifying that a user editing a club event is actually the owner/operator of that club or the creator of the session). **Hiding a button in the React UI is not security.**
- **Environment Variables:** Never hardcode secrets, API keys, JWT secrets, or database URLs in source files. Access them exclusively via validated environment configurations.
- **Sandboxed Mini Apps Isolation:** Untrusted community Mini Apps run in a strictly isolated `iframe` (`sandbox="allow-scripts allow-forms"`, strictly no `allow-same-origin`, CSP `connect-src 'none'`) communicating only via the sanitized `window.Deskoverz` postMessage bridge. Never bypass or loosen these sandbox boundaries.

---

## 7. AI Agent Operational Workflow (Step-by-Step Rules)

When executing any user prompt, the AI Agent must follow this exact workflow:

1. **Understand Context First:** Before generating or modifying files, inspect existing types in `src/types/`, API helpers in `src/lib/api.ts`, and neighbouring components to match established patterns and styling conventions.
2. **Preserve Existing Functionality:** Do not break or silently remove existing features, props, or API contracts while implementing a new task.
3. **Incremental & Atomic Changes:** Modify only the files relevant to the request. Avoid unrelated formatting changes in untouched files.
4. **Verify Compilation & Routes:**
   - Whenever routes are added or modified, run `npm run generate-routes`.
   - Always verify that TypeScript compiles cleanly and the production build succeeds via `npm run build`.
5. **Self-Review Checklist before Finishing:**
   - [ ] Did I accidentally include any developer jargon, endpoint paths, or tool names in the UI text?
   - [ ] Are all API calls placed inside `src/lib/api.ts` and types inside `src/types/`?
   - [ ] Are loading, empty, and error states handled gracefully with friendly user copy?
   - [ ] Is there any duplicated code that violates DRY?
   - [ ] Are there any `any` types or unhandled Promise rejections?
   - [ ] Are third-party Mini Apps rendered exclusively within the secure, isolated `MiniAppSandbox`?
   - [ ] Does `npm run build` pass with zero errors?