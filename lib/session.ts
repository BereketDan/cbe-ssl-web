/* Signed session cookies for the prototype. Works in the middleware and in
   the /api/auth route handlers (both use Web Crypto).

   A cookie is `base64url(json).base64url(hmac)`, signed with SESSION_SECRET,
   so a value typed into the browser's dev tools is rejected. They are
   HttpOnly (page scripts can't read them), SameSite=Lax and Secure in
   production. Swap this file for your identity provider's session; the
   middleware only calls readSession / readPending. */

export const SESSION_COOKIE = 'cbe_session';
export const PENDING_COOKIE = 'cbe_pending';

export { PENDING_MINUTES, REMEMBER_DAYS, SESSION_HOURS } from '@/lib/session-policy';

export type Session = { email: string; exp: number };
export type Pending = { email: string; exp: number; remember: boolean };

const encoder = new TextEncoder();

function secret() {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === 'production') throw new Error('Set SESSION_SECRET (32+ characters) before running in production.');
  return 'dev-only-secret-change-me-before-deploying-cbe-ssl';
}

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function key() {
  return crypto.subtle.importKey('raw', encoder.encode(secret()) as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function sign(payload: object) {
  const body = b64url(encoder.encode(JSON.stringify(payload)));
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', await key(), encoder.encode(body) as BufferSource));
  return `${body}.${b64url(mac)}`;
}

async function unsign<T extends { exp: number }>(token: string | undefined): Promise<T | null> {
  if (!token || token.length > 2048) return null;
  const [body, mac] = token.split('.');
  if (!body || !mac) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await key(), fromB64url(mac) as BufferSource, encoder.encode(body) as BufferSource);
    if (!ok) return null;
    const data = JSON.parse(new TextDecoder().decode(fromB64url(body))) as T;
    return typeof data.exp === 'number' && data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

export const readSession = (token?: string) => unsign<Session>(token);
export const readPending = (token?: string) => unsign<Pending>(token);

export function cookieOptions(maxAgeSeconds?: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    ...(maxAgeSeconds ? { maxAge: maxAgeSeconds } : {}),
  };
}

export function requestOrigin(req: Request) {
  const url = new URL(req.url);
  const host = req.headers.get('host');
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
    const aliases = ['localhost', '127.0.0.1'].map((name) => url.port ? `${name}:${url.port}` : name);
    if (host && aliases.includes(host)) return `${url.protocol}//${host}`;
  }
  return url.origin;
}

export function demoAuthEnabled(req: Request) {
  const host = req.headers.get('host');
  const local = !!host && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)
    && /^(localhost|127\.0\.0\.1)$/.test(new URL(req.url).hostname);
  return local && process.env.AUTH_MODE !== 'backend' && process.env.ERP_DIRECTORY_MODE !== 'postgres' && (
    process.env.NODE_ENV !== 'production' || process.env.AUTH_MODE === 'test-demo'
  );
}

/* rejects cross-site browser posts, including requests without an Origin */
export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin');
  return req.headers.get('sec-fetch-site') !== 'cross-site' && (!origin || origin === requestOrigin(req));
}

/* only same-site paths, so ?next= can't send someone to another website */
export function safeNext(next: string | null | undefined, fallback = '/overview') {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.length > 512 || /[\\\u0000-\u0020\u007f]/.test(next)) return fallback;
  const base = 'https://redirect.invalid';
  const destination = new URL(next, base);
  if (destination.origin !== base || /^\/(login|verify|forgot-password|api)(\/|$)/i.test(destination.pathname)) return fallback;
  return destination.pathname + destination.search + destination.hash;
}

/* d•••t@cbe.com.et: shown on the code screen instead of the full address */
export function maskEmail(email: string) {
  const [name, domain] = email.split('@');
  if (!name || !domain) return 'your email';
  return `${name[0]}${'•'.repeat(Math.max(1, Math.min(name.length - 2, 6)))}${name.length > 1 ? name[name.length - 1] : ''}@${domain}`;
}

/* Failed attempts per email, kept in server memory. Fine for one dev
   server; use your cache (e.g. Redis) or the identity provider's lockout
   when there's more than one. */
const attempts = new Map<string, { count: number; until: number }>();
export const MAX_ATTEMPTS = 5;
const LOCK_SECONDS = 60;

export function lockedFor(id: string) {
  const a = attempts.get(id);
  if (!a || a.until <= Date.now()) return 0;
  return Math.ceil((a.until - Date.now()) / 1000);
}

/* returns how many tries are left; 0 means it just locked */
export function recordFailure(id: string) {
  const count = (attempts.get(id)?.count ?? 0) + 1;
  if (count >= MAX_ATTEMPTS) {
    attempts.set(id, { count: 0, until: Date.now() + LOCK_SECONDS * 1000 });
    return 0;
  }
  attempts.set(id, { count, until: 0 });
  return MAX_ATTEMPTS - count;
}

export const clearFailures = (id: string) => attempts.delete(id);
