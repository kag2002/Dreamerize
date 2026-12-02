import { Request, Response, NextFunction } from 'express';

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
  const message =
    isProd && status >= 500 ? 'Internal Server Error' : err?.message || 'Internal Server Error';

  if (process.env.NODE_ENV !== 'test') {
    console.error('[ServerError]', err);
  }

  res.status(status).json({
    error: status >= 500 && isProd ? 'InternalServerError' : err?.name || 'InternalServerError',
    message
  });
}
