export async function authBackend(path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  const key = process.env.AUTH_INTERNAL_KEY;
  if (key) headers.set('x-auth-internal-key', key);
  const origin = process.env.AUTH_BACKEND_URL ?? 'http://127.0.0.1:3001';
  try {
    return await fetch(new URL(path, origin), {
      ...init,
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return Response.json({ error: 'network' }, { status: 503 });
  }
}

export async function lookupAuth(purpose: 'session' | 'pending', token?: string) {
  if (!token || !/^[A-Za-z0-9_-]{32,128}$/.test(token)) return { status: 401 };
  const response = await authBackend('/auth/' + purpose, { headers: { Authorization: 'Bearer ' + token } });
  if (!response.ok) return { status: response.status };
  const data = await response.json().catch(() => null);
  return typeof data?.email === 'string' && data.email ? { status: 200, email: data.email } : { status: 503 };
}
