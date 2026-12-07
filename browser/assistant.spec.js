const { test, expect } = require('@playwright/test');
test('Gemini form sends selected city and clears stale advice', async ({ page }) => {
  await page.route('**/api/assistant', async route => {
    const body = route.request().postDataJSON(); expect(body.city).toBe('New Delhi'); expect(body.units).toBe('celsius');
    await route.fulfill({ json: { answer: 'Wear a light layer.', model: 'mock-gemini', mode: 'demo' } });
  });
  await page.goto('/'); await page.getByLabel('City name').fill('New Delhi');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByLabel('Weather question').fill('What should I wear?');
  await page.getByRole('button', { name: 'Ask Gemini' }).click();
  await expect(page.locator('#ai-answer')).toContainText('Based on fixed demo weather: Wear a light layer.');
  await page.getByLabel('Temperature unit').selectOption('fahrenheit');
  await expect(page.locator('#ai-answer')).toBeEmpty();
});
test('Gemini errors appear readably and allow retry', async ({ page }) => {
  await page.route('**/api/assistant', route => route.fulfill({ status: 503, json: { error: 'Set GEMINI_API_KEY on the server.' } }));
  await page.goto('/'); await page.getByLabel('City name').fill('New Delhi');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByLabel('Weather question').fill('Umbrella?'); await page.getByRole('button', { name: 'Ask Gemini' }).click();
  await expect(page.locator('#ai-answer')).toContainText('Set GEMINI_API_KEY');
  await expect(page.getByRole('button', { name: 'Ask Gemini' })).toBeEnabled();
});
