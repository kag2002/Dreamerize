/**
 * Resolves relative media paths (e.g. `/music/vietnam/track.mp3`) against an optional
 * CDN base URL (such as Cloudflare R2 via `VITE_MEDIA_CDN_URL` or `MEDIA_CDN_URL`).
 *
 * When no CDN base URL is configured (local dev), returns the original relative path
 * so `musicStream.ts` continues serving local files seamlessly.
 */
export function normalizeCdnBaseUrl(rawBase: string | undefined): string {
  if (!rawBase) return '';
  const trimmed = rawBase.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return trimmed;
  } catch {
    return '';
  }
}

export function resolveMediaUrl(rawUrl: string, cdnBaseUrl?: string): string {
  if (!rawUrl) return rawUrl;
  // Already absolute URL (http/https/blob/data) — leave untouched
  if (/^(?:https?:|blob:|data:)/i.test(rawUrl)) {
    return rawUrl;
  }
  const envBase =
    cdnBaseUrl !== undefined
      ? cdnBaseUrl
      : typeof import.meta !== 'undefined' &&
          (import.meta as unknown as { env?: Record<string, string | undefined> }).env
            ?.VITE_MEDIA_CDN_URL;
  const base = normalizeCdnBaseUrl(typeof envBase === 'string' ? envBase : undefined);
  if (!base) return rawUrl;
  const cleanPath = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  return `${base}${cleanPath}`;
}
