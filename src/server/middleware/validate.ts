import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const err = result.error as ZodError;
      res.setHeader?.('Cache-Control', 'no-store');
      res.status(400).json({
        error: 'ValidationError',
        message: 'Invalid request payload',
        details: err.issues.slice(0, 12).map((issue) => ({
          path: issue.path.join('.').slice(0, 64),
          message: issue.message.slice(0, 160)
        }))
      });
      return;
    }

    req.body = result.data;
    next();
  };
}
