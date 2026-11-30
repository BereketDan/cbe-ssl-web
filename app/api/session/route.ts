import type { NextRequest } from 'next/server';
import { lookupAuth } from '@/lib/auth-backend';
import { demoAuthEnabled, readSession, SESSION_COOKIE } from '@/lib/session';

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = demoAuthEnabled(request) ? { email: (await readSession(token))?.email, status: 401 } : await lookupAuth('session', token);
  const headers = { 'Cache-Control': 'no-store' };
  if (session.email) return Response.json({ user: { email: session.email } }, { headers });
  if (session.status !== 401) {
    return Response.json({ error: 'unavailable' }, { status: 503, headers });
  }
  return Response.json({ error: 'unauthorized' }, { status: 401, headers });
}
