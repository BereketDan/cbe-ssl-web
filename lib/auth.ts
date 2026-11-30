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
    return { ok: false, error: res.status >= 500 ? 'network' : data.error === 'locked' || data.error === 'expired' ? data.error : 'invalid', attemptsLeft: data.attemptsLeft, retryAfter: data.retryAfter };
  } catch {
    return { ok: false, error: 'network' };
  }
}

export const signIn = (email: string, password: string, remember: boolean) => post('/api/auth/login', { email, password, remember });
export const verifyCode = (code: string) => post('/api/auth/verify', { code });
export const resendCode = () => post('/api/auth/resend');
export const requestPasswordReset = (email: string) => post('/api/auth/forgot-password', { email });
export const resetPassword = (token: string, password: string) => post('/api/auth/reset-password', { token, password });

/* signs out here and tells other open tabs to follow */
export async function signOut() {
  const result = await post('/api/auth/logout');
  if (!result.ok) return result;
  try {
    localStorage.setItem('cbe.signout', String(Date.now()));
  } catch {
    /* storage blocked: this tab still signs out */
  }
  return result;
}
