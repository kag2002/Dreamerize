import {
  applyAudioMaskInPlace,
  decodeBase64,
  PROTECTED_AUDIO_HEADER,
  PROTECTED_AUDIO_HEADER_VALUE,
} from '../../../shared/media/protectedAudio';

export interface ProtectedAudioTicket {
  streamUrl: string;
  maskKey: string;
  mimeType: string;
  expiresAt: number;
}

export interface ProtectedAudioResult {
  blobUrl: string;
  revoke: () => void;
}

const MAX_PROTECTED_AUDIO_BYTES = 32 * 1024 * 1024; // 32 MiB client memory cap

export function isProtectedAudioRequired(): boolean {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    return env?.VITE_REQUIRE_PROTECTED_AUDIO === 'true';
  } catch {
    return false;
  }
}

export function canUseProtectedAudio(rawSourceUrl: string): boolean {
  if (typeof rawSourceUrl !== 'string' || !rawSourceUrl.startsWith('/music/')) {
    return false;
  }
  return (
    typeof window !== 'undefined' &&
    typeof fetch === 'function' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function'
  );
}

/**
 * Requests a short-lived signed ticket from `/api/media/ticket`, downloads the
 * XOR-masked binary stream with `X-Dreamerize-Audio: 1`, unmasks it in memory,
 * and returns an ephemeral `blob:` URL (non-sniffable by IDM / direct copy).
 */
export async function fetchProtectedAudioBlobUrl(
  rawSourceUrl: string,
  signal?: AbortSignal
): Promise<ProtectedAudioResult | null> {
  if (!canUseProtectedAudio(rawSourceUrl)) return null;

  const ticketRes = await fetch('/api/media/ticket', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      [PROTECTED_AUDIO_HEADER]: PROTECTED_AUDIO_HEADER_VALUE,
    },
    body: JSON.stringify({ path: rawSourceUrl }),
    signal,
  });

  if (!ticketRes.ok) {
    return null;
  }

  const ticket = (await ticketRes.json()) as Partial<ProtectedAudioTicket>;
  if (
    !ticket ||
    typeof ticket.streamUrl !== 'string' ||
    !ticket.streamUrl ||
    typeof ticket.maskKey !== 'string' ||
    !ticket.maskKey
  ) {
    return null;
  }

  const isSameOriginStream = ticket.streamUrl.startsWith('/');
  const streamRes = await fetch(ticket.streamUrl, {
    method: 'GET',
    credentials: isSameOriginStream ? 'same-origin' : 'omit',
    headers: {
      [PROTECTED_AUDIO_HEADER]: PROTECTED_AUDIO_HEADER_VALUE,
    },
    signal,
  });

  if (!streamRes.ok) {
    return null;
  }

  const declaredLen = Number(streamRes.headers.get('content-length') ?? 0);
  if (Number.isFinite(declaredLen) && declaredLen > MAX_PROTECTED_AUDIO_BYTES) {
    throw new Error('Protected audio track exceeds client memory cap');
  }

  const arrayBuffer = await streamRes.arrayBuffer();
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_PROTECTED_AUDIO_BYTES) {
    return null;
  }

  const maskKey = decodeBase64(ticket.maskKey);
  const bytes = new Uint8Array(arrayBuffer);
  applyAudioMaskInPlace(bytes, maskKey, 0);

  const mimeType =
    typeof ticket.mimeType === 'string' && ticket.mimeType.startsWith('audio/')
      ? ticket.mimeType
      : 'audio/mp4';
  const blob = new Blob([bytes], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  let revoked = false;

  return {
    blobUrl,
    revoke: () => {
      if (revoked) return;
      revoked = true;
      try {
        URL.revokeObjectURL(blobUrl);
      } catch {
        // Ignore revoke errors on torn-down documents
      }
    },
  };
}
