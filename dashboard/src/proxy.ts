import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, readSessionToken } from '@/lib/session';

/**
 * Gate the merchant console behind a session. Shopper-facing pages (the
 * approval link and the wallet) and their APIs stay public: shoppers are
 * authorised by per-order tokens and their own device keys instead.
 */
export async function proxy(request: NextRequest) {
  const session = await readSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (session) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ error: { code: 'unauthorized', message: 'Sign in to the console first' } }, { status: 401 });
  }
  const login = new URL('/login', request.url);
  if (request.nextUrl.pathname !== '/') login.searchParams.set('next', request.nextUrl.pathname);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    // Everything except: login + auth API, shopper pages and APIs, Next internals and static files.
    '/((?!login|api/auth|o/|api/shop|wallet|api/wallet|_next/|icon|favicon|.*\\.(?:svg|png|ico|jpg|webp)$).*)',
  ],
};
