import { postBackendAuth } from '@/lib/auth-gateway';
import { demoAuthEnabled } from '@/lib/session';
import { NextResponse, type NextRequest } from 'next/server';
import { PENDING_COOKIE, sameOrigin, SESSION_COOKIE } from '@/lib/session';

/* POST /api/auth/logout: ends the session on this device */
export async function POST(req: NextRequest) {
  if (!demoAuthEnabled(req)) return postBackendAuth(req, 'logout');
  if (!sameOrigin(req)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  res.cookies.delete(PENDING_COOKIE);
  return res;
}
