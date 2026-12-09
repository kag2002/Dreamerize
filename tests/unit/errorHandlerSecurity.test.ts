import { describe, it, expect, vi, afterEach } from 'vitest';
import { errorHandler } from '../../src/server/middleware/errorHandler';

describe('errorHandler production information-leakage protection', () => {
  const origEnv = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = origEnv;
  });

  it('masks internal library 4xx error names & messages in production', () => {
    process.env.NODE_ENV = 'production';
    const json = vi.fn();
    const status = vi.fn().mockReturnValue({ json });
    const setHeader = vi.fn();
    const res = { headersSent: false, status, setHeader } as any;

    errorHandler(
      { status: 400, name: 'SqliteError', message: 'SQLITE_CONSTRAINT at /srv/secret/db.sqlite' },
      {} as any,
      res,
      vi.fn(),
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      error: 'BadRequest',
      message: 'Invalid request',
    });
    expect(setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
  });
});
