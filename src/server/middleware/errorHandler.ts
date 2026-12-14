import { Request, Response, NextFunction } from 'express';

const SAFE_4XX_ERROR_NAMES = new Set([
  'BadRequest',
  'Unauthorized',
  'Forbidden',
  'NotFound',
  'Conflict',
  'ValidationError',
  'PayloadTooLarge',
  'TooManyRequests',
]);

const BEARER_SECRET_RE = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const JWT_SECRET_RE = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;

export function sanitizeLogString(raw: unknown): string {
  return String(raw ?? 'Unknown error')
    .replace(BEARER_SECRET_RE, 'Bearer [REDACTED]')
    .replace(JWT_SECRET_RE, '[REDACTED_JWT]')
    // eslint-disable-next-line no-control-regex
    .replace(/[\r\n\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]+/g, ' ')
    .trim()
    .slice(0, 300);
}

export function errorHandler(
  err: any,
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  if (res.headersSent) {
    next(err);
    return;
  }
  const rawStatus = Number(err?.status ?? err?.statusCode ?? 500);
  const status = Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus <= 599 ? rawStatus : 500;
  const isProd = process.env.NODE_ENV === 'production';
  const isBodyParseError = err?.type === 'entity.parse.failed';
  const isBodyTooLarge = err?.type === 'entity.too.large';
  const rawName = typeof err?.name === 'string' ? err.name : '';
  const safeErrorName = isBodyParseError
    ? 'BadRequest'
    : isBodyTooLarge
      ? 'PayloadTooLarge'
      : status >= 500 && isProd
        ? 'InternalServerError'
        : isProd && !SAFE_4XX_ERROR_NAMES.has(rawName)
          ? 'BadRequest'
          : rawName || 'InternalServerError';

  const message = isBodyParseError
    ? 'Invalid JSON payload'
    : isBodyTooLarge
      ? 'Request payload too large'
      : isProd && (status >= 500 || !SAFE_4XX_ERROR_NAMES.has(rawName))
        ? (status >= 500 ? 'Internal Server Error' : 'Invalid request')
        : sanitizeLogString(err?.message || 'Internal Server Error');

  if (process.env.NODE_ENV !== 'test') {
    console.error(`[ServerError] status=${status} name=${sanitizeLogString(rawName)} msg=${sanitizeLogString(err?.message)}`);
  }

  res.setHeader?.('Cache-Control', 'no-store');
  res.status(status).json({
    error: safeErrorName,
    message
  });
}
