interface R2ObjectBodyLike {
  body: ReadableStream<Uint8Array>;
}

interface R2BucketLike {
  get(key: string): Promise<R2ObjectBodyLike | null>;
}

interface Env {
  MEDIA_BUCKET: R2BucketLike;
  MEDIA_SIGNING_SECRET: string;
  ALLOWED_ORIGINS?: string;
}

interface TicketPayload {
  p: string;
  e: number;
  n: string;
}

const PROTECTED_AUDIO_HEADER = 'x-dreamerize-audio';
const PROTECTED_AUDIO_HEADER_VALUE = '1';
const BLOCKED_MEDIA_DESTS = new Set(['document', 'audio', 'embed', 'object']);
const MAX_TOKEN_LENGTH = 1024;
const ALLOWED_EXTENSIONS = new Set(['.m4a', '.mp3', '.ogg', '.wav', '.flac']);

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function fromBase64Url(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function isSafeRelPath(rawRel: string): boolean {
  if (!rawRel || rawRel.length > 512) return false;
  if (/[\u0000-\u001f\u007f\\]/.test(rawRel) || rawRel.includes('..')) return false;
  if (rawRel.startsWith('/') || rawRel.endsWith('/')) return false;
  const segments = rawRel.split('/');
  if (segments.some((s) => !s || s.startsWith('.'))) return false;
  const file = segments[segments.length - 1];
  const dot = file.lastIndexOf('.');
  if (dot <= 0) return false;
  return ALLOWED_EXTENSIONS.has(file.slice(dot).toLowerCase());
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
}

async function hmacSha256(key: CryptoKey, data: string): Promise<Uint8Array> {
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return new Uint8Array(sig);
}

function applyAudioMaskInPlace(data: Uint8Array, key: Uint8Array, byteOffset: number): void {
  const keyLen = key.length;
  if (keyLen === 0 || data.length === 0) return;
  for (let i = 0; i < data.length; i++) {
    const pos = byteOffset + i;
    const mix = (Math.imul(pos, 31) + Math.imul(pos >>> 8, 17) + 0xa5) & 0xff;
    data[i] ^= key[pos % keyLen] ^ mix;
  }
}

function resolveAllowedOrigin(requestOrigin: string | null, rawAllowed?: string): string | null {
  if (!rawAllowed || !rawAllowed.trim()) return null;
  const allowSet = new Set(
    rawAllowed
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, '').toLowerCase())
      .filter(Boolean)
  );
  if (!requestOrigin) return null;
  const normalized = requestOrigin.trim().replace(/\/+$/, '').toLowerCase();
  return allowSet.has(normalized) ? requestOrigin : null;
}

function buildCorsHeaders(allowedOrigin: string | null): Record<string, string> {
  if (!allowedOrigin) return {};
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'X-Dreamerize-Audio',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const allowedOrigin = resolveAllowedOrigin(
      request.headers.get('origin'),
      env.ALLOWED_ORIGINS
    );
    const corsHeaders = buildCorsHeaders(allowedOrigin);

    if (request.method === 'OPTIONS') {
      if (env.ALLOWED_ORIGINS && !allowedOrigin) {
        return new Response('Forbidden', { status: 403 });
      }
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== 'GET') {
      return new Response('Method Not Allowed', { status: 405, headers: corsHeaders });
    }

    const url = new URL(request.url);
    if (!url.pathname.startsWith('/s/')) {
      return new Response('Not Found', { status: 404, headers: corsHeaders });
    }

    if (env.ALLOWED_ORIGINS && request.headers.get('origin') && !allowedOrigin) {
      return new Response('Forbidden', { status: 403 });
    }

    const headerVal = request.headers.get(PROTECTED_AUDIO_HEADER);
    const fetchSite = (request.headers.get('sec-fetch-site') || '').toLowerCase();
    const fetchDest = (request.headers.get('sec-fetch-dest') || '').toLowerCase();
    if (
      headerVal !== PROTECTED_AUDIO_HEADER_VALUE ||
      fetchSite === 'cross-site' ||
      BLOCKED_MEDIA_DESTS.has(fetchDest)
    ) {
      return new Response('Forbidden', { status: 403, headers: corsHeaders });
    }

    const token = url.pathname.slice(3);
    if (!token || token.length > MAX_TOKEN_LENGTH) {
      return new Response('Forbidden', { status: 403, headers: corsHeaders });
    }

    const dotIdx = token.indexOf('.');
    if (dotIdx <= 0 || token.indexOf('.', dotIdx + 1) !== -1) {
      return new Response('Forbidden', { status: 403, headers: corsHeaders });
    }

    const payloadB64 = token.slice(0, dotIdx);
    const sigB64 = token.slice(dotIdx + 1);
    if (!env.MEDIA_SIGNING_SECRET) {
      return new Response('Misconfigured', { status: 500, headers: corsHeaders });
    }

    let payload: TicketPayload;
    let maskKey: Uint8Array;
    try {
      const cryptoKey = await importHmacKey(env.MEDIA_SIGNING_SECRET);
      const expectedSig = await hmacSha256(cryptoKey, payloadB64);
      const actualSig = fromBase64Url(sigB64);
      if (!timingSafeEqual(actualSig, expectedSig)) {
        return new Response('Forbidden', { status: 403, headers: corsHeaders });
      }
      const parsed = JSON.parse(decoder.decode(fromBase64Url(payloadB64))) as Partial<TicketPayload>;
      if (
        typeof parsed.p !== 'string' ||
        typeof parsed.n !== 'string' ||
        !parsed.n ||
        typeof parsed.e !== 'number' ||
        Date.now() > parsed.e ||
        !isSafeRelPath(parsed.p)
      ) {
        return new Response('Forbidden', { status: 403, headers: corsHeaders });
      }
      payload = { p: parsed.p, e: parsed.e, n: parsed.n };
      maskKey = await hmacSha256(cryptoKey, `mask:${payload.n}:${payload.p}`);
    } catch {
      return new Response('Forbidden', { status: 403, headers: corsHeaders });
    }

    const object = await env.MEDIA_BUCKET.get(`music/${payload.p}`);
    if (!object) {
      return new Response('Not Found', { status: 404, headers: corsHeaders });
    }

    let offset = 0;
    const transform = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        const copy = new Uint8Array(chunk.byteLength);
        copy.set(chunk);
        applyAudioMaskInPlace(copy, maskKey, offset);
        offset += copy.byteLength;
        controller.enqueue(copy);
      },
    });

    const maskedStream = object.body.pipeThrough(transform);
    return new Response(maskedStream, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': 'inline',
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex, nofollow',
        'Cross-Origin-Resource-Policy': 'same-origin',
      },
    });
  },
};
