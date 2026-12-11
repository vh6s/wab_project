import { createServer } from 'http';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import 'dotenv/config';
import { setupSwagger } from './swagger.js';
import apiRouter from './routes/index.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { setupSocketIO } from './realtime/socket.js';

const app = express();
const PORT = process.env.PORT || 4000;

// Global middleware
app.use(
  cors({
    origin: ['http://localhost:3000', 'http://localhost:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Handle Chrome DevTools workspace and browser favicon probes quietly
app.get('/.well-known/appspecific/com.chrome.devtools.json', (_req, res) => {
  res.status(204).end();
});
app.get('/favicon.ico', (_req, res) => {
  res.status(204).end();
});

// Swagger documentation endpoint at /api-docs and raw JSON spec at /api-docs.json
setupSwagger(app);

// Main API router (/api/health, /api/auth, /api/games, /api/users, /api/sessions, /api/plugins, /api/admin, /api/venues)
app.use('/api', apiRouter);

// Central error handling middleware (must be registered after all routes)
app.use(errorHandler);

// Create HTTP server and initialize Socket.io for real-time chat & game state
export const server = createServer(app);
export { app };
setupSocketIO(server);

if (process.env.NODE_ENV !== 'test') {
  server.listen(PORT, () => {
    console.log(`🚀 Server listening on: http://localhost:${PORT}`);
    console.log(`📖 Swagger documentation: http://localhost:${PORT}/api-docs`);
    console.log(`⚡ WebSocket (Socket.io) real-time server ready`);
  });
}
