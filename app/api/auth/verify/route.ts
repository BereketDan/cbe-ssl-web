import { postBackendAuth } from '@/lib/auth-gateway';
import { demoAuthEnabled } from '@/lib/session';
import { NextResponse, type NextRequest } from 'next/server';
import {
  clearFailures,
  cookieOptions,
  lockedFor,
  PENDING_COOKIE,
  readPending,
  recordFailure,
  REMEMBER_DAYS,
  sameOrigin,
  SESSION_COOKIE,
  SESSION_HOURS,
  sign,
} from '@/lib/session';

/* the 4-digit code for the demo; nothing is really sent */
const DEMO_SIGNIN_CODE = '2468';

/* POST /api/auth/verify { code }
   Needs the cookie set by /api/auth/login. Five wrong codes end the
   attempt and send the visitor back to sign in. On success it swaps the
   pending cookie for the session cookie. */
export async function POST(req: NextRequest) {
  if (!demoAuthEnabled(req)) return postBackendAuth(req, 'verify');
  if (!sameOrigin(req)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const pending = await readPending(req.cookies.get(PENDING_COOKIE)?.value);
  if (!pending) return NextResponse.json({ error: 'expired' }, { status: 401 });

  const id = `verify:${pending.email}`;
  const wait = lockedFor(id);
  if (wait) return restart(NextResponse.json({ error: 'locked', retryAfter: wait }, { status: 429 }));

  const body = await req.json().catch(() => null);
  const code = typeof body?.code === 'string' ? body.code : '';

  if (code !== DEMO_SIGNIN_CODE) {
    const left = recordFailure(id);
    return left
      ? NextResponse.json({ error: 'invalid', attemptsLeft: left }, { status: 401 })
      : restart(NextResponse.json({ error: 'locked', retryAfter: lockedFor(id) }, { status: 429 }));
  }

  clearFailures(id);
  const maxAge = pending.remember ? REMEMBER_DAYS * 86_400 : SESSION_HOURS * 3600;
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await sign({ email: pending.email, exp: Date.now() + maxAge * 1000 }), cookieOptions(pending.remember ? maxAge : undefined));
  res.cookies.delete(PENDING_COOKIE);
  return res;
}

function restart(res: NextResponse) {
  res.cookies.delete(PENDING_COOKIE);
  return res;
}
