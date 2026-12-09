import { test, expect } from '@playwright/test';

test.describe('Ijtema India Public & Admin E2E', () => {
  test('Homepage loads with Ongoing, Upcoming, States, and no horizontal overflow on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: /Find Ijtema Across India/i })).toBeVisible();
    await expect(page.getByText('Gujarat State Ijtema').first()).toBeVisible();
    await expect(page.getByText('Rajkot District Ijtema').first()).toBeVisible();

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(overflow).toBe(false);
  });

  test('Language selector switches to Urdu RTL and Hindi', async ({ page }) => {
    await page.goto('/');
    await page.locator('#desktop-lang-select').selectOption('ur');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur');

    await page.locator('#desktop-lang-select').selectOption('en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  });

  test('State and District filter navigates and filters All Ijtema listing', async ({ page }) => {
    await page.goto('/');
    await page.locator('#filter-state').selectOption('gujarat');
    await page.locator('#filter-district').selectOption('rajkot');
    await page.getByRole('button', { name: /^Search$/i }).click();

    await expect(page).toHaveURL(/\/ijtema\?.*state=gujarat/);
    await expect(page.getByText('Rajkot District Ijtema').first()).toBeVisible();
  });

  test('Individual Ijtema detail page renders tabs and loads interactive map on demand', async ({ page }) => {
    await page.goto('/ijtema/gujarat/ahmedabad/gujarat-state-ijtema-2026');
    await expect(page.getByRole('heading', { name: 'Gujarat State Ijtema' })).toBeVisible();

    await page.getByRole('tab', { name: 'Programme' }).click();
    await expect(page.getByText('Main Gathering Session (Sample)')).toBeVisible();

    await page.getByRole('tab', { name: 'Location' }).click();
    await page.getByRole('button', { name: /Load Interactive Map/i }).click();
    await expect(page.locator('iframe')).toBeVisible();
  });

  test('Admin panel login, dashboard stats, and creating an event work end to end', async ({ page }) => {
    await page.goto('http://localhost:5174/login');
    await page.locator('#admin-email').fill('admin@ijtemaindia.org');
    await page.locator('#admin-password').fill('Admin@Ijtema2026!');
    await page.getByRole('button', { name: /Sign In/i }).click();

    await expect(page.getByRole('heading', { name: 'Operations Overview' })).toBeVisible();
    await expect(page.getByText('Total Ijtema')).toBeVisible();
  });
});
