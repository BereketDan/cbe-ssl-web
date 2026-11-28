/* Calls the sign-in routes in app/api/auth. They set HttpOnly cookies, so
   nothing secret is kept where page scripts can read it. Swap the routes
   (not this file) for your identity provider. */
export type AuthResult = { ok: true } | { ok: false; error: 'invalid' | 'locked' | 'expired' | 'network'; attemptsLeft?: number; retryAfter?: number };

async function post(url: string, body?: object): Promise<AuthResult> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true };
    return { ok: false, error: data.error === 'locked' || data.error === 'expired' ? data.error : 'invalid', attemptsLeft: data.attemptsLeft, retryAfter: data.retryAfter };
  } catch {
    return { ok: false, error: 'network' };
  }
}

export const signIn = (email: string, password: string, remember: boolean) => post('/api/auth/login', { email, password, remember });
export const verifyCode = (code: string) => post('/api/auth/verify', { code });

/* signs out here and tells other open tabs to follow */
export async function signOut() {
  await post('/api/auth/logout');
  try {
    localStorage.setItem('cbe.signout', String(Date.now()));
  } catch {
    /* storage blocked: this tab still signs out */
  }
}
