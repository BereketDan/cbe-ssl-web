import { describe, expect, it, vi } from 'vitest';
import { lockedFor, maskEmail, MAX_ATTEMPTS, readPending, readSession, recordFailure, clearFailures, safeNext, sameOrigin, sign } from '@/lib/session';
import { demoAuthEnabled } from '@/lib/session';

const inAnHour = () => Date.now() + 60 * 60 * 1000;

describe('signed session cookies', () => {
  it('reads back a session it signed', async () => {
    const token = await sign({ email: 'dawit@cbe.com.et', exp: inAnHour() });
    const s = await readSession(token);
    expect(s?.email).toBe('dawit@cbe.com.et');
  });

  it('rejects a cookie whose contents were edited', async () => {
    const token = await sign({ email: 'dawit@cbe.com.et', exp: inAnHour() });
    const [, mac] = token.split('.');
    const forged = btoa(JSON.stringify({ email: 'admin@cbe.com.et', exp: inAnHour() })).replace(/=+$/, '');
    expect(await readSession(`${forged}.${mac}`)).toBeNull();
  });

  it('rejects an expired cookie', async () => {
    const token = await sign({ email: 'dawit@cbe.com.et', exp: Date.now() - 1000 });
    expect(await readSession(token)).toBeNull();
  });

  it('rejects junk, empty and oversized values', async () => {
    expect(await readSession(undefined)).toBeNull();
    expect(await readSession('')).toBeNull();
    expect(await readSession('not-a-token')).toBeNull();
    expect(await readSession('a.b')).toBeNull();
    expect(await readSession('x'.repeat(3000))).toBeNull();
  });

  it('keeps the pending (code step) cookie separate but compatible', async () => {
    const token = await sign({ email: 'dawit@cbe.com.et', exp: inAnHour(), remember: true });
    expect((await readPending(token))?.remember).toBe(true);
  });
});

describe('safeNext (where to go after sign-in)', () => {
  it('keeps normal in-app paths', () => {
    expect(safeNext('/payroll')).toBe('/payroll');
    expect(safeNext('/employee/profile?tab=pay')).toBe('/employee/profile?tab=pay');
  });

  it.each([
    ['//evil.example'],
    ['https://evil.example'],
    ['/\\evil.example'],
    ['javascript:alert(1)'],
    ['/login'],
    ['/verify?next=/x'],
    ['/employee/../api/auth/logout'],
    ['/employee/%2e%2e/login'],
    ['/\texample.invalid'],
    ['/api/auth/logout'],
    ['/' + 'a'.repeat(600)],
  ])('refuses %s', (bad) => {
    expect(safeNext(bad)).toBe('/overview');
  });

  it('uses the fallback for missing values', () => {
    expect(safeNext(null)).toBe('/overview');
    expect(safeNext(undefined, '')).toBe('');
  });
});

describe('sameOrigin', () => {
  it('rejects browser requests marked cross-site even without an Origin header', () => {
    expect(sameOrigin(new Request('http://localhost:3000/api/auth/login', { headers: { 'Sec-Fetch-Site': 'cross-site' } }))).toBe(false);
  });

  it('accepts same-site posts and refuses other sites', () => {
    const mk = (origin?: string) => new Request('http://localhost:3000/api/auth/login', { method: 'POST', headers: origin ? { origin } : {} });
    expect(sameOrigin(mk('http://localhost:3000'))).toBe(true);
    expect(sameOrigin(mk())).toBe(true);
    expect(sameOrigin(mk('https://evil.example'))).toBe(false);
  });
});

describe('authentication mode', () => {
  it('uses NestJS by default in production and limits the test demo to loopback', () => {
    const request = (host: string) => new Request('http://localhost:3000/api/auth/login', { headers: { host } });
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('AUTH_MODE', '');
    try {
      expect(demoAuthEnabled(request('localhost:3000'))).toBe(false);
      vi.stubEnv('AUTH_MODE', 'test-demo');
      expect(demoAuthEnabled(request('localhost:3000'))).toBe(true);
      expect(demoAuthEnabled(request('example.invalid'))).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe('maskEmail', () => {
  it('hides the middle of the name', () => {
    expect(maskEmail('dawit@cbe.com.et')).toBe('d•••t@cbe.com.et');
    expect(maskEmail('a@cbe.com.et')).toBe('a•@cbe.com.et');
  });
  it('never echoes a broken address', () => {
    expect(maskEmail('bad')).toBe('your email');
  });
});

describe('sign-in lockout', () => {
  it(`locks after ${MAX_ATTEMPTS} wrong tries and unlocks on success`, () => {
    const id = `unit-${Math.random()}`;
    for (let i = 1; i < MAX_ATTEMPTS; i++) expect(recordFailure(id)).toBe(MAX_ATTEMPTS - i);
    expect(lockedFor(id)).toBe(0);
    expect(recordFailure(id)).toBe(0);
    expect(lockedFor(id)).toBeGreaterThan(0);
    clearFailures(id);
    expect(lockedFor(id)).toBe(0);
  });
});
