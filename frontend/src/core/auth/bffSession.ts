import * as crypto from 'crypto';
import { cookies } from 'next/headers';

export const SESSION_COOKIE_NAME = 'gatherly_session';

export interface BffSessionPayload {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // epoch ms
  user: {
    id: string;
    email: string;
    username: string;
    displayName: string;
    imageUrl?: string | null;
    roles: string[];
    emailVerified: boolean;
  };
}

function getKey(): Buffer {
  const raw =
    process.env.SESSION_SECRET ||
    'dev-gatherly-32-byte-session-encryption-secret-key-change-me';
  return crypto.createHash('sha256').update(raw).digest();
}

export function encryptSession(payload: BffSessionPayload): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64url');
}

export function decryptSession(token: string | undefined): BffSessionPayload | null {
  if (!token) return null;
  try {
    const raw = Buffer.from(token, 'base64url');
    if (raw.length < 29) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    return JSON.parse(decrypted) as BffSessionPayload;
  } catch {
    return null;
  }
}

export function getInternalApiBase(): string {
  return (
    process.env.INTERNAL_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:5000/api'
  ).replace(/\/$/, '');
}

export async function readBffSession(): Promise<BffSessionPayload | null> {
  const store = await cookies();
  const value = store.get(SESSION_COOKIE_NAME)?.value;
  return decryptSession(value);
}

export async function writeBffSession(payload: BffSessionPayload): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, encryptSession(payload), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && (process.env.APP_PUBLIC_URL || '').startsWith('https://'),
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearBffSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

/**
 * Ensures the BFF session carries a fresh access token, rotating via NestJS /api/auth/refresh if within 60s of expiry.
 */
export async function getFreshBffSession(): Promise<BffSessionPayload | null> {
  const session = await readBffSession();
  if (!session) return null;

  if (session.expiresAt > Date.now() + 60_000) {
    return session;
  }

  try {
    const res = await fetch(`${getInternalApiBase()}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
      cache: 'no-store',
    });

    if (!res.ok) {
      await clearBffSession();
      return null;
    }

    const json = (await res.json()) as {
      data?: {
        accessToken: string;
        refreshToken: string;
        expiresInSeconds: number;
        user: BffSessionPayload['user'];
      };
    };

    if (!json.data?.accessToken) {
      await clearBffSession();
      return null;
    }

    const updated: BffSessionPayload = {
      accessToken: json.data.accessToken,
      refreshToken: json.data.refreshToken,
      expiresAt: Date.now() + json.data.expiresInSeconds * 1000,
      user: json.data.user,
    };

    await writeBffSession(updated);
    return updated;
  } catch {
    return session;
  }
}

export function validateCsrfOrigin(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return true;

  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite && !['same-origin', 'same-site', 'none'].includes(secFetchSite)) {
    return false;
  }

  const origin = request.headers.get('origin');
  if (!origin) return true;

  const host = request.headers.get('host');
  const allowedOrigin = process.env.APP_PUBLIC_URL;
  try {
    const originUrl = new URL(origin);
    if (host && originUrl.host === host) return true;
    if (allowedOrigin && originUrl.origin === new URL(allowedOrigin).origin) return true;
  } catch {
    return false;
  }
  return false;
}
