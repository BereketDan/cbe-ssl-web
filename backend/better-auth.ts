import { randomUUID } from 'node:crypto';
import type { Database } from 'better-sqlite3';
import { betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { hashPassword, verifyPassword } from 'better-auth/crypto';
import { REMEMBER_DAYS } from '../lib/session-policy';
import { matchesPassword } from './store';

export function createBetterAuth(database: Database) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (process.env.NODE_ENV === 'production' && (!secret || secret.length < 32)) {
    throw new Error('Set BETTER_AUTH_SECRET to at least 32 characters.');
  }

  return betterAuth({
    appName: 'CBE SSL',
    baseURL: process.env.AUTH_WEB_ORIGIN ?? 'http://localhost:3000',
    secret: secret || 'cbe-ssl-local-development-auth-secret-only',
    database,
    emailAndPassword: {
      enabled: true,
      autoSignIn: false,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      password: {
        hash: hashPassword,
        verify: ({ hash, password }) => hash.startsWith('legacy:')
          ? matchesPassword(password, hash.slice('legacy:'.length))
          : verifyPassword({ hash, password }),
      },
    },
    session: { expiresIn: REMEMBER_DAYS * 86400, disableSessionRefresh: true },
  });
}

export async function migrateBetterAuth(db: Database, auth: ReturnType<typeof createBetterAuth>) {
  const { runMigrations } = await getMigrations(auth.options);
  await runMigrations();

  // Existing accounts keep their password. The legacy table also anchors pending
  // verification and reset records. Empty hashes mark Better Auth-managed rows.
  db.exec('BEGIN IMMEDIATE');
  try {
    const legacy = db.prepare(`
      SELECT users.email, users.password_hash FROM users
      WHERE users.password_hash <> '' AND NOT EXISTS (
        SELECT 1 FROM "user" WHERE "user".email = users.email
      )
    `).all() as { email: string; password_hash: string }[];
    const insertUser = db.prepare(`
      INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt)
      VALUES (?, ?, ?, 0, ?, ?)
    `);
    const insertAccount = db.prepare(`
      INSERT INTO account (id, accountId, providerId, userId, password, createdAt, updatedAt)
      VALUES (?, ?, 'credential', ?, ?, ?, ?)
    `);
    for (const user of legacy) {
      const id = randomUUID();
      const now = new Date().toISOString();
      insertUser.run(id, user.email, user.email, now, now);
      insertAccount.run(randomUUID(), id, id, 'legacy:' + user.password_hash, now, now);
    }
    db.exec("UPDATE users SET password_hash = '' WHERE email IN (SELECT email FROM \"user\") AND password_hash <> ''");
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
