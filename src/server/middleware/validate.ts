import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_PAYLOAD_SCAN_DEPTH = 12;

export function hasForbiddenObjectKey(value: unknown, depth = 0): boolean {
  if (depth > MAX_PAYLOAD_SCAN_DEPTH || value === null || typeof value !== 'object') {
    return false;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      if (hasForbiddenObjectKey(value[i], depth + 1)) return true;
    }
    return false;
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) return true;
    if (hasForbiddenObjectKey((value as Record<string, unknown>)[key], depth + 1)) return true;
  }
  return false;
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (hasForbiddenObjectKey(req.body)) {
      res.setHeader?.('Cache-Control', 'no-store');
      res.status(400).json({
        error: 'ValidationError',
        message: 'Invalid request payload'
      });
      return;
    }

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
