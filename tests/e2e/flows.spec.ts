import { expect, test } from '@playwright/test';

/* Click-throughs of the main jobs in each module, including the checks
   that should stop a bad entry. */
test.describe('notifications', () => {
  test('Mark all read clears the bell count', async ({ page }) => {
    await page.goto('/support');
    const bell = page.getByRole('button', { name: /^Notifications, \d+ unread$/ });
    await expect(bell).toBeVisible();
    await bell.click();
    await page.getByRole('dialog', { name: 'Latest notifications' }).getByRole('button', { name: 'Mark all read' }).click();
    await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toBeVisible();
  });

  test('the Archived tab only lists archived notices', async ({ page }) => {
    await page.goto('/notifications/archived');
    const archive = page.getByRole('table', { name: 'Archived notifications' });
    await expect(archive.getByText('Password expires soon', { exact: true })).toBeVisible();
    await expect(archive.getByText('Leave balance reminder', { exact: true })).toHaveCount(0);
  });
});

test.describe('support', () => {
  test('an empty request is refused, a complete one is sent', async ({ page }) => {
    await page.goto('/support');
    await page.locator('main header').getByRole('button', { name: 'New request', exact: true }).click();
    const drawer = page.getByRole('dialog', { name: 'New support request' });
    await expect(drawer).toBeVisible();

    await drawer.getByRole('button', { name: 'Send request' }).click();
    await expect(drawer.getByText('Choose a topic')).toBeVisible();
    await expect(drawer.getByText('Add a short subject')).toBeVisible();

    await drawer.getByLabel('Topic').selectOption('Leave');
    await drawer.getByLabel('Subject').fill('Calendar shows a public holiday twice');
    await drawer.getByLabel('What happened?').fill('The leave calendar lists 9 July twice in the holiday column.');
    await drawer.getByRole('button', { name: 'Send request' }).click();

    await expect(page).toHaveURL(/\/support\/requests/);
    await expect(page.getByRole('status').filter({ hasText: 'sent to HR operations' })).toBeVisible();
  });

  test('a file that is not PNG, JPEG or PDF is refused', async ({ page }) => {
    await page.goto('/support');
    await page.locator('main header').getByRole('button', { name: 'New request', exact: true }).click();
    const drawer = page.getByRole('dialog', { name: 'New support request' });
    await drawer.locator('input[type="file"]').setInputFiles({ name: 'invoice.pdf.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('MZ') });
    await expect(drawer.getByText('Use a PNG, JPEG or PDF file.')).toBeVisible();
  });
});

test.describe('header search', () => {
  test('the Search button jumps to the page search box', async ({ page }) => {
    await page.goto('/notifications');
    await page.getByRole('button', { name: 'Search this page' }).click();
    await expect(page.locator('main input[type="search"]').first()).toBeFocused();
  });
});

test.describe('add employee', () => {
  test('Continue with empty fields lists what to fix', async ({ page }) => {
    await page.goto('/employee/new');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('alert').filter({ hasText: /Fix the \d+ highlighted fields/ })).toBeVisible();
  });

  test('a badly formatted staff ID is caught', async ({ page }) => {
    await page.goto('/employee/new');
    await page.locator('#field-subsidiary').selectOption('CBE South Sudan');
    await page.locator('#field-branch').selectOption('Juba Head Office');
    await page.locator('#field-staffId').fill('12345');
    await page.locator('#field-firstName').fill('Achol');
    await page.locator('#field-surname').fill('Deng');
    await page.locator('#field-sex').selectOption('Female');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Use the format EMP-015')).toBeVisible();

    await page.locator('#field-staffId').fill('EMP-150');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: /Employment Information/ })).toBeVisible();
  });
});

test.describe('preferences', () => {
  test('a hand-edited saved preference falls back instead of breaking pages', async ({ page }) => {
    await page.goto('/settings/preferences');
    await page.evaluate(() => localStorage.setItem('cbe.preferences', '{"density":"<script>","rowsPerPage":1e9,"dateFormat":42}'));
    await page.reload();
    await expect(page.locator('main')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.dataset.density)).toBe('standard');
  });

  test('broken JSON in storage does not break the app', async ({ page }) => {
    await page.goto('/overview');
    await page.evaluate(() => localStorage.setItem('cbe.preferences', '{not json'));
    await page.reload();
    await expect(page.locator('h1').first()).toBeVisible();
  });
});

test.describe('sidebar', () => {
  test('collapsing is remembered', async ({ page }) => {
    await page.goto('/overview');
    await page.getByRole('button', { name: /collapse sidebar/i }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
  });

  test('every main link opens its module', async ({ page }) => {
    await page.goto('/overview');
    for (const [label, path] of [
      ['Employee', '/employee'],
      ['Leave', '/leave'],
      ['Report', '/report'],
      ['Payroll', '/payroll'],
      ['Administration', '/administration'],
      ['Support', '/support'],
    ]) {
      await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: label }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    }
  });
});
