import { Request, Response, NextFunction } from 'express';

export function errorHandler(
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const status = err.status || err.statusCode || 500;
  const isProd = process.env.NODE_ENV === 'production';
  const message =
    isProd && status >= 500 ? 'Internal Server Error' : err.message || 'Internal Server Error';

  if (process.env.NODE_ENV !== 'test') {
    console.error('[ServerError]', err);
  }

  res.status(status).json({
    error: status >= 500 && isProd ? 'InternalServerError' : err.name || 'InternalServerError',
    message
  });
}
