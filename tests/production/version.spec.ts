import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('built header, lockfile and installed release notes match the package', async ({ page }) => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
  expect(lock.version).toBe(version);
  expect(lock.packages[''].version).toBe(version);
  const notes = readFileSync('CHANGELOG.md', 'utf8').split(/^## /m)[1].trim().split('\n');
  expect(notes[0].split(' — ')[0]).toBe(version);
  const bullets = notes.filter((line) => line.startsWith('- ')).map((line) => line.slice(2));
  expect(bullets.length).toBeGreaterThan(0);
  await page.goto('/');
  const header = page.getByRole('button', { name: "What's new in this version" });
  await expect(header).toHaveText('v' + version);
  await header.click();
  const current = page.locator('.changelog-list > li').first();
  await expect(current.locator('strong')).toHaveText('v' + version);
  await expect(current.getByText('installed', { exact: true })).toBeVisible();
  await expect(current.locator('ul > li')).toHaveText(bullets);
});
