const { test, expect } = require('@playwright/test');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
test('browser saves and deletes survive separate Node processes', async ({ page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'weather-restart-'));
  let child;
  async function start() {
    child = spawn(process.execPath, ['server.js', '--demo'], { env: { ...process.env, PORT: '3108', WEATHER_DB_PATH: join(dir, 'cities.sqlite') }, windowsHide: true });
    await new Promise((resolve, reject) => {
      child.once('error', reject); child.once('exit', code => reject(new Error('Server exited: ' + code)));
      child.stdout.on('data', chunk => { if (chunk.toString().includes('Weather Lab')) resolve(); });
    });
  }
  async function stop() { const exited = once(child, 'exit'); child.kill(); await exited; child = null; }
  try {
    await start(); await page.goto('http://127.0.0.1:3108');
    await page.getByLabel('City name').fill('New Delhi'); await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page.getByRole('button', { name: 'Save city', exact: true }).click();
    await expect(page.locator('#saved-cities')).toContainText('New Delhi');
    await page.reload(); await expect(page.locator('#saved-cities')).toContainText('New Delhi');
    await stop(); await start(); await page.reload(); await expect(page.locator('#saved-cities')).toContainText('New Delhi');
    console.log('SAVE + RELOAD + FULL PROCESS RESTART: New Delhi remains.');
    await page.getByRole('button', { name: 'Remove New Delhi' }).click();
    await expect(page.locator('#saved-cities')).toBeEmpty();
    await stop(); await start(); await page.reload(); await expect(page.locator('#saved-cities')).toBeEmpty();
    console.log('DELETE + FULL PROCESS RESTART: New Delhi remains absent.');
    await page.getByLabel('City name').fill('New Delhi'); await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page.route('**/api/saved-cities', route => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Test storage failure.' }) }));
    await page.getByRole('button', { name: 'Save city', exact: true }).click();
    await expect(page.locator('#saved-status')).toHaveText('Test storage failure.');
  } finally { if (child) await stop(); rmSync(dir, { recursive: true, force: true }); }
});
