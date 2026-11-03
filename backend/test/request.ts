import supertest from 'supertest';
import { server } from '../src/index.js';

/**
 * Shared HTTP Integration Request Wrapper (Supertest).
 *
 * How it works:
 * - Imports the underlying Node.js `http.Server` (wrapping the Express `app` and Socket.IO
 *   instance) from `src/index.ts`.
 * - Because `NODE_ENV === 'test'`, `src/index.ts` skips calling `server.listen(PORT)`
 *   on a fixed port. Instead, Supertest binds the server to an ephemeral port on demand
 *   for each HTTP request (`.get()`, `.post()`, `.patch()`, `.delete()`), avoiding
 *   `EADDRINUSE` port conflicts while still executing the complete Express pipeline:
 *   CORS -> JSON body parser -> Authentication/RBAC middleware -> Zod validation ->
 *   Controller -> Prisma ORM -> Global Error Handler.
 */
const request = supertest(server);

export default request;
