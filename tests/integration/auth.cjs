const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');

const backend = 'http://127.0.0.1:3197';
const frontend = 'http://127.0.0.1:3196';
const email = 'auth-integration@example.invalid';
const password = 'integration-only-password';

async function ready(url) {
  for (let attempt = 0; attempt < 80; attempt++) {
    if (await fetch(url, { signal: AbortSignal.timeout(1000) }).then((res) => res.ok).catch(() => false)) return;
    await wait(250);
  }
  throw new Error(`Server did not become ready at ${url}`);
}

async function stop(process) {
  if (process.exitCode !== null || process.signalCode !== null) return;
  const exited = once(process, 'exit');
  process.kill();
  await exited;
}

async function main() {
  const folder = mkdtempSync(join(tmpdir(), 'cbe-production-auth-'));
  const authEnvironment = { ...process.env, NODE_ENV: 'test', AUTH_PORT: '3197', AUTH_WEB_ORIGIN: frontend,
    AUTH_DB_PATH: join(folder, 'auth.sqlite'), AUTH_SMTP_URL: '', AUTH_INTERNAL_KEY: '', AUTH_TEST_CODE: '' };
  const servers = [];
  let mail = '';
  const start = (args, env, captureMail = false) => {
    const server = spawn(process.execPath, args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
    server.stdout.on('data', (data) => { if (captureMail) mail += data.toString(); });
    server.stderr.on('data', (data) => process.stderr.write(data));
    servers.push(server);
  };
  const post = (action, data, cookie, origin = frontend) => fetch(`${frontend}/api/auth/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin, ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(data),
  });
  const cookie = (response, name) => {
    const line = response.headers.getSetCookie().find((header) => header.startsWith(`${name}=`));
    assert.ok(line, `Missing ${name} cookie`);
    assert.match(line, /; HttpOnly/i);
    assert.match(line, /; Secure/i);
    return line.split(';')[0];
  };
  try {
    execFileSync(process.execPath, ['.backend-dist/backend/create-user.js', email], {
      env: { ...authEnvironment, AUTH_NEW_USER_PASSWORD: password }, stdio: 'pipe',
    });
    start(['.backend-dist/backend/main.js'], authEnvironment, true);
    await ready(`${backend}/health`);
    start(['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3196'], {
      ...process.env, NODE_ENV: 'production', AUTH_MODE: '', AUTH_BACKEND_URL: backend, AUTH_INTERNAL_KEY: '',
    });
    await ready(`${frontend}/api/health`);
    assert.equal((await post('login', { email, password }, undefined, 'https://other.example.invalid')).status, 403);
    assert.equal((await post('login', { email: 'unknown@example.invalid', password })).status, 401);
    const login = await post('login', { email, password });
    assert.equal(login.status, 200);
    const pending = cookie(login, 'cbe_pending');
    let code;
    for (let attempt = 0; attempt < 20 && !code; attempt++) {
      code = mail.match(/Verification code: (\d{4})/)?.[1];
      if (!code) await wait(100);
    }
    assert.ok(code, 'NestJS did not issue a code');
    assert.equal((await fetch(`${frontend}/api/session`, { headers: { Cookie: pending } })).status, 401);
    const verification = await post('verify', { code }, pending);
    assert.equal(verification.status, 200);
    const session = cookie(verification, 'cbe_session');
    const active = await fetch(`${frontend}/api/session`, { headers: { Cookie: session } });
    assert.equal((await active.json()).user.email, email);
    assert.equal((await fetch(`${frontend}/overview`, { headers: { Cookie: session }, redirect: 'manual' })).status, 200);
    assert.equal((await post('logout', {}, session)).status, 200);
    assert.equal((await fetch(`${frontend}/api/session`, { headers: { Cookie: session } })).status, 401);

    assert.equal((await post('forgot-password', { email })).status, 200);
    let resetToken;
    for (let attempt = 0; attempt < 20 && !resetToken; attempt++) {
      resetToken = mail.match(/forgot-password\?token=([A-Za-z0-9_-]{43})/)?.[1];
      if (!resetToken) await wait(100);
    }
    assert.ok(resetToken, 'NestJS did not issue a reset link');
    assert.equal((await fetch(`${frontend}/forgot-password?token=${resetToken}`)).status, 200);
    const newPassword = 'integration-updated-password';
    assert.equal((await post('reset-password', { token: resetToken, password: newPassword })).status, 200);
    assert.equal((await post('reset-password', { token: resetToken, password })).status, 401);
    assert.equal((await post('login', { email, password })).status, 401);
    assert.equal((await post('login', { email, password: newPassword })).status, 200);
    console.log('Production frontend and NestJS passed authentication, CSRF, verification, logout and single-use password reset checks.');
  } finally {
    await Promise.all(servers.map(stop));
    rmSync(folder, { recursive: true, force: true });
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
