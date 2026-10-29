import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import 'dotenv/config';
import { setupSwagger } from './swagger.js';
import apiRouter from './routes/index.js';
import { errorHandler } from './middlewares/errorHandler.js';

const app = express();
const PORT = process.env.PORT || 4000;

// Global middleware
app.use(
  cors({
    origin: ['http://localhost:3000', 'http://localhost:5173'],
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// Swagger documentation endpoint at /api-docs and raw JSON spec at /api-docs.json
setupSwagger(app);

// Main API router (/api/health, /api/auth, /api/games, /api/users...)
app.use('/api', apiRouter);

// Central error handling middleware (must be registered after all routes)
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server listening on: http://localhost:${PORT}`);
  console.log(`Swagger documentation available at: http://localhost:${PORT}/api-docs`);
});
