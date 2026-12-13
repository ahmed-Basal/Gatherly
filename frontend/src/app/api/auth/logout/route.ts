import { NextResponse } from 'next/server';
import {
  clearBffSession,
  getInternalApiBase,
  readBffSession,
  validateCsrfOrigin,
} from '@/core/auth/bffSession';

export async function POST(request: Request) {
  if (!validateCsrfOrigin(request)) {
    return NextResponse.json({ success: false, message: 'Invalid CSRF origin' }, { status: 403 });
  }

  const session = await readBffSession();
  if (session?.refreshToken) {
    await fetch(`${getInternalApiBase()}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
      cache: 'no-store',
    }).catch(() => undefined);
  }

  await clearBffSession();
  return NextResponse.json({ success: true, data: { loggedOut: true } });
}
