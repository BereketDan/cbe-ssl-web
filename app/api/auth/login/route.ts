import { postBackendAuth } from '@/lib/auth-gateway';
import { demoAuthEnabled } from '@/lib/session';
import { NextResponse, type NextRequest } from 'next/server';
import { clearFailures, cookieOptions, lockedFor, PENDING_COOKIE, PENDING_MINUTES, recordFailure, sameOrigin, sign } from '@/lib/session';

/* POST /api/auth/login { email, password, remember }
   Demo rule from the design: any work email and a password of 8+
   characters. Five wrong tries lock that email for a minute. On success
   a short-lived signed cookie lets the visitor open /verify. */
export async function POST(req: NextRequest) {
  if (!demoAuthEnabled(req)) return postBackendAuth(req, 'login');
  if (!sameOrigin(req)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const body = await req.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const remember = body?.remember === true;

  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length > 128) {
    return NextResponse.json({ error: 'invalid' }, { status: 401 });
  }

  const wait = lockedFor(`login:${email}`);
  if (wait) return NextResponse.json({ error: 'locked', retryAfter: wait }, { status: 429 });

  /* swap for your identity provider */
  const ok = password.length >= 8;
  if (!ok) {
    const left = recordFailure(`login:${email}`);
    return left
      ? NextResponse.json({ error: 'invalid', attemptsLeft: left }, { status: 401 })
      : NextResponse.json({ error: 'locked', retryAfter: lockedFor(`login:${email}`) }, { status: 429 });
  }

  clearFailures(`login:${email}`);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(PENDING_COOKIE, await sign({ email, remember, exp: Date.now() + PENDING_MINUTES * 60_000 }), cookieOptions(PENDING_MINUTES * 60));
  return res;
}
