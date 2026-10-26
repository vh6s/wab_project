import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import 'dotenv/config';
import { setupSwagger } from './swagger.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(
  cors({
    origin: ['http://localhost:3000', 'http://localhost:5173'],
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// Setup Swagger documentation
setupSwagger(app);

/**
 * @openapi
 * /api/health:
 *   get:
 *     summary: Health check endpoint
 *     description: Returns the operational status of the backend API
 *     responses:
 *       200:
 *         description: Backend is running smoothly
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 message:
 *                   type: string
 *                   example: Backend running!
 */
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Backend running!' });
});

app.listen(PORT, () => {
  console.log(`Server běží na http://localhost:${PORT}`);
  console.log(`Swagger dokumentace: http://localhost:${PORT}/api-docs`);
});