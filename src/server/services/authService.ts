import crypto from 'node:crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { JWT_SECRET } from '../config';
import { JWTPayload, SessionUser, UserRole } from '../../shared/types/auth';

const SCRYPT_KEYLEN = 64;
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const MAX_PASSWORD_BYTES = 1024;
const SCRYPT_SALT_RE = /^[0-9a-f]{16,64}$/i;
const VALID_ROLES = new Set<UserRole>(['visitor', 'creator']);

function isWithinPasswordLimit(password: string): boolean {
  return typeof password === 'string' && password.length > 0 && Buffer.byteLength(password, 'utf8') <= MAX_PASSWORD_BYTES;
}

export function hashPassword(password: string): string {
  if (!isWithinPasswordLimit(password)) {
    throw new Error('Password length is invalid');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P
  });
  return `scrypt$${salt}$${derivedKey.toString('hex')}`;
}

export function hashPasswordAsync(password: string): Promise<string> {
  if (!isWithinPasswordLimit(password)) {
    return Promise.reject(new Error('Password length is invalid'));
  }
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P }, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(`scrypt$${salt}$${derivedKey.toString('hex')}`);
    });
  });
}

const SCRYPT_HEX_RE = /^[0-9a-f]{128}$/i;

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!isWithinPasswordLimit(password) || !storedHash) {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHashHex] = parts;
  if (!SCRYPT_SALT_RE.test(salt) || !SCRYPT_HEX_RE.test(expectedHashHex)) {
    return false;
  }
  const derivedKey = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P
  });
  const expectedBuf = Buffer.from(expectedHashHex, 'hex');
  if (derivedKey.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derivedKey, expectedBuf);
}

export function verifyPasswordAsync(password: string, storedHash: string): Promise<boolean> {
  if (!isWithinPasswordLimit(password) || !storedHash) {
    return Promise.resolve(false);
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return Promise.resolve(false);
  }
  const [, salt, expectedHashHex] = parts;
  if (!SCRYPT_SALT_RE.test(salt) || !SCRYPT_HEX_RE.test(expectedHashHex)) {
    return Promise.resolve(false);
  }
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P }, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      const expectedBuf = Buffer.from(expectedHashHex, 'hex');
      if (derivedKey.length !== expectedBuf.length) {
        resolve(false);
        return;
      }
      resolve(crypto.timingSafeEqual(derivedKey, expectedBuf));
    });
  });
}

const JWT_ISSUER = 'dreamerize-api';
const JWT_AUDIENCE = 'dreamerize-client';

export function generateToken(user: { id: string; username: string; email?: string; role: UserRole }, expiresIn = '24h'): string {
  const payload: JWTPayload = {
    sub: user.id,
    username: user.username,
    email: user.email,
    role: user.role
  };
  const options: SignOptions = {
    algorithm: 'HS256',
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    expiresIn: expiresIn as SignOptions['expiresIn']
  };
  return jwt.sign(payload, JWT_SECRET, options);
}

export function verifyToken(token: string): JWTPayload {
  const decoded = jwt.verify(token, JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE
  });
  const candidate = decoded as Partial<JWTPayload> | null;
  if (
    !candidate ||
    typeof candidate !== 'object' ||
    typeof candidate.sub !== 'string' ||
    candidate.sub.length === 0 ||
    candidate.sub.length > 128 ||
    typeof candidate.username !== 'string' ||
    candidate.username.length === 0 ||
    candidate.username.length > 64 ||
    !candidate.role ||
    !VALID_ROLES.has(candidate.role)
  ) {
    throw new Error('Malformed JWT payload');
  }
  return candidate as JWTPayload;
}
