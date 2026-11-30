import { NextResponse, type NextRequest } from 'next/server';
import { lookupAuth } from '@/lib/auth-backend';
import { demoAuthEnabled, PENDING_COOKIE, readPending, readSession, requestOrigin, safeNext, SESSION_COOKIE } from '@/lib/session';

/* Every page except sign-in needs a valid session cookie.
   - No session → /login?next=<the page>, so you land back where you were.
   - /verify without a fresh password step → /login.
   - Already signed in and opening /login → /overview. */
const PUBLIC = ['/login', '/forgot-password'];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const demo = demoAuthEnabled(req);
  const origin = requestOrigin(req);
  const cookie = req.cookies.get(SESSION_COOKIE)?.value;
  const current = demo ? { email: (await readSession(cookie))?.email, status: 401 } : await lookupAuth('session', cookie);
  const session = current.email;
  const headers = new Headers(req.headers);
  headers.set('x-cbe-local-demo', demo ? '1' : '0');
  const proceed = () => NextResponse.next({ request: { headers } });

  if (PUBLIC.includes(pathname)) {
    if (session && pathname === '/login' && req.nextUrl.searchParams.get('reason') !== 'expired') {
      return NextResponse.redirect(new URL(safeNext(req.nextUrl.searchParams.get('next')), origin));
    }
    return proceed();
  }

  if (pathname === '/verify') {
    if (session) return NextResponse.redirect(new URL('/overview', origin));
    const pending = req.cookies.get(PENDING_COOKIE)?.value;
    const valid = demo ? !!await readPending(pending) : !!pending;
    return valid ? proceed() : NextResponse.redirect(new URL('/login', origin));
  }

  if (!session) {
    if (current.status !== 401) {
      return new NextResponse('Sign-in is temporarily unavailable. Please try again.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
    const login = new URL('/login', origin);
    if (pathname !== '/') login.searchParams.set('next', pathname + search);
    /* a cookie that was there but no longer checks out (expired, tampered) */
    const stale = req.cookies.has(SESSION_COOKIE);
    if (stale) login.searchParams.set('reason', 'expired');
    const res = NextResponse.redirect(login);
    if (stale) res.cookies.delete(SESSION_COOKIE);
    return res;
  }

  if (process.env.ERP_DIRECTORY_MODE === 'postgres' &&
    (pathname === '/employee/profile' || pathname.startsWith('/employee/profile/'))) {
    return NextResponse.redirect(new URL('/employee', origin));
  }

  return NextResponse.next();
}

export const config = {
  /* everything except the auth API, Next's own files and public images */
  matcher: ['/((?!api/|_next/static|_next/image|favicon.ico|brand/|avatars/).*)'],
};
