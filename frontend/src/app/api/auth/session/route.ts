import { NextResponse } from 'next/server';
import { getFreshBffSession, getInternalApiBase } from '@/core/auth/bffSession';

export async function GET() {
  const session = await getFreshBffSession();
  if (!session) {
    // Return 200 with null user so guest browsing never produces 401 console noise
    return NextResponse.json({ success: true, data: { user: null } });
  }

  try {
    const res = await fetch(`${getInternalApiBase()}/account`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
      cache: 'no-store',
    });
    if (res.ok) {
      const json = (await res.json()) as { data?: typeof session.user };
      if (json.data) {
        return NextResponse.json({ success: true, data: { user: json.data } });
      }
    }
  } catch {
    // Fall back to cached session user on transient upstream hiccup
  }

  return NextResponse.json({ success: true, data: { user: session.user } });
}
