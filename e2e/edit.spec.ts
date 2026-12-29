import { chromium, expect, test, type Page } from '@playwright/test';
import { SUNDAY } from '../tests/voice';

const backup = JSON.stringify({ app: 'solfa', version: 1, recordings: [], settings: [], songs: [{ id: 's1', name: 'Sunday tune', createdAt: 1, bpm: 84, beats: 4, key: 7, tuning: 0, notes: SUNDAY.map(([midi, start, len], i) => ({ id: `n${i}`, midi, start, len })) }] });
const names = async (page: Page) => (await page.locator('.system svg').evaluateAll((s) => s.map((x) => x.getAttribute('aria-label')!.split(': ')[1]))).join(' ');

for (const [name, options] of [['phone', { viewport: { width: 390, height: 844 }, hasTouch: true }], ['desktop', { viewport: { width: 1280, height: 800 } }]] as const) {
  test(`remove several notes and use the controls on ${name}`, async ({ baseURL }) => {
    const browser = await chromium.launch({ channel: 'chrome' }), page = await (await browser.newContext({ ...options, baseURL })).newPage();
    const errors: string[] = []; page.on('pageerror', (e) => errors.push(String(e)));
    const shot = async (n: string) => { await page.waitForTimeout(350); await page.screenshot({ path: `test-results/${name}-${n}.png` }); };
    await page.goto('/#/songs'); await page.getByRole('tab', { name: 'Recorded' }).click();

    await page.getByRole('button', { name: /^Speed/ }).click();
    await page.waitForTimeout(350);
    const slider = page.getByRole('slider', { name: 'Speed' }), box = (await slider.boundingBox())!;
    await slider.press('ArrowRight'); await expect(slider).toHaveAttribute('aria-valuenow', '86');
    await page.mouse.move(box.x + box.width / 2, box.y + 20); await page.mouse.down(); await page.mouse.move(box.x + box.width + 50, box.y + 20, { steps: 5 }); await page.mouse.up();
    await expect(slider).toHaveAttribute('aria-valuenow', '140'); await shot('a-slider');
    await page.keyboard.press('Escape'); await expect(page.getByRole('button', { name: 'Speed 140, 4 beats' })).toBeVisible();

    await page.getByRole('button', { name: 'Backup and restore' }).click();
    await page.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
    await expect(page.getByText('1 song restored.')).toBeVisible(); await page.keyboard.press('Escape');
    await page.getByRole('link', { name: /Sunday/ }).click(); await page.getByRole('button', { name: 'Fix notes' }).click();

    // Drag across notes 2 to 5, take one back out with a tap, then remove the rest together.
    const all = 'Do Mi Sol La Sol Mi Fa Mi Re Mi Re Do';
    await page.getByRole('button', { name: 'Select' }).click();
    const middle = async (i: number) => { const b = (await page.locator('[data-note]').nth(i).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
    await page.mouse.move(...(await middle(1))); await page.mouse.down(); await page.mouse.move(...(await middle(4)), { steps: 12 }); await page.mouse.up();
    await expect(page.getByRole('status')).toHaveText('4 selected');
    const third = await middle(2); if (name === 'phone') await page.touchscreen.tap(...third); else await page.mouse.click(...third);
    await expect(page.getByRole('status')).toHaveText('3 selected'); await shot('b-select');
    await page.getByRole('button', { name: 'Remove' }).click();
    expect(await names(page)).toBe('Do Sol Mi Fa Mi Re Mi Re Do');
    await page.getByRole('button', { name: 'Undo' }).click(); expect(await names(page)).toBe(all);

    await page.getByRole('button', { name: 'Select' }).click(); await page.getByRole('button', { name: 'All' }).click();
    await page.keyboard.press('Delete'); await expect(page.getByText('No notes left')).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).click(); expect(await names(page)).toBe(all);
    await page.getByRole('button', { name: 'Select' }).click(); await page.keyboard.press('Escape'); await expect(page.getByRole('button', { name: 'Select' })).toBeVisible();

    const key = page.getByRole('combobox', { name: /Do is/ });
    await key.click(); await shot('c-dropdown');
    await page.getByRole('option', { name: 'D', exact: true }).click(); await expect(key).toHaveText('D'); expect(await names(page)).not.toBe(all);
    await key.press('Enter'); await page.keyboard.press('g'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Escape'); await expect(key).toHaveText('D');
    await page.getByRole('button', { name: 'Undo' }).click(); await expect(key).toHaveText('G');
    await key.click(); await page.getByRole('heading').click(); await expect(page.getByRole('listbox')).toHaveCount(0);

    // Nothing asks to be saved: choices and edits are there after closing and coming back.
    await page.getByRole('button', { name: 'Higher' }).click(); await page.getByLabel('Name').fill('My tune');
    const edited = await names(page); expect(edited).not.toBe(all);
    await page.getByRole('button', { name: 'Back to the song' }).click();
    await page.getByRole('button', { name: 'Standard' }).click();
    await page.getByRole('button', { name: 'Sound sync' }).click(); await page.getByRole('button', { name: 'Move the line later' }).click();
    await page.waitForTimeout(200);
    const context = page.context(); await page.close();
    const again = await context.newPage(); await again.goto(`${baseURL}/#/songs`);
    await expect(again.getByRole('button', { name: 'Speed 140, 4 beats' })).toBeVisible();
    await again.getByRole('link', { name: /My tune/ }).click();
    await expect(again.getByRole('button', { name: 'Standard' })).toHaveAttribute('aria-pressed', 'true');
    expect(await names(again)).toBe(edited);
    await again.getByRole('button', { name: 'Sound sync' }).click(); await expect(again.getByText('+20 ms')).toBeVisible();
    expect(errors).toEqual([]); await browser.close();
  });
}
