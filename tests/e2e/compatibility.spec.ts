import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] }, reducedMotion: 'reduce' });

test('mobile sign-in stays usable with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto('/login');
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole('heading', { name: 'Login to your account' })).toBeVisible();
  await expect(page.locator('form')).toHaveAttribute('method', 'post');
  await expect(page.getByRole('link', { name: 'Forgot password?' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
