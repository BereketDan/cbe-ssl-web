import { expect, test } from '@playwright/test';
import { signIn, submitPassword, typeCode, uniqueEmail } from './helpers';

/* These start signed out. */
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('sign-in', () => {
  test('a signed-out visitor is sent to sign in, then back to the page they asked for', async ({ page }) => {
    await page.goto('/payroll/fx');
    await expect(page).toHaveURL(/\/login\?next=%2Fpayroll%2Ffx/);
    await submitPassword(page, uniqueEmail('next'), 'correct-horse-1');
    await expect(page).toHaveURL(/\/verify\?next=/);
    await typeCode(page, '2468');
    await expect(page).toHaveURL(/\/payroll\/fx$/);
  });

  test('the code screen shows a masked email', async ({ page }) => {
    await page.goto('/login');
    await submitPassword(page, `dawit${Date.now()}@cbe.com.et`, 'correct-horse-1');
    await expect(page.getByText(/^d•+\d@cbe\.com\.et$/)).toBeVisible();
  });

  test('a short password is refused', async ({ page }) => {
    await page.goto('/login');
    await submitPassword(page, uniqueEmail('short'), 'short');
    await expect(page.getByText('incorrect email or password.')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('five wrong passwords lock the form', async ({ page }) => {
    const email = uniqueEmail('lock');
    await page.goto('/login');
    for (let i = 0; i < 5; i++) {
      await Promise.all([page.waitForResponse('**/api/auth/login'), submitPassword(page, email, 'short')]);
    }
    await expect(page.getByText('Too many attempts')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Locked/ })).toBeDisabled();
  });

  test('a wrong code says how many tries are left', async ({ page }) => {
    await page.goto('/login');
    await submitPassword(page, uniqueEmail('code'), 'correct-horse-1');
    await typeCode(page, '1111');
    await expect(page.getByRole('alert').filter({ hasText: /tries left/ })).toBeVisible();
    await expect(page).toHaveURL(/\/verify/);
  });

  test('/verify without the password step goes back to sign in', async ({ page }) => {
    await page.goto('/verify');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('?next= cannot send you to another website', async ({ page }) => {
    await signIn(page, { next: '//evil.example/steal' });
    await expect(page).toHaveURL(/localhost:3100\/overview$/);
  });

  test('a forged session cookie is rejected', async ({ page, context }) => {
    await context.addCookies([{ name: 'cbe_session', value: 'eyJlbWFpbCI6ImFkbWluQGNiZS5jb20uZXQiLCJleHAiOjk5OTk5OTk5OTk5OTl9.forged', url: 'http://localhost:3100' }]);
    await page.goto('/administration');
    await expect(page).toHaveURL(/\/login\?.*reason=expired/);
    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === 'cbe_session')).toBeUndefined();
  });

  test('sign-in cookies are HttpOnly and SameSite', async ({ page, context }) => {
    await signIn(page);
    await expect(page).toHaveURL(/\/overview$/);
    const session = (await context.cookies()).find((c) => c.name === 'cbe_session');
    expect(session?.httpOnly).toBe(true);
    expect(session?.sameSite).toBe('Lax');
    expect(await page.evaluate(() => document.cookie)).not.toContain('cbe_session');
  });

  test('the sign-in API refuses posts from other websites', async ({ request }) => {
    const res = await request.post('/api/auth/login', {
      headers: { origin: 'https://evil.example' },
      data: { email: 'x@cbe.com.et', password: 'correct-horse-1' },
    });
    expect(res.status()).toBe(403);
  });

  test('forgot password gives the same answer for any address', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    await page.locator('input[name="email"]').fill('nobody@example.com');
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  });
});

test.describe('signing out', () => {
  test('Sign out ends the session and the back button does not show the page', async ({ page }) => {
    await signIn(page);
    await expect(page).toHaveURL(/\/overview$/);
    await page.getByRole('button', { name: 'Sign out' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Sign out of CBE SSL?' });
    await dialog.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/login/);
  });

  test('15 minutes idle shows a warning, then signs you out', async ({ page }) => {
    await page.clock.install();
    await signIn(page);
    await expect(page).toHaveURL(/\/overview$/);

    await page.clock.fastForward('14:05');
    const warning = page.getByRole('dialog', { name: 'Are you still there?' });
    await expect(warning).toBeVisible();
    await warning.getByRole('button', { name: 'Stay signed in' }).click();
    await expect(warning).toBeHidden();

    await page.clock.fastForward('15:30');
    await expect(page).toHaveURL(/\/login\?reason=expired/);
  });
});
