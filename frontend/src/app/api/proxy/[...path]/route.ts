import { NextRequest, NextResponse } from 'next/server';
import {
  clearBffSession,
  getFreshBffSession,
  getInternalApiBase,
  validateCsrfOrigin,
} from '@/core/auth/bffSession';

const ALLOWED_PREFIXES = [
  'home',
  'activities',
  'payments',
  'comments',
  'notifications',
  'profiles',
  'account',
  'admin',
  'auth/forgot-password',
  'auth/reset-password',
  'auth/verify-email',
];

const BLOCKED_PATHS = ['payments/webhook'];
const MAX_PAYLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

async function handleProxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  if (!validateCsrfOrigin(request)) {
    return NextResponse.json({ success: false, message: 'Forbidden CSRF origin' }, { status: 403 });
  }

  const { path } = await context.params;
  const joined = path.join('/');

  // Block path traversal and disallowed route prefixes
  if (
    joined.includes('..') ||
    joined.includes('\\') ||
    BLOCKED_PATHS.some((b) => joined === b || joined.startsWith(`${b}/`)) ||
    !ALLOWED_PREFIXES.some((p) => joined === p || joined.startsWith(`${p}/`))
  ) {
    return NextResponse.json({ success: false, message: 'Blocked proxy path' }, { status: 403 });
  }

  const contentLength = Number(request.headers.get('content-length') || '0');
  if (contentLength > MAX_PAYLOAD_BYTES) {
    return NextResponse.json({ success: false, message: 'Payload exceeds 10 MB limit' }, { status: 413 });
  }

  const session = await getFreshBffSession();
  const targetUrl = `${getInternalApiBase()}/${joined}${request.nextUrl.search}`;

  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  const idempotencyKey = request.headers.get('idempotency-key');
  if (idempotencyKey) headers.set('idempotency-key', idempotencyKey);
  if (session?.accessToken) {
    headers.set('authorization', `Bearer ${session.accessToken}`);
  }

  const hasBody = !['GET', 'HEAD'].includes(request.method.toUpperCase());
  const bodyBuffer = hasBody ? Buffer.from(await request.arrayBuffer()) : undefined;
  if (bodyBuffer && bodyBuffer.length > MAX_PAYLOAD_BYTES) {
    return NextResponse.json({ success: false, message: 'Payload exceeds 10 MB limit' }, { status: 413 });
  }

  const upstream = await fetch(targetUrl, {
    method: request.method,
    headers,
    body: bodyBuffer,
    cache: 'no-store',
  });

  if (upstream.status === 401 && session) {
    await clearBffSession();
  }

  const resHeaders = new Headers();
  const upstreamType = upstream.headers.get('content-type');
  if (upstreamType) resHeaders.set('content-type', upstreamType);
  const cacheControl = upstream.headers.get('cache-control');
  if (cacheControl) resHeaders.set('cache-control', cacheControl);

  const data = await upstream.arrayBuffer();
  return new NextResponse(data, { status: upstream.status, headers: resHeaders });
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
