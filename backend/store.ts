import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
export const newToken = () => randomBytes(32).toString('base64url');
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export const validToken = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
export const emailAddress = (value: unknown) => {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
};
export const validPassword = (value: unknown): value is string =>
  typeof value === 'string' && value.length >= 12 && value.length <= 128;

export async function hashPassword(password: string, salt = newToken()) {
  const key = await derive(password, salt, 64) as Buffer;
  return salt + ':' + key.toString('hex');
}

export async function matchesPassword(password: string, hash?: string) {
  const stored = hash ?? 'placeholder:' + '00'.repeat(64);
  const candidate = await hashPassword(password, stored.split(':')[0]);
  return timingSafeEqual(Buffer.from(stored), Buffer.from(candidate));
}

export function openDatabase() {
  const configured = process.env.AUTH_DB_PATH ?? '.backend-data/auth.sqlite';
  const path = configured === ':memory:' ? configured : resolve(configured);
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      email TEXT PRIMARY KEY,
      password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS credentials (
      token_hash TEXT PRIMARY KEY,
      email TEXT NOT NULL REFERENCES users(email) ON DELETE CASCADE,
      purpose TEXT NOT NULL CHECK(purpose IN ('verify', 'reset', 'session')),
      expires INTEGER NOT NULL,
      code_hash TEXT,
      failures INTEGER NOT NULL DEFAULT 0,
      remember INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS credentials_expiry ON credentials(expires);
    CREATE INDEX IF NOT EXISTS credentials_owner ON credentials(email, purpose);
    CREATE TABLE IF NOT EXISTS auth_attempts (
      bucket TEXT PRIMARY KEY,
      attempts INTEGER NOT NULL,
      expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS auth_attempts_expiry ON auth_attempts(expires);
  `);
  return db;
}
