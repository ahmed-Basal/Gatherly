import { NextResponse } from 'next/server';
import {
  BffSessionPayload,
  getInternalApiBase,
  validateCsrfOrigin,
  writeBffSession,
} from '@/core/auth/bffSession';

export async function POST(request: Request) {
  if (!validateCsrfOrigin(request)) {
    return NextResponse.json({ success: false, message: 'Invalid CSRF origin' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  if (!body?.identifier || !body?.password) {
    return NextResponse.json(
      { success: false, message: 'Email/username and password are required' },
      { status: 400 },
    );
  }

  const upstream = await fetch(`${getInternalApiBase()}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });

  const payload = await upstream.json().catch(() => ({ success: false, message: 'Auth error' }));
  if (!upstream.ok || !payload?.data?.accessToken) {
    return NextResponse.json(payload, { status: upstream.status });
  }

  const session: BffSessionPayload = {
    accessToken: payload.data.accessToken,
    refreshToken: payload.data.refreshToken,
    expiresAt: Date.now() + payload.data.expiresInSeconds * 1000,
    user: payload.data.user,
  };

  await writeBffSession(session);
  return NextResponse.json({ success: true, data: { user: session.user } });
}
