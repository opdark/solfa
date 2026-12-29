import { describe, expect, test } from 'vitest';
import { assess, type Level, type Skill } from '../src/audio/assess';
import type { Song } from '../src/music/types';
import { RESTS, SUNDAY, sing, type Style, type Tune } from './voice';
import { STYLES, TUNES } from './cases';

const written = (tune: Tune, key: number, bpm: number): Song => ({ id: 's', name: '', createdAt: 0, bpm, beats: 4, key, tuning: 0, notes: tune.map(([midi, start, len], i) => ({ id: String(i), midi, start, len })) });
function take(tune: Tune, key: number, sungAs: Tune, style: Style = {}, bpm = 88) {
  const { pcm, rate, zero } = sing(sungAs, bpm, 22050, { sound: 'doo', ...style });
  const r = assess(written(tune, key, bpm), pcm, rate, zero)!;
  return { r, level: (s: Skill): Level | null => r.skills.find((x) => x.skill === s)!.level, detail: (s: Skill) => r.skills.find((x) => x.skill === s)!.detail, slips: r.notes.filter((n) => n.issues.length).map((n) => `${n.id}: ${n.issues.join(', ')}`) };
}
const change = (tune: Tune, i: number, d: [number, number, number]): Tune => tune.map((n, k) => (k === i ? [n[0] + d[0], n[1] + d[1], n[2] + d[2]] : n));

describe('good singing is not marked down', () => {
  for (const [name, tune, key] of TUNES) for (const [who, style] of STYLES) {
    if (/early|late|rushing|dragging|flat|beginner/.test(who)) continue;
    test(`${name}, ${who}`, () => {
      const t = take(tune, key, tune, style);
      expect(t.level('reading'), t.slips.join('; ')).toBe('secure');
      for (const s of ['pitch', 'rhythm', 'length', 'pace', 'tone'] as Skill[]) expect(t.level(s), `${s}: ${t.detail(s)}; ${t.slips.join('; ')}`).toBe('secure');
    });
  }
});

describe('each mistake is named, and only that', () => {
  test('a different note is a reading slip', () => { const t = take(SUNDAY, 7, change(SUNDAY, 6, [2, 0, 0])); expect(t.slips).toEqual(['6: Sung as Sol']); expect(t.r.notes[6].kind).toBe('wrong'); expect(t.level('pitch')).toBe('secure'); });
  test('a flat note is a tuning slip, not a reading slip', () => { const t = take(SUNDAY, 7, change(SUNDAY, 4, [-0.6, 0, 0]), { cents: 0 }); expect(t.slips.length).toBe(1); expect(t.slips[0]).toMatch(/^4: (5|6)\d cents low$/); expect(t.r.notes[4].kind).toBe('off'); expect(t.detail('reading')).toBe('12 of 12 notes right'); });
  test('a late note', () => { const t = take(SUNDAY, 7, change(change(SUNDAY, 4, [0, 0.35, -0.35]), 3, [0, 0, 0.35])); expect(t.slips).toEqual(['4: Late']); });
  test('a missed note', () => { const t = take(SUNDAY, 7, SUNDAY.filter((_, i) => i !== 6)); expect(t.slips).toEqual(['6: Not heard']); });
  test('a note cut short', () => { const t = take(SUNDAY, 7, change(SUNDAY, 2, [0, 0, -1.1])); expect(t.slips).toEqual(['2: Too short']); });
  test('singing through a rest', () => { const t = take(RESTS, 5, change(RESTS, 0, [0, 0, 1])); expect(t.slips).toEqual(['0: Too long']); });
  test('a wavering long note', () => { const t = take(SUNDAY, 7, SUNDAY, { waver: 0.6, vibrato: 0.1 }); expect(t.level('tone')).toBe('practise'); expect(t.level('reading')).toBe('secure'); });
  test('a stop, then carrying on', () => { const t = take(SUNDAY, 7, SUNDAY.map(([m, s, l], i) => [m, i > 5 ? s + 2 : s, l])); expect(t.detail('pace')).toBe('Stopped once'); expect(t.slips).toEqual([]); });
  test('rushing', () => { const t = take(SUNDAY, 7, SUNDAY, { speed: 1.08 }); expect(t.detail('pace')).toMatch(/^[789]% too fast$/); expect(t.level('rhythm')).toBe('secure'); });
  test('dragging', () => { const t = take(SUNDAY, 7, SUNDAY, { speed: 0.88 }); expect(t.detail('pace')).toMatch(/too slow$/); expect(t.level('pace')).toBe('practise'); expect(t.level('reading')).toBe('secure'); });
  test('flat throughout', () => { const t = take(SUNDAY, 7, SUNDAY, { tuning: -0.4 }); expect(t.detail('pitch')).toMatch(/cents low throughout$/); expect(t.level('reading')).toBe('secure'); });
  test.each([-0.5, -0.45, 0.45])('halfway to the next note throughout (%s) is still tuning', (tuning) => { for (const seed of [1, 9, 18]) { const t = take(SUNDAY, 7, SUNDAY, { tuning, seed, sound: 'la', scoop: 1.2 }); expect(t.level('reading')).toBe('secure'); expect(t.detail('pitch')).toMatch(/throughout$/); } });
  test('the right tune from the wrong Do', () => { const t = take(SUNDAY, 7, SUNDAY.map(([m, s, l]) => [m - 3, s, l])); expect(t.detail('pitch')).toBe('Started 3 semitones below Do'); expect(t.level('reading')).toBe('secure'); });
  test('coming in late', () => { const t = take(SUNDAY, 7, SUNDAY, { late: 0.8 }); expect(t.slips).toEqual(['0: Late']); });
});

test('a different tune does not pass', () => { const t = take(SUNDAY, 7, TUNES[2][1]); expect(t.level('reading')).toBe('practise'); });
test('stopping halfway is not secure', () => { const t = take(SUNDAY, 7, SUNDAY.slice(0, 5)); expect(t.detail('reading')).toBe('5 of 12 notes right'); expect(t.r.skills.every((s) => s.level !== 'secure')).toBe(true); });
test('silence gives no result', () => { const { r } = { r: assess(written(SUNDAY, 7, 88), new Float32Array(22050 * 6), 22050, 1) }; expect(r).toBeNull(); });
