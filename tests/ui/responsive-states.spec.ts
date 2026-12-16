import { test, expect } from '@playwright/test';

const ride = {
  id: '123',
  provider: 'igpsport',
  title: 'Long test ride title that keeps going and going for narrow screens',
  sourceDateTime: '2026.10.17',
  startTimeUtc: null,
  timePrecision: 'date',
  distanceMeters: 30580,
  movingSeconds: 5940,
  timerSeconds: null,
  elapsedSeconds: 6100,
  averageSpeedMps: 5.1,
  ascentMeters: null,
  deviceName: 'BSC500',
  syncStatus: 'unknown',
};

async function mock(
  page: import('@playwright/test').Page,
  states: { igp: string; garmin: string },
) {
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    let body: unknown;
    if (url.pathname.endsWith('/status'))
      body = {
        mode: 'local',
        capabilities: { login: true, transfer: true },
        sessions: { igpsport: { state: states.igp }, garmin: { state: states.garmin } },
        history: [],
      };
    else body = { activities: [ride], hasMore: false };
    await route.fulfill({ json: body });
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: '↻ Connections', exact: true })).toBeEnabled();
}

for (const width of [320, 390]) {
  test(`both disconnected, home, ${width}px, both themes`, async ({ page }) => {
    await mock(page, { igp: 'disconnected', garmin: 'disconnected' });
    await page.setViewportSize({ width, height: 844 });
    for (const theme of ['light', 'dark']) {
      const toggle = page.getByRole('button', { name: `Switch to ${theme} theme` });
      if (await toggle.count()) await toggle.click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await expect(page.getByText('Connect both accounts to transfer rides.')).toBeVisible();
    }
  });

  test(`igpsport only connected, igpsport tab with garmin callout, ${width}px`, async ({
    page,
  }) => {
    await mock(page, { igp: 'connected', garmin: 'disconnected' });
    await page.setViewportSize({ width, height: 844 });
    for (const theme of ['light', 'dark']) {
      const toggle = page.getByRole('button', { name: `Switch to ${theme} theme` });
      if (await toggle.count()) await toggle.click();
      await page.getByRole('button', { name: 'iGPSPORT connected', exact: true }).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await expect(page.getByText('Connect Garmin to send rides.')).toBeVisible();
      await page.getByRole('button', { name: 'Home', exact: true }).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
  });

  test(`help modal, ${width}px, both themes`, async ({ page }) => {
    await mock(page, { igp: 'connected', garmin: 'connected' });
    await page.setViewportSize({ width, height: 844 });
    for (const theme of ['light', 'dark']) {
      const toggle = page.getByRole('button', { name: `Switch to ${theme} theme` });
      if (await toggle.count()) await toggle.click();
      await page.getByRole('button', { name: 'See how it works' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
  });

  test(`compare tab with suggestions, ${width}px, both themes`, async ({ page }) => {
    await page.route('**/api/**', async (route) => {
      const url = new URL(route.request().url());
      let body: unknown;
      if (url.pathname.endsWith('/status'))
        body = {
          mode: 'local',
          capabilities: { login: true, transfer: true },
          sessions: { igpsport: { state: 'connected' }, garmin: { state: 'connected' } },
          history: [],
        };
      else if (url.pathname.includes('/igpsport/activities'))
        body = {
          activities: [
            { ...ride, id: '201', title: 'Morning spin paired ride', deviceName: null },
            { ...ride, id: '202', title: 'Evening spin alone ride', deviceName: null },
          ],
          hasMore: false,
        };
      else if (url.pathname.includes('/garmin/activities'))
        body = {
          activities: [
            {
              ...ride,
              id: 'g1',
              provider: 'garmin',
              title: 'Morning spin Garmin duplicate',
              deviceName: null,
              distanceMeters: 30600,
            },
          ],
          hasMore: false,
        };
      else body = { activities: [], hasMore: false };
      await route.fulfill({ json: body });
    });
    await page.goto('/');
    await expect(page.getByRole('button', { name: '↻ Connections' })).toBeEnabled();
    for (const theme of ['light', 'dark']) {
      const toggle = page.getByRole('button', { name: `Switch to ${theme} theme` });
      if (await toggle.count()) await toggle.click();
      await page.getByRole('button', { name: 'Compare', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Compare your rides' })).toBeVisible();
      await expect(page.getByText('2 iGPSPORT · 1 Garmin')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      expect(await page.locator('.compare-pair').count()).toBeGreaterThan(0);
      await page.getByRole('button', { name: 'Home', exact: true }).click();
    }
  });
}

test('iPhone Home guide appears before connecting and snoozes for 30 days without hiding Help', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'userAgent', { value: 'iPhone' }),
  );
  await mock(page, { igp: 'disconnected', garmin: 'disconnected' });
  const banner = page.getByRole('complementary', { name: 'Install iGPSPORT Hub' });
  await expect(banner).toBeVisible();
  await banner.getByText('Show steps').click();
  await expect(banner.getByText('Share')).toBeVisible();
  await expect(banner.getByText('Open as Web App')).toBeVisible();
  await banner.getByText('Not now').click();
  await page.reload();
  await expect(page.locator('.connection-card.disconnected')).toHaveCount(2);
  await expect(banner).toHaveCount(0);
  await page.getByRole('button', { name: 'See how it works' }).click();
  await page.getByText('Add to Home Screen', { exact: true }).first().click();
  await expect(page.getByText('Safari', { exact: true })).toBeVisible();
  await page.clock.setFixedTime(new Date(Date.now() + 31 * 86400000));
  await page.reload();
  await expect(banner).toBeVisible();
});

test('Android offers manual steps until a native install prompt is available', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'userAgent', { value: 'Android' }),
  );
  await mock(page, { igp: 'connected', garmin: 'connected' });
  const banner = page.locator('.install-banner');
  await banner.getByText('Show steps').click();
  await expect(banner.getByText('Chrome')).toBeVisible();
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, {
      prompt: async () => {
        document.body.dataset.calls = '1';
        return { outcome: 'dismissed' };
      },
    });
    window.dispatchEvent(event);
  });
  await expect(page.locator('body')).not.toHaveAttribute('data-calls', '1');
  await banner.getByRole('button', { name: 'Install app' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-calls', '1');
  await expect(banner).toHaveCount(0);
});

test('Android can retry after an accepted install, including a legacy snooze', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { value: 'Android' });
    localStorage.setItem('apex-install-hidden-until', String(Date.now() + 86400000));
  });
  await mock(page, { igp: 'disconnected', garmin: 'disconnected' });
  const banner = page.locator('.install-banner');
  await expect(banner).toBeVisible();
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, { prompt: async () => ({ outcome: 'accepted' }) });
    window.dispatchEvent(event);
  });
  await banner.getByText('Install app').click();
  await expect(banner).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await page.reload();
  await expect(banner).toBeVisible();
  await banner.getByText('Not now').click();
  await page.reload();
  await expect(page.locator('.connection-card')).toHaveCount(2);
  await expect(banner).toHaveCount(0);
});

test('standalone windows hide installation suggestions', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperties(navigator, {
      standalone: { value: true },
      userAgent: { value: 'iPhone' },
    }),
  );
  await mock(page, { igp: 'connected', garmin: 'connected' });
  await expect(page.locator('.install-banner')).toHaveCount(0);
  await page.getByRole('button', { name: 'See how it works' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('.install-guide')).toHaveCount(0);
});
