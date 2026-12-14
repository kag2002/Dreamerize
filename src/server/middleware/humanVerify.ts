import type { NextFunction, Request, Response } from 'express';
import { resolveHttpClientIp } from './rateLimit';

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const MIN_HUMAN_FORM_FILL_MS = 1200;

export interface HumanVerifyOptions {
  secretKey?: string;
  fetchImpl?: typeof fetch;
  minFormFillMs?: number;
}

/**
 * Anti-bot verification middleware combining:
 * 1. Zero-friction Honeypot field (`website` must stay empty; bots auto-fill it)
 * 2. Minimum form fill duration check (`formStartedAt`, optional)
 * 3. Cloudflare Turnstile server-side token verification (active when `TURNSTILE_SECRET_KEY` is set;
 *    automatically skipped in local dev/test when unconfigured)
 */
export function createHumanVerifyMiddleware(options: HumanVerifyOptions = {}) {
  const minFillMs = options.minFormFillMs ?? MIN_HUMAN_FORM_FILL_MS;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

    // 1. Honeypot trap: real humans never see or fill `website`
    if (typeof body.website === 'string' && body.website.trim().length > 0) {
      res.status(400).json({
        error: 'BotDetected',
        message: 'Verification failed. Please try again.',
      });
      return;
    }

    // 2. Suspiciously instant form submission check (when client sends `formStartedAt`)
    if (typeof body.formStartedAt === 'number' && Number.isFinite(body.formStartedAt)) {
      const elapsed = Date.now() - body.formStartedAt;
      if (elapsed >= 0 && elapsed < minFillMs) {
        res.status(400).json({
          error: 'BotDetected',
          message: 'Please take a moment before submitting.',
        });
        return;
      }
    }

    // 3. Cloudflare Turnstile verification (enabled when TURNSTILE_SECRET_KEY is configured)
    const secret = (options.secretKey ?? process.env.TURNSTILE_SECRET_KEY ?? '').trim();
    if (!secret) {
      next();
      return;
    }

    const token = typeof body.turnstileToken === 'string' ? body.turnstileToken.trim() : '';
    if (!token || token.length > 2048) {
      res.status(400).json({
        error: 'HumanVerificationRequired',
        message: 'Please complete the human verification check.',
      });
      return;
    }

    try {
      const fetchFn = options.fetchImpl ?? fetch;
      const formData = new URLSearchParams({
        secret,
        response: token,
        remoteip: resolveHttpClientIp(req),
      });

      const verifyRes = await fetchFn(TURNSTILE_VERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString(),
      });

      if (!verifyRes.ok) {
        res.status(503).json({
          error: 'VerificationUnavailable',
          message: 'Human verification service temporarily unavailable. Please retry.',
        });
        return;
      }

      const data = (await verifyRes.json()) as { success?: boolean };
      if (!data.success) {
        res.status(400).json({
          error: 'HumanVerificationFailed',
          message: 'Human verification failed. Please retry.',
        });
        return;
      }

      next();
    } catch {
      res.status(503).json({
        error: 'VerificationUnavailable',
        message: 'Could not verify human check. Please retry.',
      });
    }
  };
}
