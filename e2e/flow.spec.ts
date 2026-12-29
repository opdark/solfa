import { chromium, expect, test } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { toWav } from '../src/audio/wav';
import { sing, SUNDAY } from '../tests/voice';

// Chrome is given a simulated singer as its microphone: real recording path, known answer.
for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]] as const) {
  test(`sing, check, play and back up on ${name}`, async ({ baseURL }, info) => {
    const wav = info.outputPath('voice.wav'), take = sing(SUNDAY, 84, 48000, { sound: 'doo', cents: 10, late: 0.8 });
    writeFileSync(wav, Buffer.from(toWav(take.pcm, 48000)));
    const browser = await chromium.launch({ channel: 'chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}%noloop`, '--autoplay-policy=no-user-gesture-required'] });
    const context = await browser.newContext({ viewport, baseURL, permissions: ['microphone'] }), page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    const shot = (n: string) => page.screenshot({ path: `test-results/${name}-${n}.png`, fullPage: true });

    await page.goto('/#/songs'); await expect(page.getByRole('list', { name: 'Songs' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Record your voice' })).toHaveCount(0); await page.getByRole('tab', { name: 'Recorded' }).click(); await shot('1-songs');
    await page.getByRole('button', { name: /^Speed/ }).click(); await page.waitForTimeout(300); await shot('2-ready'); await page.keyboard.press('Escape');
    // One tap records, and finishing opens the song.
    await page.getByRole('button', { name: 'Record your voice' }).click();
    await page.waitForTimeout(8000); await shot('3-recording');
    await page.waitForTimeout(8500);
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('heading', { name: 'Tune 1' })).toBeVisible({ timeout: 15000 });
    const names = async () => (await page.locator('.system svg').evaluateAll((s) => s.map((x) => x.getAttribute('aria-label')!.split(': ')[1]))).join(' ');
    expect(await names()).toBe('Do Mi Sol La Sol Mi Fa Mi Re Mi Re Do');
    const rhythm = await page.evaluate(() => new Promise<number[][]>((ok) => {
      const open = indexedDB.open('solfa'); open.onsuccess = () => { const get = open.result.transaction('songs').objectStore('songs').getAll(); get.onsuccess = () => { open.result.close(); ok(get.result[0].notes.map((n: { midi: number; start: number; len: number }) => [n.midi, n.start, n.len])); }; };
    }));
    expect(rhythm).toEqual(SUNDAY);

    await page.getByRole('button', { name: 'Fix notes' }).click();
    await expect(page.getByRole('combobox', { name: /Do is/ })).toHaveText('G'); await shot('4-check');
    // Edit, undo, and keep the change after a reload.
    await page.locator('[data-note]').nth(1).click();
    await page.getByRole('button', { name: 'Higher' }).click();
    expect(await names()).toBe('Do Fa Sol La Sol Mi Fa Mi Re Mi Re Do');
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByLabel('Name').fill('Sunday tune');
    await page.waitForTimeout(300); await page.reload();
    await expect(page.getByLabel('Name')).toHaveValue('Sunday tune');
    expect(await names()).toBe('Do Mi Sol La Sol Mi Fa Mi Re Mi Re Do');

    await page.getByRole('button', { name: 'Back to the song' }).click();
    for (const mode of ['Do Re Mi', 'My voice', 'Both']) {
      await page.getByRole('button', { name: mode, exact: true }).click();
      await page.getByRole('button', { name: 'Play', exact: true }).click();
      await expect(page.locator('.big')).toHaveText('Sol', { timeout: 8000 });
      if (mode === 'Both') await shot('5-play');
      await page.getByRole('button', { name: 'Pause' }).click();
      if (mode !== 'Both') await page.getByRole('button', { name: 'Back to start' }).click();
    }
    // Pausing holds the line. Playing again carries on from there, in the recording too.
    const place = page.getByRole('slider', { name: 'Position' }), held = Number(await place.getAttribute('aria-valuenow'));
    expect(held).toBeGreaterThanOrEqual(2); await page.waitForTimeout(400); await expect(place).toHaveAttribute('aria-valuenow', String(held));
    const tap = async (i: number) => { const b = (await page.locator('.scrub .system svg g').nth(i).locator('path, ellipse, rect').first().boundingBox())!; await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
    await tap(6); await expect(place).toHaveAttribute('aria-valuetext', 'Bar 3, beat 1'); await expect(page.locator('.big')).toHaveText('Fa'); await shot('5b-moved');
    const src = await page.evaluate(() => new Promise<number>((ok) => { const open = indexedDB.open('solfa'); open.onsuccess = () => { const get = open.result.transaction('songs').objectStore('songs').getAll(); get.onsuccess = () => { open.result.close(); ok(get.result[0].notes[6].src[0]); }; }; }));
    await page.evaluate(() => { const w = window as unknown as { from: number[] }, own = AudioBufferSourceNode.prototype.start; w.from = []; AudioBufferSourceNode.prototype.start = function (...a) { w.from.push(a[1] ?? 0); return own.apply(this, a as [number]); }; });
    await page.getByRole('button', { name: 'Play', exact: true }).click(); await expect(page.locator('.big')).toHaveText('Re', { timeout: 2500 });
    expect((await page.evaluate(() => (window as unknown as { from: number[] }).from))[0]).toBeCloseTo(src, 2);
    // Twice as fast, the recording is half as long and still lines up with the staff.
    await page.getByRole('button', { name: 'Pause' }).click(); await page.getByRole('button', { name: 'Speed 1x' }).click(); await page.getByRole('button', { name: 'Speed 1.5x' }).click(); await tap(6); await page.getByRole('button', { name: 'Play', exact: true }).click(); await expect(page.locator('.big')).toHaveText('Re', { timeout: 2000 });
    expect((await page.evaluate(() => (window as unknown as { from: number[] }).from)).at(-1)).toBeCloseTo(src / 2, 2); await shot('5c-faster'); await page.getByRole('button', { name: 'Pause' }).click(); await page.getByRole('button', { name: 'Speed 2x' }).click(); await tap(6); await page.getByRole('button', { name: 'Play', exact: true }).click();
    // Moving while it plays keeps it playing from the new place.
    await tap(1); await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible(); await expect(page.locator('.big')).toHaveText('Sol', { timeout: 2500 });
    await page.getByRole('button', { name: 'Pause' }).click();
    // Drag to the last bar, then step with the keyboard.
    const last = (await page.locator('.system').last().boundingBox())!, first = (await page.locator('.system').first().boundingBox())!;
    await page.mouse.move(first.x + first.width * .4, first.y + 30); await page.mouse.down(); await page.mouse.move(last.x + last.width - 12, last.y + 30, { steps: 8 }); await page.mouse.up();
    await expect(place).toHaveAttribute('aria-valuetext', 'Bar 4, beat 4');
    await place.press('ArrowLeft'); await expect(place).toHaveAttribute('aria-valuenow', '15'); await place.press('ArrowLeft'); await expect(place).toHaveAttribute('aria-valuetext', 'Bar 4, beat 3');
    // It ends by going back to the start.
    await place.press('Space'); await expect(place).toHaveAttribute('aria-valuenow', '0', { timeout: 6000 }); await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    // Non-stop, the recording comes round again from its first note.
    const loop = page.getByRole('button', { name: 'Play non-stop' }), first0 = await page.evaluate(() => new Promise<number>((ok) => { const open = indexedDB.open('solfa'); open.onsuccess = () => { const get = open.result.transaction('songs').objectStore('songs').getAll(); get.onsuccess = () => { open.result.close(); ok(get.result[0].notes[0].src[0]); }; }; }));
    await place.focus(); for (let i = 0; i < 14; i++) await page.keyboard.press('ArrowRight'); await loop.click();
    await expect.poll(async () => Number(await place.getAttribute('aria-valuenow')), { timeout: 8000, intervals: [50] }).toBeLessThan(2); await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    expect((await page.evaluate(() => (window as unknown as { from: number[] }).from)).at(-1)).toBeCloseTo(first0, 1);
    await page.getByRole('button', { name: 'Pause' }).click(); await loop.click(); await expect(loop).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: 'My voice' }).click();
    await page.getByRole('button', { name: 'Standard' }).click(); await shot('6-standard');
    await page.reload(); await expect(page.getByRole('button', { name: 'My voice' })).toHaveAttribute('aria-pressed', 'true');

    // Back up, delete, restore.
    await page.getByRole('button', { name: 'Back to songs' }).click();
    await shot('8-list'); await page.getByRole('button', { name: 'Backup and restore' }).click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save', exact: true }).click()]); await shot('7-backup');
    const file = info.outputPath('backup.json'); await download.saveAs(file);
    expect(JSON.parse(readFileSync(file, 'utf8')).songs.length).toBe(1);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Delete Sunday tune' }).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByRole('link', { name: /Sunday tune/ })).toHaveCount(0); await expect(page.getByText('Nothing recorded yet.')).toBeVisible();
    await page.getByRole('button', { name: 'Backup and restore' }).click();
    await page.getByLabel('Backup file').setInputFiles(file);
    await expect(page.getByText('1 song restored.')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('link', { name: /Sunday tune/ }).click();
    await expect(page.getByRole('button', { name: 'My voice' })).toBeVisible();
    // Works with no connection once visited.
    await context.setOffline(true); await page.reload();
    await expect(page.getByRole('heading', { name: 'Sunday tune' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
    await browser.close();
  });
}

test('a blocked microphone is explained', async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--deny-permission-prompts'] });
  const page = await (await browser.newContext({ baseURL })).newPage();
  await page.goto('/#/songs'); await page.getByRole('tab', { name: 'Recorded' }).click(); await page.getByRole('button', { name: 'Record your voice' }).click();
  await expect(page.getByRole('alert')).toContainText(/microphone/i);
  await browser.close();
});
