import { expect, test } from '@playwright/test';
import { watchErrors } from './helpers';

/* Every page in the app. Each must load without a server error, without
   the "This page didn’t load" screen, and without errors in the browser
   console (hydration mismatches, blocked scripts, React errors). */
export const ROUTES = [
  '/overview',
  '/employee',
  '/employee/departments',
  '/employee/organization',
  '/employee/new',
  '/employee/profile',
  '/employee/profile/details',
  '/employee/profile/pay',
  '/employee/profile/documents',
  '/employee/profile/activity',
  '/leave',
  '/leave/requests',
  '/leave/balances',
  '/leave/calendar',
  '/leave/records',
  '/report',
  '/report/custom',
  '/report/schedules',
  '/report/exports',
  '/payroll',
  '/payroll/run',
  '/payroll/run/register',
  '/payroll/run/variance',
  '/payroll/run/verification',
  '/payroll/run/approvals',
  '/payroll/run/outputs',
  '/payroll/inputs',
  '/payroll/inputs/overtime',
  '/payroll/inputs/recurring',
  '/payroll/inputs/arrears',
  '/payroll/inputs/unpaid-leave',
  '/payroll/inputs/settlements',
  '/payroll/statutory',
  '/payroll/statutory/nsif',
  '/payroll/payslips',
  '/payroll/fx',
  '/administration',
  '/administration/access',
  '/administration/access/roles',
  '/administration/workflows',
  '/administration/workflows/reviews',
  '/administration/parameters',
  '/administration/parameters/tax',
  '/administration/parameters/social',
  '/administration/parameters/allowances',
  '/administration/parameters/overtime',
  '/administration/parameters/holidays',
  '/administration/parameters/fx',
  '/administration/organisation',
  '/administration/system',
  '/administration/system/security',
  '/administration/system/templates',
  '/administration/system/backup',
  '/settings',
  '/settings/profile',
  '/settings/profile/requests',
  '/settings/profile/review',
  '/settings/preferences',
  '/settings/notifications',
  '/settings/security',
  '/settings/security/sessions',
  '/settings/security/activity',
  '/notifications',
  '/notifications/unread',
  '/notifications/action',
  '/notifications/archived',
  '/support',
  '/support/requests',
];

test.describe('every page loads cleanly', () => {
  for (const route of ROUTES) {
    test(route, async ({ page }) => {
      const errors = watchErrors(page);
      const res = await page.goto(route);
      expect(res?.status(), 'HTTP status').toBeLessThan(400);
      await expect(page).toHaveURL(new RegExp(`${route.replace(/\//g, '\\/')}(\\?|$)`));
      await expect(page.locator('main')).toBeVisible();
      await expect(page.locator('h1').first()).toBeVisible();
      await expect(page.getByText('This page didn’t load')).toHaveCount(0);
      await page.waitForLoadState('networkidle');
      expect(errors, 'browser errors').toEqual([]);
    });
  }
});

test.describe('edge cases', () => {
  test('/ goes to the overview', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/overview$/);
  });

  test('an unknown page shows the 404 screen with status 404', async ({ page }) => {
    const res = await page.goto('/does-not-exist');
    expect(res?.status()).toBe(404);
    await expect(page.getByText(/find that page/i)).toBeVisible();
  });

  test('an unknown nested page shows the 404 screen', async ({ page }) => {
    const res = await page.goto('/payroll/does-not-exist');
    expect(res?.status()).toBe(404);
  });

  test('old employee links redirect to the profile', async ({ page }) => {
    await page.goto('/employee/emp-001');
    await expect(page).toHaveURL(/\/employee\/profile$/);
  });

  test('a signed-in visitor opening /login goes to the app', async ({ page }) => {
    await page.goto('/login');
    await expect(page).toHaveURL(/\/overview$/);
  });

  test('a notification link that names a missing notice does not crash', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/notifications?open=N-9999');
    await expect(page.locator('main')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('a support link that names a missing request does not crash', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/support/requests?open=SR-9999');
    await expect(page.locator('main')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('security headers', () => {
  test('pages send the protective headers', async ({ request }) => {
    const res = await request.get('/login');
    const h = res.headers();
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['content-security-policy']).toContain("object-src 'none'");
    expect(h['content-security-policy']).not.toContain('unsafe-eval');
    expect(h['cache-control']).toContain('no-store');
    expect(h['x-powered-by']).toBeUndefined();
  });

  test('signed-in pages are never cached', async ({ page }) => {
    const res = await page.goto('/payroll/payslips');
    expect(res?.headers()['cache-control']).toContain('no-store');
  });

  test('the sign-in API is not cached', async ({ request }) => {
    const res = await request.post('/api/auth/login', { data: {} });
    expect(res.status()).toBe(401);
    expect(res.headers()['cache-control']).toContain('no-store');
  });
});
