import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { PENDING_MINUTES, REMEMBER_DAYS, SESSION_HOURS } from '../lib/session-policy';
import { AuthMail } from './auth-mail';
import { createBetterAuth, migrateBetterAuth } from './better-auth';
import { digest, emailAddress, newToken, openDatabase, validPassword, validToken } from './store';

type Purpose = 'verify' | 'reset' | 'session';
type Credential = { email: string; code_hash: string | null; failures: number; remember: number };
type Body = Record<string, unknown>;

function verificationCode() {
  return process.env.NODE_ENV === 'test' && process.env.AUTH_TEST_CODE === '2468'
    ? '2468' : String(randomInt(10_000)).padStart(4, '0');
}

@Injectable()
export class AuthService implements OnModuleInit, OnModuleDestroy {
  private readonly db = openDatabase();
  private readonly auth = createBetterAuth(this.db);

  constructor(private readonly mail: AuthMail) {}

  onModuleInit() {
    return migrateBetterAuth(this.db, this.auth);
  }

  onModuleDestroy() {
    this.db.close();
  }

  private account(email: string) {
    return this.db.prepare(`
      SELECT account.userId, account.password FROM account
      JOIN "user" ON "user".id = account.userId
      WHERE "user".email = ? AND account.providerId = 'credential'
    `).get(email) as { userId: string; password: string } | undefined;
  }

  private ensureChallengeOwner(email: string) {
    this.db.prepare("INSERT INTO users VALUES (?, '') ON CONFLICT(email) DO NOTHING").run(email);
  }

  private credential(token: unknown, purpose: Purpose) {
    if (!validToken(token)) return undefined;
    return this.db.prepare('SELECT email, code_hash, failures, remember FROM credentials WHERE token_hash = ? AND purpose = ? AND expires > ?')
      .get(digest(token), purpose, Date.now()) as Credential | undefined;
  }

  private issue(email: string, purpose: Purpose, seconds: number, code?: string, remember = false) {
    const token = newToken();
    this.db.prepare('DELETE FROM credentials WHERE expires <= ?').run(Date.now());
    this.db.prepare('INSERT INTO credentials (token_hash, email, purpose, expires, code_hash, remember) VALUES (?, ?, ?, ?, ?, ?)')
      .run(digest(token), email, purpose, Date.now() + seconds * 1000, code ? digest(token + code) : null, +remember);
    return token;
  }

  private revoke(token: unknown, purpose: Purpose) {
    if (validToken(token)) this.db.prepare('DELETE FROM credentials WHERE token_hash = ? AND purpose = ?').run(digest(token), purpose);
  }

  private attempts(bucket: string, limit: number) {
    const now = Date.now();
    const result = this.db.prepare('SELECT attempts, expires FROM auth_attempts WHERE bucket = ? AND expires > ?')
      .get(bucket, now) as { attempts: number; expires: number } | undefined;
    return result && result.attempts >= limit ? Math.ceil((result.expires - now) / 1000) : 0;
  }

  private recordAttempt(bucket: string, seconds = 60) {
    this.db.prepare('DELETE FROM auth_attempts WHERE expires <= ?').run(Date.now());
    const row = this.db.prepare(`
      INSERT INTO auth_attempts VALUES (?, 1, ?)
      ON CONFLICT(bucket) DO UPDATE SET attempts = attempts + 1
      RETURNING attempts
    `).get(bucket, Date.now() + seconds * 1000) as { attempts: number };
    return row.attempts;
  }

  private atomic<T>(work: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  async login(body: Body) {
    const email = emailAddress(body.email);
    const password = body.password;
    if (!email || typeof password !== 'string' || password.length > 128) return { status: 401, error: 'invalid' };
    const bucket = 'login:' + email;
    const retryAfter = this.attempts(bucket, 5);
    if (retryAfter) return { status: 429, error: 'locked', retryAfter };
    const account = this.account(email);
    const context = await this.auth.$context;
    const matches = account
      ? await context.password.verify({ password, hash: account.password })
      : (await context.password.hash(password), false);
    const result = this.atomic(() => {
      const wait = this.attempts(bucket, 5);
      if (wait) return { status: 429, error: 'locked', retryAfter: wait };
      if (!account || !matches || this.account(email)?.password !== account.password) {
        const attemptsLeft = 5 - this.recordAttempt(bucket);
        return attemptsLeft > 0
          ? { status: 401, error: 'invalid', attemptsLeft }
          : { status: 429, error: 'locked', retryAfter: this.attempts(bucket, 5) };
      }

      if (this.attempts('code:' + email, 5)) {
        return { status: 429, error: 'locked', retryAfter: this.attempts('code:' + email, 5) };
      }
      this.recordAttempt('code:' + email);
      this.db.prepare('DELETE FROM auth_attempts WHERE bucket = ?').run(bucket);
      const code = verificationCode();
      this.ensureChallengeOwner(email);
      this.db.prepare("DELETE FROM credentials WHERE email = ? AND purpose = 'verify'").run(email);
      const token = this.issue(email, 'verify', PENDING_MINUTES * 60, code, body.remember === true);
      this.recordAttempt('resend:' + digest(token), 30);
      return { status: 200, token, code };
    });

    if (!result.token || !result.code) return result;
    try {
      await this.mail.code(email, result.code);
    } catch {
      this.revoke(result.token, 'verify');
      console.error('Could not send sign-in verification email.');
      return { status: 503, error: 'network' };
    }
    return { status: 200, token: result.token };
  }

  async resend({ token }: Body) {
    if (!validToken(token)) return { status: 401, error: 'expired' };
    const tokenHash = digest(token);
    const reservation = this.atomic(() => {
      const pending = this.credential(token, 'verify');
      if (!pending) return { status: 401, error: 'expired' };
      const bucket = 'resend:' + tokenHash;
      const retryAfter = this.attempts(bucket, 1);
      if (retryAfter) return { status: 429, error: 'locked', retryAfter };
      this.recordAttempt(bucket, 30);
      return { status: 200, pending };
    });
    if (!reservation.pending) return reservation;

    const code = verificationCode();
    try {
      await this.mail.code(reservation.pending.email, code);
    } catch {
      console.error('Could not resend sign-in verification email.');
      return { status: 503, error: 'network' };
    }
    const update = this.db.prepare('UPDATE credentials SET code_hash = ? WHERE token_hash = ? AND code_hash = ? AND expires > ?')
      .run(digest(token + code), tokenHash, reservation.pending.code_hash, Date.now());
    return update.changes ? { status: 200 } : { status: 401, error: 'expired' };
  }

  async verify({ token, code }: Body) {
    const result = this.atomic(() => {
      const pending = this.credential(token, 'verify');
      if (!pending || !validToken(token)) return { status: 401, error: 'expired' };
      if (typeof code !== 'string' || !/^\d{4}$/.test(code) || digest(token + code) !== pending.code_hash) {
        const attemptsLeft = 4 - pending.failures;
        if (attemptsLeft <= 0) {
          this.revoke(token, 'verify');
          return { status: 429, error: 'locked' };
        }
        this.db.prepare('UPDATE credentials SET failures = failures + 1 WHERE token_hash = ?').run(digest(token));
        return { status: 401, error: 'invalid', attemptsLeft };
      }
      this.revoke(token, 'verify');
      const account = this.account(pending.email);
      if (!account) return { status: 401, error: 'expired' };
      const remember = pending.remember === 1;
      const maxAge = remember ? REMEMBER_DAYS * 86400 : SESSION_HOURS * 3600;
      return { status: 200, account, email: pending.email, remember, maxAge };
    });
    if (!result.account) return result;
    const { internalAdapter } = await this.auth.$context;
    const session = await internalAdapter.createSession(result.account.userId, !result.remember, {
      expiresAt: new Date(Date.now() + result.maxAge * 1000),
    }, true);
    if (this.account(result.email)?.password !== result.account.password) {
      await internalAdapter.deleteSession(session.token);
      return { status: 401, error: 'expired' };
    }
    return { status: 200, token: session.token, remember: result.remember, maxAge: result.maxAge };
  }

  async lookup(token: unknown, purpose: 'session' | 'verify') {
    if (purpose === 'verify') return this.credential(token, 'verify')?.email;
    return (await this.sessionUser(token))?.email;
  }

  async sessionUser(token: unknown) {
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{32,128}$/.test(token)) return undefined;
    const { internalAdapter } = await this.auth.$context;
    const current = await internalAdapter.findSession(token);
    return current && current.session.expiresAt.getTime() > Date.now() ? current.user : undefined;
  }

  async logout({ token, pending }: Body) {
    if (typeof token === 'string' && /^[A-Za-z0-9_-]{32,128}$/.test(token)) {
      const { internalAdapter } = await this.auth.$context;
      await internalAdapter.deleteSession(token);
    }
    this.revoke(pending, 'verify');
    return { status: 200 };
  }

  async forgot({ email: value }: Body) {
    const email = emailAddress(value);
    if (!email) return { status: 400, error: 'invalid' };
    const token = this.atomic(() => {
      const bucket = 'reset:' + email;
      if (this.attempts(bucket, 1)) return undefined;
      this.recordAttempt(bucket);
      if (!this.account(email)) return undefined;
      this.ensureChallengeOwner(email);
      // Keep a previously delivered link usable if delivery of a new one fails.
      return this.issue(email, 'reset', 1800);
    });
    if (token) {
      void this.mail.reset(email, token).catch(() => {
        this.revoke(token, 'reset');
        console.error('Could not send password reset email.');
      });
    }
    return { status: 200 };
  }

  async reset({ token, password }: Body) {
    if (!validPassword(password)) return { status: 400, error: 'invalid' };
    if (!this.credential(token, 'reset')) return { status: 401, error: 'expired' };
    const { password: credentials } = await this.auth.$context;
    const hash = await credentials.hash(password);
    return this.atomic(() => {
      const reset = this.credential(token, 'reset');
      if (!reset) return { status: 401, error: 'expired' };
      const account = this.account(reset.email);
      if (!account) return { status: 401, error: 'expired' };
      this.db.prepare("UPDATE account SET password = ?, updatedAt = ? WHERE userId = ? AND providerId = 'credential'")
        .run(hash, new Date().toISOString(), account.userId);
      this.db.prepare('DELETE FROM session WHERE userId = ?').run(account.userId);
      this.db.prepare('DELETE FROM credentials WHERE email = ?').run(reset.email);
      this.db.prepare('DELETE FROM auth_attempts WHERE bucket IN (?, ?, ?)')
        .run('login:' + reset.email, 'code:' + reset.email, 'reset:' + reset.email);
      return { status: 200 };
    });
  }
}
