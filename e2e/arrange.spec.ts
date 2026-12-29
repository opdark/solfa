import { expect, type Page } from '@playwright/test';
import { act, byEar, each, heard, lesson, shown, sung } from './lesson';
import { BRIEFS, PATTERNS, TEXTURES, planSong, singable, weakBank, weakSong } from '../src/music/arrange';
import { CHOIR_PIECES } from '../src/music/choir';
import { sounded } from '../src/music/theory';

const STAGE = '6. A cappella arranger', last = <T,>(a: T[], n: number) => a.slice(-n);

lesson(STAGE, 'bass lines', 'floor', async (page, shot, button) => {
  const status = page.getByRole('status'), at = page.getByRole('slider', { name: 'Position' });
  const chord = async () => /: (La|Do|Fa|Sol)/.exec((await status.textContent())!)![1];
  await button('Play').click(); await page.waitForTimeout(600); const all = (await heard(page)).length; expect(all).toBe(16); await shot('1'); await button('Without bass').click(); await button('New chords').click(); if (await button('Play').isVisible()) await button('Play').click(); await page.waitForTimeout(300); expect(Math.min(...last(await heard(page), 12))).toBeGreaterThan(55);
  await button('Next').click(); await button('Own names').click(); await button('Smoother').click(); await shot('2');
  await button('Next').click(); await button('Ti').click(); await expect(status).toHaveText(/^(Start on (Do|Sol|La)|Ti is not in (Do|Fa|La minor))$/); await shot('3');
  await button('Challenge').click(); await expect(button('Done')).toBeDisabled(); await shot('4');
  // The first bar is written wrongly, seen in the result.
  for (let i = 0; i < 8; i++) { await expect(status).toContainText(`Bar ${i + 1}:`); const c = await chord(); await button(i ? c : 'Mi').click(); await expect(status).toContainText(`Bar ${Math.min(8, i + 2)}:`); }
  // It can be heard from any bar before it is handed in.
  await at.focus(); await page.keyboard.press('Home'); await button('Play').click(); await page.waitForTimeout(500); await button('Pause').click(); await shot('5');
  await button('Done').click(); await expect(page.getByRole('heading', { name: 'Passed, 7 of 8' })).toBeVisible(); await expect(page.getByText('Start on Do')).toBeVisible(); await shot('6');
});

lesson(STAGE, 'voice leading', 'leading', async (page, shot, button) => {
  const status = page.getByRole('status'), NAMES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Ti'], key = (w: ReturnType<typeof weakBank>[0]) => { const s = weakSong(w); return String([...sounded(s.notes), ...sounded(s.others![0].notes)].map((n) => n.midi)); }, bank = new Map(weakBank().map((w) => [key(w), w]));
  await button('Jumpy').click(); await button('Play').click(); await page.waitForTimeout(500); expect((await heard(page)).length).toBe(16); await shot('1');
  await button('Next').click(); await button('Together').click(); await shot('2');
  await button('Next').click(); await expect(status).not.toHaveText('Smooth'); await shot('3'); for (const n of NAMES) { await button(n).click(); if ((await status.textContent()) === 'Smooth') break; } await expect(status).toHaveText('Smooth'); await button('New one').click(); await expect(status).not.toHaveText('Smooth');
  await button('Challenge').click();
  for (let i = 0; i < 5; i++) { await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i)); await button('Play').click(); await page.waitForTimeout(300); const w = bank.get(String(last(await heard(page), 8)))!; expect(w).toBeTruthy(); if (i < 2) await shot(`4${i}`); await button(i ? w.fix : NAMES.find((n) => n !== w.fix)!).click(); }
  await expect(page.getByRole('heading', { name: 'Passed, 4 of 5' })).toBeVisible(); await shot('5');
});

lesson(STAGE, 'texture and form', 'texture', async (page, shot, button) => {
  const status = page.getByRole('status'), all = each(CHOIR_PIECES).flatMap((p) => each(4).map((is) => ({ is, m: (() => { const s = planSong(p, [is]); return [...s.notes, ...s.others![0].notes].map((n) => n.midi); })() }))).sort((a, b) => b.m.length - a.m.length), which = (t: number[]) => all.find((x) => String(last(t, x.m.length)) === String(x.m))!.is;
  for (const t of TEXTURES) await button(t).click(); await button('Play').click(); await page.waitForTimeout(500); await shot('1');
  await button('Next').click(); await button('Hear it').click(); await page.waitForTimeout(150); const k = which(await heard(page)); await button(TEXTURES[k]).click(); await expect(status).toContainText('Right.'); await shot('2');
  const plan = async (i: number, t: number) => page.getByRole('group', { name: `Section ${i + 1}`, exact: true }).getByRole('button', { name: TEXTURES[t], exact: true }).click();
  await button('Next').click(); await expect(status).toHaveText('Change something each time'); await plan(1, 1); await expect(status).not.toHaveText('Good shape'); await plan(2, 3); await expect(status).toHaveText('Good shape'); await button('Start from section 2').click(); await button('Play').click(); await page.waitForTimeout(500); await expect(button('Start from section 2')).toHaveAttribute('aria-current', 'true'); await shot('3'); await button('Pause').click();
  await button('Challenge').click(); await byEar(page, button, 4, TEXTURES, which, 1, shot); const say = (await page.getByRole('heading', { level: 2 }).textContent())!, brief = BRIEFS.find((b) => b.say === say)!; await shot('4');
  for (const i of [0, 1, 2]) await plan(i, brief.fits[i][0]); await button('Done').click(); await expect(page.getByRole('heading', { name: 'Passed, 6 of 7' })).toBeVisible(); await shot('5');
});

lesson(STAGE, 'vocal percussion', 'drums', async (page, shot, button) => {
  const status = page.getByRole('status'), grid = page.getByRole('group', { name: /^Pattern/ }), bars = async (n: number) => { const p = (await grid.getAttribute('aria-label'))!, is = PATTERNS.find((x) => p === `Pattern: ${x.map((y) => y || 'rest').join(' ')}`)!; await act(page, { drums: each(n).flatMap(() => [...is]) }); };
  for (const d of ['Ts', 'K']) await button(d).click(); await expect(page.getByText('Snare', { exact: true })).toBeVisible(); await shot('1');
  await button('Next').click(); await button('New pattern').click(); await button('Play').click(); await page.waitForTimeout(700); await shot('2'); await button('Pause').click(); const on = await page.locator('.now-on').count(); expect(on).toBe(3); await button('3').first().click(); await expect(status).toHaveCount(0);
  await button('Next').click(); await act(page, { drums: [] }); await button('Start').click(); await expect(status).toHaveText('Bar 1 of 4', { timeout: 9000 }); await button('Stop').click(); await expect(button('Start')).toBeVisible();
  await bars(4); await button('Start').click(); await expect(status).toHaveText('Bar 2 of 4', { timeout: 9000 }); await shot('3'); await expect(status).toHaveText('Kept', { timeout: 20000 });
  await button('Challenge').click(); await expect(page.getByText(/16 bars\./)).toBeVisible(); await bars(16); await shot('4'); await button('Start').click(); await expect(page.getByRole('heading', { name: 'Passed, 5 of 5' })).toBeVisible({ timeout: 60000 }); await shot('5');
});

const part = (p: number) => each(CHOIR_PIECES).map((i) => singable(i, p)), leveller = (page: Page) => async (n: string, to: number) => { const s = page.getByRole('slider', { name: n }); await s.focus(); await page.keyboard.press('Home'); for (let i = 0; i < to; i++) await page.keyboard.press('ArrowRight'); };
lesson(STAGE, 'record and balance', 'record', async (page, shot, button) => {
  const status = page.getByRole('status'), level = leveller(page);
  await expect(status).toHaveText('Bring up the tune'); await button('Play').click(); await level('Soprano', 9); await expect(status).toHaveText('Bring up the bass'); await level('Bass', 8); await expect(status).toHaveText('Balanced'); await expect(button('Pause')).toBeVisible(); await shot('1'); await button('Pause').click();
  await button('Next').click(); await act(page, { tune: sung(await shown(page, part(0))) }); await button('Sing').click(); await expect(status).toHaveText('Recorded', { timeout: 30000 }); await shot('2');
  await button('Next').click(); await expect(status).toHaveText('Bass'); await act(page, { tune: sung(await shown(page, part(3))) }); await button('Sing').click(); await page.waitForTimeout(5000); await shot('3'); await expect(status).toHaveText('Recorded', { timeout: 30000 });
}, { passes: false });

lesson(STAGE, 'a four-part recording', 'record', async (page, shot, button) => {
  const status = page.getByRole('status'), level = leveller(page);
  await page.goto('/#/lessons/record/challenge'); await expect(page.getByRole('button', { name: 'Balance' })).toHaveCount(0);
  for (const p of [0, 3, 1, 2]) { await expect(page.getByRole('group', { name: 'Parts' }).locator('[aria-pressed=true]')).toHaveText(['Soprano', 'Alto', 'Tenor', 'Bass'][p], { timeout: 30000 }); await act(page, { tune: sung(await shown(page, part(p))) }); if (p === 1) await shot('4'); await button('Sing').click(); await expect(status).toHaveText('Sing', { timeout: 15000 }); }
  await button('Balance').click({ timeout: 30000 }); await level('Soprano', 9); await level('Bass', 7); await button('Play').click(); await page.waitForTimeout(800); await shot('5'); await button('Finish').click();
  await expect(page.getByRole('heading', { name: 'Passed, 5 of 5' })).toBeVisible(); await expect(page.getByText('Saved in Songs, under Recorded.')).toBeVisible(); await shot('6');
  // The finished recording is a song like any other.
  await page.goto('about:blank'); await page.goto('/#/songs'); await page.getByRole('tab', { name: 'Recorded' }).click(); await expect(page.getByText('Four parts')).toBeVisible(); await page.getByText('Four parts').click(); await expect(button('Play')).toBeVisible(); await shot('7'); await button('Back to songs').click(); await button('Home').click(); await page.getByRole('link', { name: 'Lessons' }).click(); await expect(page.locator('.map, .concepts').first()).toBeVisible();
});
