# AI Agent Guidelines (AGENTS.md)

## UI & Frontend Standards

### 1. No Technical or Developer Details in the User Interface
- Never expose internal developer, architectural, or technical jargon in user-facing text, page headings, subheadings, labels, or error messages. This includes:
  - API endpoint paths or HTTP methods (e.g., `GET /api/games`, `POST /api/...`).
  - Names of backend tools, databases, or frameworks (e.g., `Prisma`, `Express`, `PostgreSQL`, `REST API`, `Docker`, `Seed`).
  - Terminal or shell commands (e.g., `npm run db:seed:...`, `npm run dev`).
- All text in the UI must remain natural, clean, friendly, and intended strictly for the end user (board game players and club/venue operators).

### 2. Standard User-Facing Copy Conventions
- **Sections in development:** Use standard, friendly phrases such as *"This section is coming soon"* or *"Under preparation"*.
- **Network / API errors:** Display generic, polite notices such as *"Failed to load data. Please check your network connection and try again."*.
- **Empty lists:** Display contextual, natural messages such as *"No games found."* or *"No open gaming sessions available at this time."*.

### 3. Architecture & Code Quality
- Keep frontend logic cleanly separated: API requests live in `src/lib/api.ts`, authentication state lives in `src/context/AuthContext.tsx`, and types in `src/types/`.
- Ensure all TanStack Router routes compile cleanly (`npm run generate-routes` and `npm run build`).
