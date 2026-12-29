import { chromium, expect, test } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { toWav } from '../src/audio/wav';
import { sing, SUNDAY, type Tune } from '../tests/voice';

const backup = JSON.stringify({ app: 'solfa', version: 1, recordings: [], settings: [], songs: [{ id: 's1', name: 'Sunday tune', createdAt: 1, bpm: 84, beats: 4, key: 7, tuning: 0, notes: SUNDAY.map(([midi, start, len], i) => ({ id: `n${i}`, midi, start, len })) }] });
// The simulated singer reads Fa in bar 3 as Sol, and is otherwise good. Do is given first, so the voice waits longer.
const SUNG: Tune = SUNDAY.map(([m, s, l], i) => [i === 6 ? m + 2 : m, s, l]);

for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]] as const) {
  test(`sing from the staff and see the result on ${name}`, async ({ baseURL }, info) => {
    const wav = info.outputPath('voice.wav'), voice = sing(SUNG, 84, 48000, { sound: 'doo', cents: 8, late: 2.2 });
    writeFileSync(wav, Buffer.from(toWav(voice.pcm, 48000)));
    const browser = await chromium.launch({ channel: 'chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}%noloop`, '--autoplay-policy=no-user-gesture-required'] });
    const page = await (await browser.newContext({ viewport, baseURL, permissions: ['microphone'] })).newPage(), errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    const shot = (n: string) => page.screenshot({ path: `test-results/${name}-s-${n}.png` });
    await page.goto('/#/songs');
    await page.getByRole('button', { name: 'Backup and restore' }).click();
    await page.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
    await expect(page.getByText('1 song restored.')).toBeVisible(); await page.keyboard.press('Escape');
    await page.getByRole('link', { name: /Sunday/ }).click(); await page.waitForTimeout(200); await shot('0-play');

    // One tap: Do, four clicks, sing. It ends by itself and shows the result.
    await page.getByRole('button', { name: 'Sing it' }).click();
    await expect(page.locator('.big')).toHaveText('Do');
    await expect(page.locator('.big')).toHaveText('Bar 2 of 4', { timeout: 12000 }); await shot('1-singing');
    expect(await page.locator('main svg text').allTextContents()).not.toContain('Sol');
    await expect(page.getByRole('heading', { name: /of 6 skills secure/ })).toBeVisible({ timeout: 25000 }); await shot('2-result');
    await expect(page.getByRole('list', { name: 'Skills' })).toContainText('11 of 12 notes right');
    const status = page.locator('.dock [role=status]');
    while (!/Sung as/.test((await status.textContent())!) && await page.getByRole('button', { name: 'Next slip' }).isEnabled()) await page.getByRole('button', { name: 'Next slip' }).click();
    await expect(status).toHaveText('FaSung as Sol'); await shot('3-slip');
    await page.getByRole('button', { name: 'My voice' }).click(); await page.getByRole('button', { name: 'Correct' }).click();

    // Kept without saving: still there after a reload. Backups carry it.
    await page.reload(); await expect(page.getByRole('list', { name: 'Skills' })).toContainText('11 of 12 notes right');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole('button', { name: 'Back to the song' }).click(); await expect(page.getByRole('heading', { name: 'Sunday tune' })).toBeVisible();
    await page.getByRole('button', { name: 'Sing it' }).click(); await page.getByRole('button', { name: 'Back to the song' }).click();
    await expect(page.getByRole('button', { name: 'Sing it' })).toBeVisible();
    expect(errors).toEqual([]); await browser.close();
  });
}

test('songs from before this version are kept', async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chrome' }), page = await (await browser.newContext({ baseURL })).newPage();
  // Build the earlier storage by hand before the app first opens.
  await page.goto('/icon.svg');
  await page.evaluate((song) => new Promise<void>((ok, no) => {
    const open = indexedDB.open('solfa', 10);
    open.onupgradeneeded = () => { const d = open.result; d.createObjectStore('songs', { keyPath: 'id' }).createIndex('createdAt', 'createdAt'); d.createObjectStore('recordings', { keyPath: 'id' }); d.createObjectStore('settings', { keyPath: 'name' }); };
    open.onsuccess = () => { const d = open.result, t = d.transaction(['songs', 'settings'], 'readwrite'); t.objectStore('songs').put(song); t.objectStore('settings').put({ name: 'bpm', value: 96 }); t.oncomplete = () => { d.close(); ok(); }; };
    open.onerror = () => no(open.error);
  }), JSON.parse(backup).songs[0]);
  await page.goto('/#/songs'); await page.getByRole('tab', { name: 'Recorded' }).click();
  await expect(page.getByRole('button', { name: 'Speed 96, 4 beats' })).toBeVisible();
  await page.getByRole('link', { name: /Sunday tune/ }).click();
  await expect(page.getByRole('button', { name: 'Sing it' })).toBeEnabled();
  await browser.close();
});
