const { test, expect } = require('@playwright/test');
test('temperature selector requests and displays Fahrenheit', async ({ page }) => {
  await page.goto('/'); await page.getByLabel('City name').fill('New Delhi');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.locator('#temperature')).toHaveText('21°C');
  await expect(page.locator('#gusts')).toHaveText('Wind gusts: 20 km/h');
  await page.getByLabel('Temperature unit').selectOption('fahrenheit');
  await expect(page.locator('#temperature')).toHaveText('70°F');
  await expect(page.locator('#forecast')).toContainText('°F');
  await expect(page.locator('#forecast')).not.toContainText('°C');
});
test('unavailable gusts show a readable fallback', async ({ page }) => {
  await page.route('**/api/current?*', async route => {
    const response = await route.fetch(); const body = await response.json();
    body.windGust = null; await route.fulfill({ response, json: body });
  });
  await page.goto('/'); await page.getByLabel('City name').fill('New Delhi');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.locator('#gusts')).toHaveText('Wind gusts unavailable');
});
