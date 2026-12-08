import { expect, test } from '@playwright/test';

test('opens once, exits without a browser popup and dismisses notifications after six seconds', async ({ page }) => {
  let browserDialogs = 0;
  page.on('dialog', async dialog => { browserDialogs++; await dialog.dismiss(); });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your resumes', exact: true })).toBeVisible();
  await expect(page.locator('#ddg-boot')).toHaveCount(0);
  await page.getByRole('button', { name: 'Exit local workspace', exact: true }).click();
  const toast = page.locator('.studio-toast');
  await expect(toast).toHaveText(/Local workspace closed/);
  await toast.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect(toast).toHaveCount(0);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByLabel('Full name', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Confirm password', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Open local workspace' }).click();
  await page.getByRole('button', { name: 'Exit local workspace', exact: true }).click();
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCount(0, { timeout: 8000 });
  expect(browserDialogs).toBe(0);
});
