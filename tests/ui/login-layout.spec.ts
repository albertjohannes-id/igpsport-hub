import { test, expect } from '@playwright/test';

test.use({ hasTouch: true });
for (const provider of ['igpsport', 'garmin'] as const) {
  test(`${provider} recent account selection and narrow login layout`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.addInitScript(() => {
      localStorage.setItem(
        'apex-recent-accounts',
        JSON.stringify({
          igpsport: [{ username: 'igps@example.invalid', lastUsed: Date.now() }],
          garmin: [{ username: 'garmin@example.invalid', lastUsed: Date.now() }],
        }),
      );
    });
    await page.route('**/api/**', (route) =>
      route.fulfill({
        json: {
          mode: 'local',
          capabilities: { login: true, transfer: true },
          sessions: {
            igpsport: { state: provider === 'igpsport' ? 'disconnected' : 'connected' },
            garmin: { state: provider === 'garmin' ? 'disconnected' : 'connected' },
          },
          history: [],
          activities: [],
          hasMore: false,
        },
      }),
    );
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Connect', exact: true })).toBeEnabled();
    for (const card of await page.locator('.connection-card').all()) {
      const heading = await card.getByRole('link').boundingBox();
      const action = await card.getByRole('button').boundingBox();
      expect(action!.x).toBeGreaterThanOrEqual(heading!.x + heading!.width);
      expect(action!.y).toBeLessThan(heading!.y + heading!.height);
    }
    await page.getByRole('button', { name: 'Connect', exact: true }).click();
    await expect(page).toHaveURL(new RegExp('#/' + provider + '$'));
    const input = page.getByLabel('Email or username');
    const account = provider === 'igpsport' ? 'igps@example.invalid' : 'garmin@example.invalid';
    await page.getByRole('button', { name: 'Recent accounts' }).click();
    await page.getByRole('button', { name: account, exact: true }).click();
    await expect(input).toHaveValue(account);
    await expect(page.getByRole('group', { name: 'Recent accounts' })).toHaveCount(0);
    await input.fill('');
    await page.getByRole('button', { name: 'Recent accounts' }).tap();
    await page.getByRole('button', { name: account, exact: true }).tap();
    await expect(input).toHaveValue(account);
    await input.fill('another@example.invalid');
    await expect(input).toHaveValue('another@example.invalid');
    await expect(page.getByRole('group', { name: 'Recent accounts' })).toHaveCount(0);
    await page.getByLabel('Password', { exact: true }).click();
    const checkbox = page.getByLabel('Remember username on this device');
    const box = await checkbox.boundingBox();
    const text = await page
      .getByText('Remember username on this device', { exact: true })
      .boundingBox();
    expect(box).not.toBeNull();
    expect(text!.x - (box!.x + box!.width)).toBeLessThanOrEqual(12);
    expect(text!.x + text!.width).toBeLessThanOrEqual(320);
    expect(
      await page.getByRole('dialog').evaluate((node) => node.scrollWidth <= node.clientWidth),
    ).toBe(true);
    await expect(
      page.getByText('Remembers your email or username only', { exact: false }),
    ).toHaveCount(0);
    await page.screenshot({ path: `test-results/login-${testInfo.project.name}-${provider}.png` });
  });
}

for (const provider of ['igpsport', 'garmin']) {
  test(`${provider} submits silent autofill and restores a session without replaying credentials`, async ({
    page,
  }) => {
    let submissions = 0;
    const account = provider + '@example.invalid';
    const password = 'fixture-password-only';
    await page.route('**/api/**', async (route) => {
      const request = route.request();
      if (request.url().endsWith('/login')) {
        submissions++;
        expect(request.url()).toMatch(new RegExp('/' + provider + '/login$'));
        expect(request.postDataJSON()).toEqual({ username: account, password });
        return route.fulfill({
          json: { connected: true },
          headers: { 'set-cookie': 'fixture-session=active; HttpOnly; Path=/; SameSite=Strict' },
        });
      }
      // WebKit omits Cookie on intercepted requests. Inspect its cookie jar for this URL.
      const connected = (await page.context().cookies(request.url())).some(
        (cookie) =>
          cookie.name === 'fixture-session' && cookie.value === 'active' && cookie.httpOnly,
      );
      return route.fulfill({
        json: {
          mode: 'local',
          capabilities: { login: true, transfer: true },
          sessions: {
            igpsport: { state: 'connected' },
            garmin: { state: 'connected' },
            [provider]: { state: connected ? 'connected' : 'disconnected' },
          },
          history: [],
          activities: [],
          hasMore: false,
        },
      });
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Connect', exact: true }).click();
    const form = page.locator('#' + provider + '-login');
    await expect(form.locator('[name=username]')).toHaveAttribute('autocomplete', 'username');
    await expect(form.locator('[name=password]')).toHaveAttribute(
      'autocomplete',
      'current-password',
    );
    await form.evaluate(
      (element, values) => {
        const fields = (element as HTMLFormElement).elements;
        for (const [key, value] of Object.entries(values))
          (fields.namedItem(key) as HTMLInputElement).value = value;
      },
      { username: account, password },
    );
    await page.getByLabel('Remember username on this device').uncheck();
    await form.getByRole('button', { name: 'Connect account' }).click();
    await expect(form).toHaveCount(0);
    await page.reload();
    await page.getByRole('button', { name: 'iGPSPORT Hub home' }).click();
    await expect(page.locator('.connection-card.connected')).toHaveCount(2);
    expect(submissions).toBe(1);
    const stored = await page.evaluate(() =>
      JSON.stringify([localStorage, sessionStorage, document.cookie]),
    );
    expect(stored).not.toContain(password);
    expect(stored).not.toContain(account);
    expect(stored).not.toContain('fixture-session');
  });
}
