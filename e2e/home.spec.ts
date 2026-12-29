import { chromium, expect, test } from '@playwright/test';

for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['small phone', { width: 320, height: 568 }], ['phone on its side', { width: 844, height: 390 }], ['desktop', { width: 1280, height: 800 }]] as const) test(`home leads everywhere and back on a ${name}`, async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chrome' }), context = await browser.newContext({ viewport, baseURL }), page = await context.newPage(), errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const link = (n: string) => page.getByRole('link', { name: n }), title = page.getByRole('heading', { level: 1 }), bar = () => page.locator('meta[name=theme-color]').getAttribute('content'), picture = () => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await page.goto('/'); await expect(title).toHaveText('Solfa'); await expect(link('Today')).toContainText('0 of 5 done'); await expect(link('Songs')).toContainText('18 songs'); await expect(link('Lessons')).toContainText('0 of 30 passed');
  await page.waitForTimeout(1900); await page.screenshot({ path: `test-results/${name.replaceAll(' ', '-')}-H-1.png` });
  // Everything is on screen at once, and the title never lies over a place to go.
  for (const n of ['Today', 'Songs', 'Lessons']) await expect(link(n)).toBeInViewport({ ratio: 1 });
  expect(await page.locator('main').evaluate((m) => [m.scrollHeight - m.clientHeight, m.scrollWidth - m.clientWidth, Math.min(0, m.querySelector('nav')!.getBoundingClientRect().top - m.querySelector('p')!.getBoundingClientRect().bottom)])).toEqual([0, 0, 0]);
  const was = await picture(); await page.waitForTimeout(300); expect(await picture()).not.toBe(was);
  expect(await bar()).toBe('#0B2529');
  for (const n of ['Today', 'Songs', 'Lessons']) {
    await link(n).click(); await expect(title).toHaveText(n); await expect(page.getByRole('navigation')).toHaveCount(0); expect(await bar()).toBe('#ffffff'); await page.screenshot({ path: `test-results/${name.replaceAll(' ', '-')}-H-${n}.png` });
    await page.getByRole('button', { name: 'Home', exact: true }).click(); await expect(title).toHaveText('Solfa');
  }
  // The device's own back works too, and a page can be opened with the keyboard.
  await link('Songs').focus(); await page.keyboard.press('Enter'); await expect(title).toHaveText('Songs'); await page.goBack(); await expect(title).toHaveText('Solfa');
  // Still for anyone who asks for less motion.
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(200); const still = await picture(); await page.waitForTimeout(400); expect(await picture()).toBe(still);
  expect(errors).toEqual([]); await browser.close();
});
