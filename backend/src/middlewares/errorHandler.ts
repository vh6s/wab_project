import type { Request, Response, NextFunction } from 'express';

/**
 * Global Express error handling middleware.
 * Catches unhandled errors and returns a structured 500 JSON response.
 */
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error('[Error Handler]', err);

  res.status(500).json({
    error: 'Internal server error occurred.',
    message: process.env.NODE_ENV === 'production' ? undefined : err.message,
  });
}
