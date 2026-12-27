export const PROTECTED_AUDIO_HEADER = 'X-Dreamerize-Audio';
export const PROTECTED_AUDIO_HEADER_VALUE = '1';

export const AUDIO_MIME_BY_EXT: Readonly<Record<string, string>> = {
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
};

const MAX_MUSIC_PATH_LENGTH = 512;

/**
 * Symmetric stream-XOR mask applied to protected audio bytes at any stream offset.
 * Scrambles container headers (ftyp/ID3/OggS) so sniffers and IDM cannot detect media files.
 */
export function applyAudioMaskInPlace(
  data: Uint8Array,
  key: Uint8Array,
  byteOffset: number = 0
): Uint8Array {
  const keyLen = key.length;
  if (keyLen === 0 || data.length === 0) return data;
  for (let i = 0; i < data.length; i++) {
    const pos = byteOffset + i;
    const mix = (Math.imul(pos, 31) + Math.imul(pos >>> 8, 17) + 0xa5) & 0xff;
    data[i] ^= key[pos % keyLen] ^ mix;
  }
  return data;
}

export function applyAudioMask(
  data: Uint8Array,
  key: Uint8Array,
  byteOffset: number = 0
): Uint8Array {
  const copy = new Uint8Array(data.length);
  copy.set(data);
  return applyAudioMaskInPlace(copy, key, byteOffset);
}

export function encodeBase64(bytes: Uint8Array): string {
  if (typeof btoa === 'function') {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
      binary += String.fromCharCode(...slice);
    }
    return btoa(binary);
  }
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
}

export function decodeBase64(b64: string): Uint8Array {
  const cleaned = b64.trim();
  if (!cleaned) return new Uint8Array(0);
  if (typeof atob === 'function') {
    const binary = atob(cleaned);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }
  const buf = Buffer.from(cleaned, 'base64');
  return new Uint8Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

export interface NormalizedMusicPath {
  relPath: string;
  mimeType: string;
}

/**
 * Validates and normalizes a `/music/...` asset path into a safe relative path
 * and audio MIME type. Rejects traversal, double-encoding, dotfiles, and non-audio files.
 */
export function normalizeProtectedMusicPath(rawPath: string): NormalizedMusicPath | null {
  if (typeof rawPath !== 'string') return null;
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.length > MAX_MUSIC_PATH_LENGTH) return null;

  const withoutFragment = trimmed.split('#')[0] ?? '';
  const urlPath = withoutFragment.split('?')[0] ?? '';
  if (!urlPath.startsWith('/music/')) return null;

  const rawRel = urlPath.slice('/music/'.length);
  if (!rawRel) return null;

  let decodedRel = rawRel;
  for (let pass = 0; pass < 2; pass++) {
    try {
      const next = decodeURIComponent(decodedRel);
      if (next === decodedRel) break;
      decodedRel = next;
    } catch {
      return null;
    }
  }

  if (
    !decodedRel ||
    /[\u0000-\u001F\u007F\\]/.test(decodedRel) ||
    decodedRel.includes('..') ||
    decodedRel.startsWith('/') ||
    decodedRel.endsWith('/')
  ) {
    return null;
  }

  const segments = decodedRel.split('/');
  if (segments.some((seg) => !seg || seg.startsWith('.'))) {
    return null;
  }

  const fileName = segments[segments.length - 1];
  const dotIdx = fileName.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const ext = fileName.slice(dotIdx).toLowerCase();
  const mimeType = AUDIO_MIME_BY_EXT[ext];
  if (!mimeType) return null;

  return {
    relPath: segments.join('/'),
    mimeType,
  };
}
