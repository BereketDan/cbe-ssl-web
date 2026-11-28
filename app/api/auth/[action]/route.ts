import { NextResponse, type NextRequest } from 'next/server';
import { authBackend } from '@/lib/auth-backend';
import { cookieOptions, PENDING_COOKIE, PENDING_MINUTES, sameOrigin, SESSION_COOKIE } from '@/lib/session';

const actions = ['login', 'verify', 'resend', 'logout', 'forgot-password', 'reset-password'];

export async function POST(request: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (!actions.includes(action)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (!sameOrigin(request)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const input = await request.json().catch(() => null);
  const pending = request.cookies.get(PENDING_COOKIE)?.value;
  const session = request.cookies.get(SESSION_COOKIE)?.value;
  const payload = {
    login: { email: input?.email, password: input?.password, remember: input?.remember },
    verify: { token: pending, code: input?.code },
    resend: { token: pending },
    logout: { token: session, pending },
    'forgot-password': { email: input?.email },
    'reset-password': { token: input?.token, password: input?.password },
  }[action];

  const upstream = await authBackend('/auth/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const result = await upstream.json().catch(() => ({}));

  if (!upstream.ok) {
    const response = NextResponse.json(
      upstream.status >= 500
        ? { error: 'network' }
        : { error: result.error, attemptsLeft: result.attemptsLeft, retryAfter: result.retryAfter },
      { status: upstream.status },
    );
    if (action === 'verify' && (result.error === 'expired' || result.error === 'locked')) response.cookies.delete(PENDING_COOKIE);
    return response;
  }

  const response = NextResponse.json({ ok: true });
  if (action === 'login') response.cookies.set(PENDING_COOKIE, result.token, cookieOptions(PENDING_MINUTES * 60));
  if (action === 'verify') {
    response.cookies.set(SESSION_COOKIE, result.token, cookieOptions(result.remember ? result.maxAge : undefined));
  }
  if (action === 'verify' || action === 'logout') response.cookies.delete(PENDING_COOKIE);
  if (action === 'logout') response.cookies.delete(SESSION_COOKIE);
  return response;
}
