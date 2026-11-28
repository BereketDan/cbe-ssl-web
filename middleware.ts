import { NextResponse, type NextRequest } from 'next/server';
import { PENDING_COOKIE, readPending, readSession, safeNext, SESSION_COOKIE } from '@/lib/session';

/* Every page except sign-in needs a valid session cookie.
   - No session → /login?next=<the page>, so you land back where you were.
   - /verify without a fresh password step → /login.
   - Already signed in and opening /login → /overview. */
const PUBLIC = ['/login', '/forgot-password'];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const session = await readSession(req.cookies.get(SESSION_COOKIE)?.value);

  if (PUBLIC.includes(pathname)) {
    if (session && pathname === '/login' && req.nextUrl.searchParams.get('reason') !== 'expired') {
      return NextResponse.redirect(new URL(safeNext(req.nextUrl.searchParams.get('next')), req.url));
    }
    return NextResponse.next();
  }

  if (pathname === '/verify') {
    if (session) return NextResponse.redirect(new URL('/overview', req.url));
    const pending = await readPending(req.cookies.get(PENDING_COOKIE)?.value);
    return pending ? NextResponse.next() : NextResponse.redirect(new URL('/login', req.url));
  }

  if (!session) {
    const login = new URL('/login', req.url);
    if (pathname !== '/') login.searchParams.set('next', pathname + search);
    /* a cookie that was there but no longer checks out (expired, tampered) */
    const stale = req.cookies.has(SESSION_COOKIE);
    if (stale) login.searchParams.set('reason', 'expired');
    const res = NextResponse.redirect(login);
    if (stale) res.cookies.delete(SESSION_COOKIE);
    return res;
  }

  return NextResponse.next();
}

export const config = {
  /* everything except the auth API, Next's own files and public images */
  matcher: ['/((?!api/auth|_next/static|_next/image|favicon.ico|brand/|avatars/|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)'],
};
