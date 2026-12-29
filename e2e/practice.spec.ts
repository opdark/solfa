import { chromium, expect, test, type Page } from '@playwright/test';
import { person } from './person';
import { barsOf } from '../src/music/bars';
import { builtIn } from '../src/music/library';
import type { Song } from '../src/music/types';

const NAMES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Ti'], UP = [0, 2, 4, 5, 7, 9, 11];
const SIZES = [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]] as const;
const act = (page: Page, s: object) => page.evaluate((x) => { Object.assign(window, x); }, s);
const tune = (s: Song) => s.notes.map((n) => [n.midi, n.start, n.len]);

for (const [name, viewport] of SIZES) {
  const run = (title: string, body: (page: Page, shot: (n: string) => Promise<unknown>) => Promise<void>) => test(`${title} on ${name}`, async ({ baseURL }) => {
    const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] }), page = await (await browser.newContext({ viewport, baseURL })).newPage(), errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); await page.addInitScript(person);
    await body(page, (n) => page.screenshot({ path: `test-results/${name}-P-${n}.png` }));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('main')].every((m) => m.scrollWidth <= m.clientWidth))).toBe(true);
    expect(errors).toEqual([]); await browser.close();
  });
  const button = (page: Page, n: string) => page.getByRole('button', { name: n, exact: true });
  const nameNotes = async (page: Page, s: Song) => { const notes = s.notes.filter((n, i) => !i || n.midi !== s.notes[i - 1].midi); for (const n of notes) await button(page, NAMES[UP.indexOf((((n.midi - s.key) % 12) + 12) % 12)]).click(); };

  run('learn a song bar by bar', async (page, shot) => {
    const song = builtIn('lib-buns', 'high')!, bars = barsOf(song);
    await page.goto('/#/songs'); await expect(page.getByRole('list', { name: 'Songs' }).getByRole('listitem')).toHaveCount(18); await shot('1-songs');
    await page.getByRole('link', { name: /Hot Cross Buns/ }).click(); await expect(button(page, 'Fix notes')).toHaveCount(0); await shot('2-play');
    await button(page, 'Learn it').click(); await expect(page.getByRole('heading', { name: 'Bar 1 of 8' })).toBeVisible();
    await button(page, 'Do').click(); await expect(page.getByRole('status')).toHaveText('Not Do. Higher.'); await shot('3-read');
    await nameNotes(page, bars[0].song); await expect(page.getByText('Tap the rhythm')).toBeVisible();
    await act(page, { bpm: 80, taps: [4] }); await button(page, 'Start').click(); await expect(page.getByRole('status')).toHaveText(/Note 1 too long|Note 2 missed/, { timeout: 12000 });
    await act(page, { taps: [2, 2] }); await button(page, 'Try again').click(); await page.waitForTimeout(3500); await shot('4-tap'); await expect(page.getByText('Sing it', { exact: true })).toBeVisible({ timeout: 12000 });
    // Sung wrong first, then right.
    await act(page, { taps: null, tune: [[64, 0, 2], [65, 2, 2]] }); await button(page, 'Sing this bar').click(); await expect(page.getByRole('status')).toHaveText('Re: sung as Fa', { timeout: 15000 }); await shot('5-wrong');
    await act(page, { tune: tune(bars[0].song) }); await button(page, 'Sing this bar').click(); await expect(page.getByRole('status')).toHaveText('Learned', { timeout: 15000 }); await shot('6-learned');
    await button(page, 'Next bar').click(); await expect(page.getByRole('heading', { name: 'Bar 2 of 8' })).toBeVisible();
    // Bars 1, 3 and 7 say the same, so they count together. Kept without saving.
    await page.goto('about:blank'); await page.goto('/#/songs'); await expect(page.getByRole('link', { name: /Hot Cross Buns/ })).toContainText('3 of 8 bars learned');
    await page.getByRole('link', { name: /Hot Cross Buns/ }).click(); await button(page, 'Low voice').click(); await button(page, 'Learn it').click(); await expect(page.getByRole('heading', { name: 'Bar 2 of 8' })).toBeVisible();
    for (const n of [1, 2]) { await button(page, 'Skip').click(); await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(n)); }
    await button(page, 'Skip').click(); await expect(page.getByRole('heading', { name: 'Bar 5 of 8' })).toBeVisible();
  });

  run('try again after a silent take', async (page) => {
    await page.goto('/#/song/lib-buns'); await act(page, { bpm: 88, tune: null }); await button(page, 'Sing it').click();
    await expect(page.getByRole('alert')).toHaveText('No clear notes heard. Sing closer to the microphone.', { timeout: 45000 });
    await act(page, { tune: tune(builtIn('lib-buns', 'high')!) }); await button(page, 'Try again').click();
    await expect(page.getByRole('list', { name: 'Skills' })).toContainText('17 of 17 notes right', { timeout: 45000 });
  });

  run('a day of practice', async (page, shot) => {
    test.setTimeout(150000);
    await page.goto('/#/songs'); await button(page, 'Home').click(); await page.getByRole('link', { name: 'Today' }).click(); await expect(page.getByText('0 of 5 done')).toBeVisible(); await shot('7-today');
    // Warm-up: pause and carry on, step ahead to the last round, and it comes back by itself.
    await button(page, 'Start: Warm-up').click(); await page.waitForTimeout(1500); await shot('8-warm'); await button(page, 'Pause').click(); await button(page, 'Play').click();
    for (let i = 0; i < 9; i++) await button(page, 'Next round').click();
    await expect(page.getByText('1 of 5 done')).toBeVisible({ timeout: 12000 });
    await button(page, 'Start: Lesson').click(); await button(page, 'Next').click(); await button(page, 'Next').click(); await button(page, 'Previous').click(); await button(page, 'Previous').click(); await button(page, 'Back to today').click();
    await expect(page.getByText('2 of 5 done')).toBeVisible();
    // Sight-singing: looked over first, then sung and marked.
    const id = (await page.getByRole('link', { name: /Sight-singing/ }).getAttribute('href'))!.match(/read-[\d-]+/)![0];
    await button(page, 'Start: Sight-singing').click(); await expect(page.getByText('Read it through, then sing.')).toBeVisible(); await shot('9-sight');
    await act(page, { bpm: 72, tune: tune(builtIn(id, 'high')!) }); await button(page, 'Sing').click();
    await expect(page.getByRole('heading', { name: /of 6 skills secure/ })).toBeVisible({ timeout: 35000 });
    await expect(page.getByRole('list', { name: 'Skills' })).toContainText(/(\d+) of \1 notes right/); await button(page, 'Back').click();
    await expect(page.getByText('3 of 5 done')).toBeVisible(); await expect(page.getByRole('list', { name: 'Skills' })).toContainText('Note readingSecure'); await shot('10-progress');
    const bar = barsOf(builtIn('lib-buns', 'high')!)[0].song;
    await button(page, 'Start: Song').click(); await button(page, 'Skip').click(); await button(page, 'Skip').click(); await act(page, { bpm: 80, tune: tune(bar) }); await button(page, 'Sing this bar').click();
    await expect(page.getByRole('status')).toHaveText('Learned', { timeout: 15000 });
    for (const n of ['Previous', 'Previous', 'Back to the song', 'Back to today']) await button(page, n).click();
    await expect(page.getByText('Hot Cross Buns, bar 2')).toBeVisible();
    await button(page, 'Start: Cool-down').click(); for (let i = 0; i < 5; i++) await button(page, 'Next round').click();
    await expect(page.getByText('Done for today')).toBeVisible({ timeout: 12000 }); await expect(page.getByText('1 day in a row')).toBeVisible(); await shot('11-done');
    // It opens on Today again, and a backup carries everything to a clean device.
    await page.goto('about:blank'); await page.goto('/#/today'); await expect(page.getByText('5 of 5 done')).toBeVisible();
    await button(page, 'Home').click(); await page.getByRole('link', { name: 'Songs' }).click(); await button(page, 'Backup and restore').click(); const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Save').click()]), path = await file.path();
    const clean = await (await page.context().browser()!.newContext({ viewport })).newPage(); await clean.goto(new URL('/#/songs', page.url()).href);
    await button(clean, 'Backup and restore').click(); await clean.getByLabel('Backup file').setInputFiles(path); await expect(clean.getByText('0 songs restored.')).toBeVisible(); await clean.keyboard.press('Escape');
    await expect(clean.getByRole('link', { name: /Hot Cross Buns/ })).toContainText('3 of 8 bars learned'); await button(clean, 'Home').click(); await clean.getByRole('link', { name: 'Today' }).click(); await expect(clean.getByText('5 of 5 done')).toBeVisible(); await expect(clean.getByRole('list', { name: 'Skills' })).toContainText('Secure');
  });
}

test('takes from before this version count towards progress', async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chrome' }), page = await (await browser.newContext({ baseURL })).newPage();
  await page.goto('/icon.svg');
  await page.evaluate(() => new Promise<void>((ok, no) => {
    const open = indexedDB.open('solfa', 30);
    open.onupgradeneeded = () => { const d = open.result; d.createObjectStore('songs', { keyPath: 'id' }).createIndex('createdAt', 'createdAt'); d.createObjectStore('recordings', { keyPath: 'id' }); d.createObjectStore('settings', { keyPath: 'name' }); d.createObjectStore('takes', { keyPath: 'id' }).createIndex('songId', 'songId'); d.createObjectStore('lessons', { keyPath: 'id' }); };
    open.onsuccess = () => { const d = open.result, t = d.transaction(['takes'], 'readwrite'); t.objectStore('takes').put({ id: 't1', songId: 's1', createdAt: 5, song: {}, report: { notes: [], skills: [{ skill: 'rhythm', level: 'nearly', detail: '' }] } }); t.oncomplete = () => { d.close(); ok(); }; };
    open.onerror = () => no(open.error);
  }));
  await page.goto('/#/today'); await expect(page.getByRole('list', { name: 'Skills' })).toHaveText('RhythmNearly');
  await browser.close();
});
