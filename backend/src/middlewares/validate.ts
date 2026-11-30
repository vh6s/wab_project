import type { Request, Response, NextFunction } from 'express';
import type { ZodSchema, ZodError } from 'zod';

interface RequestValidationSchemas {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

/**
 * Validates request body, query, and params against the provided Zod schemas.
 * Returns a 400 Bad Request with formatted validation errors if validation fails.
 */
export function validate(schemas: RequestValidationSchemas) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (schemas.body) {
        req.body = await schemas.body.parseAsync(req.body);
      }
      if (schemas.query) {
        const parsedQuery = await schemas.query.parseAsync(req.query);
        // Express 5 exposes `req.query` as a getter-only property, so a plain assignment
        // throws a TypeError (and the request ends with 500). Shadow it with an own property.
        Object.defineProperty(req, 'query', {
          value: parsedQuery,
          writable: true,
          enumerable: true,
          configurable: true,
        });
      }
      if (schemas.params) {
        const parsedParams = await schemas.params.parseAsync(req.params);
        req.params = parsedParams as typeof req.params;
      }
      next();
    } catch (err: unknown) {
      const zodError = err as ZodError;
      if (zodError.issues) {
        res.status(400).json({
          error: 'Invalid input payload.',
          details: zodError.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message,
          })),
        });
        return;
      }
      next(err);
    }
  };
}
