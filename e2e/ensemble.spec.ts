import { expect } from '@playwright/test';
import { act, byEar, each, heard, lesson, shown, sung } from './lesson';
import { CHOIR_PIECES, HOLD_CHORDS, MODE_TUNES, PARTS, PHRASE_ENDS, choirSong, endingSong, holdSong, modeTones, spellSong } from '../src/music/choir';
import { CHORDS } from '../src/lessons/content';
import { sounded } from '../src/music/theory';
import { settledTune } from './minor';

const STAGE = '5. Ensemble singer', last = <T,>(a: T[], n: number) => a.slice(-n);

lesson(STAGE, 'chords', 'chords', async (page, shot, button) => {
  const status = page.getByRole('status'), at = page.getByRole('slider', { name: 'Position' }), NAMES = CHORDS.map((c) => c.name), which = (t: number[]) => CHORDS.findIndex((c) => 60 + c.notes[0] === last(t, 4)[1]);
  await button('Fa chord').click(); await button('Play').click(); await page.waitForTimeout(2600); expect(last(await heard(page), 6)).toEqual([65, 69, 72, 65, 69, 72]); await shot('1'); await button('Pause').click(); const stayed = await at.getAttribute('aria-valuenow'); await page.waitForTimeout(400); expect(await at.getAttribute('aria-valuenow')).toBe(stayed);
  await button('Next').click(); await at.focus(); for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight'); await button('Play').click(); await page.waitForTimeout(500); expect(Number(await at.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(8); await shot('2'); await button('New order').click();
  await button('Next').click(); await act(page, { tune: sung(await shown(page, each(3).map((i) => spellSong(i, 'high')))) }); await button('Sing').click(); await expect(status).toHaveText('Every note right', { timeout: 20000 }); await shot('3');
  await button('Next').click(); await button('Hear it').click(); await page.waitForTimeout(150); const k = which(await heard(page)); await button(NAMES[k]).click(); await expect(status).toHaveText(`Right. The ${NAMES[k]} chord`); await shot('4');
  await button('Challenge').click(); await byEar(page, button, 8, NAMES, which, 2, shot); await expect(page.getByRole('heading', { name: 'Passed, 6 of 8' })).toBeVisible(); await shot('5');
});

lesson(STAGE, 'cadences', 'cadences', async (page, shot, button) => {
  const status = page.getByRole('status'), all = each(PHRASE_ENDS).flatMap((i) => [endingSong(i, false), endingSong(i, true)]);
  const which = (t: number[]) => { const s = all.find((x) => { const want = [...x.notes, ...sounded(x.others![0].notes)].map((n) => n.midi); return String(last(t, want.length)) === String(want); }); if (!s) throw new Error('No such phrase'); return Number(s.id.endsWith('open')); };
  await button('Open').click(); const s = await shown(page, all); expect(s.id).toContain('open'); await button('Play').click(); await page.waitForTimeout(3700); await shot('1');
  await button('Next').click(); const t = await shown(page, all); expect(t.id).toBe(s.id); await act(page, { tune: sung(t) }); await button('Sing').click(); await expect(status).toHaveText('Every note right', { timeout: 30000 }); await shot('2');
  await button('Next').click(); await button('Hear it').click(); await page.waitForTimeout(150); await button(['Closed', 'Open'][which(await heard(page))]).click(); await expect(status).toContainText('Right.'); await shot('3');
  await button('Challenge').click(); await byEar(page, button, 8, ['Closed', 'Open'], which, 1, shot); await expect(page.getByRole('heading', { name: 'Passed, 7 of 8' })).toBeVisible();
});

lesson(STAGE, 'minor keys', 'minor', async (page, shot, button) => {
  const status = page.getByRole('status'), tunes = each(MODE_TUNES).flatMap((i) => [false, true].map((minor) => ({ minor, m: String(modeTones(i, minor).map((t) => t.midi)) }))), which = (t: number[]) => Number(tunes.find((x) => x.m === String(last(t, 6)))!.minor);
  await button('Play').click(); await page.waitForTimeout(3600); await shot('1'); expect((await heard(page)).slice(-13)[0]).toBe(57); await button('Major').click();
  await button('Next').click(); await button('Hear it').click(); await page.waitForTimeout(150); await button(['Major', 'Minor'][which(await heard(page))]).click(); await expect(status).toContainText('Right.'); await shot('2');
  await button('Next').click(); await act(page, { tune: await settledTune(page) }); await button('Sing').click(); await expect(status).toHaveText('La'); await expect(status).toHaveText('Every note right', { timeout: 30000 }); await shot('3');
  await button('Challenge').click(); await shot('4'); await act(page, { tune: await settledTune(page) }); await button('Sing').click(); await expect(page.getByRole('heading', { name: 'Passed, 4 of 4' })).toBeVisible({ timeout: 30000 });
});

lesson(STAGE, 'blend', 'blend', async (page, shot, button) => {
  const status = page.getByRole('status'), own = page.getByRole('slider', { name: 'Your voice' });
  await button('Play').click(); await expect(status).toHaveText('Stands out'); await shot('1'); await own.focus(); for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft'); await expect(status).toHaveText('Blended'); for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft'); await expect(status).toHaveText('Lost'); await button('Pause').click();
  await button('Next').click(); await button('Play').click(); await expect(status).toHaveText('Stands out'); await button('Oo').click(); await expect(status).toHaveText('Blended'); await button('New chord').click(); await expect(status).toHaveText('Stands out'); await shot('2'); await button('Pause').click();
  const level = each(HOLD_CHORDS).map((i) => holdSong(i, false, 'high')), note = async () => sung(await shown(page, level))[0];
  await button('Next').click(); const [m, b, l] = await note(); await act(page, { tune: [[m, b, l - 3]] }); await button('Sing').click(); await expect(status).toHaveText('End: let go early', { timeout: 20000 }); await act(page, { tune: [[m, b, l]] }); await button('Sing').click(); await expect(status).toHaveText('Blended', { timeout: 20000 }); await shot('3');
  await button('Next').click(); await act(page, { tune: [[...(await note()), .07, .4]] }); await button('Sing').click(); await expect(status).toHaveText('Blended', { timeout: 20000 }); await shot('4');
  await button('Challenge').click(); await expect(page.getByText('Stay level with the others.')).toBeVisible(); await shot('5'); await act(page, { tune: [await note()] }); await button('Sing').click();
  await expect(page.getByText('Grow with the others.')).toBeVisible({ timeout: 20000 }); await act(page, { tune: [await note()] }); await button('Sing').click(); await expect(page.getByRole('heading', { name: 'Passed, 7 of 8' })).toBeVisible({ timeout: 20000 }); await expect(page.getByRole('list', { name: 'Result' })).toHaveText('Chord 2: loudnessGrow more');
});

lesson(STAGE, 'any part', 'any', async (page, shot, button, name) => {
  const status = page.getByRole('status'), part = (p: number) => each(CHOIR_PIECES).map((i) => choirSong(i, p));
  await button('Alto').click(); const s = await shown(page, part(1)); await button('Mine').click(); await button('Play').click(); await page.waitForTimeout(3700); expect(last(await heard(page), s.notes.length)).toEqual(s.notes.map((n) => n.midi)); await shot('1');
  await button('All').click(); await page.waitForTimeout(300); await expect(page.locator('.theirs')).toHaveCount(name === 'phone' ? 0 : 3); await button('Pause').click(); await button('Bass').click(); await shot('2'); await button('Alto').click();
  await button('Next').click(); expect((await shown(page, part(1))).id).toBe(s.id); await act(page, { tune: sung(s) }); await button('Sing').click(); await expect(status).toHaveText('Every note right', { timeout: 30000 }); await shot('3');
  await button('Next').click(); const from = (await heard(page)).length; await button('Sing').click(); await expect(status).toHaveText('You held your part', { timeout: 30000 }); expect((await heard(page)).length - from - 1).toBe(s.others!.reduce((n, o) => n + o.notes.length, 0)); await shot('4');
  await button('Challenge').click();
  for (const i of [0, 1]) { await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i), { timeout: 30000 }); const text = (await page.getByText(/^Sing the \w+ part\.$/).textContent())!, k = PARTS.findIndex((x) => text.includes(x.toLowerCase())); await shot(`5${i}`); await act(page, { tune: sung(await shown(page, part(k))) }); await button('Sing').click(); }
  await expect(page.getByRole('heading', { name: 'Passed, 8 of 8' })).toBeVisible({ timeout: 30000 });
});
