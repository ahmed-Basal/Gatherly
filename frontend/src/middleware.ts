import { NextRequest, NextResponse } from 'next/server';

const PROTECTED_PREFIXES = ['/createActivity', '/manage', '/admin', '/tickets'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const requiresAuth = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  if (!requiresAuth) return NextResponse.next();

  const sessionCookie = request.cookies.get('gatherly_session')?.value;
  if (!sessionCookie) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/createActivity/:path*', '/manage/:path*', '/admin/:path*', '/tickets/:path*'],
};
