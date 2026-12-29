import { describe, expect, test } from 'vitest';
import { assess } from '../src/audio/assess';
import { CONCEPTS, DO_ON, MOVES, SCALE, conceptOf, currentLesson, echoQuestions, findQuestions, letterAt, letterMidi, letterQuestions, moveQuestions, timed } from '../src/lessons/content';
import { judgeSight, judgeTaps } from '../src/lessons/judge';
import { sightTune } from '../src/music/library';
import { pitchOf } from '../src/music/theory';
import { writeOut } from '../src/music/layout';
import { random, sing, type Style, type Tune } from './voice';

test('letters and places agree with the notation engine, wherever Do is', () => {
  for (const { key, place, sig } of Object.values(DO_ON)) {
    for (let step = 0; step <= 8; step++) { const p = pitchOf(letterMidi(step, sig), key); expect([p.step, p.letterName, p.name]).toEqual([step, letterAt(step, sig), SCALE[(step - place + 7) % 7].name]); }
  }
});
test('every random set is complete and fair', () => {
  for (let seed = 1; seed < 400; seed++) {
    const l = letterQuestions(random(seed)), f = findQuestions(random(seed)), e = echoQuestions(random(seed)), m = moveQuestions(random(seed));
    expect(l.length).toBe(conceptOf('letters')!.of); expect(new Set(l).size).toBe(9); expect(l.some((q, i) => i > 0 && q === l[i - 1])).toBe(false);
    expect(f.length).toBe(conceptOf('scale')!.of); expect(new Set(f).size).toBe(6); expect(f.some((q, i) => i > 0 && q === f[i - 1])).toBe(false);
    expect(e.length).toBe(conceptOf('eighths')!.of); expect(e.every((r) => r.reduce((a, b) => a + Math.abs(b), 0) === 4)).toBe(true); expect(e.flat().includes(.5) && e.flat().includes(-1)).toBe(true);
    expect(m.length).toBe(conceptOf('steps')!.of); expect(m.filter((q) => q.by === 'ear').length).toBe(5);
    for (const [i, k] of MOVES.entries()) expect(m.filter((q) => q.is === i).length, k).toBeGreaterThanOrEqual(2);
    expect(m.every((q) => q.from >= 0 && q.from <= 6 && q.to >= 0 && q.to <= 6 && q.to - q.from === [1, -1, 2, -2][q.is])).toBe(true);
  }
});
test('rests are written where they fall', () => {
  const bar = writeOut({ beats: 4, notes: timed([.5, .5, -1, 2]).map((n, i) => ({ id: `${i}`, midi: 67, ...n })) })[0];
  expect(bar.map((g) => (g.note ? 1 : -1) * g.len)).toEqual([.5, .5, -1, 2]);
});
describe('tapping back a bar', () => {
  const all = Array.from({ length: 30 }, (_, i) => echoQuestions(random(i + 1))).flat().map(timed), r = random(9);
  test('good but human', () => { for (const n of all) expect(judgeTaps(n, n.map((x) => ({ down: x.start + .08 + (r() - .5) * .2, up: x.start + .08 + x.len * .8 })))).toBeNull(); });
  test('a missing note', () => { for (const n of all) expect(judgeTaps(n, n.slice(0, -1).map((x) => ({ down: x.start, up: x.start + x.len * .8 })))).not.toBeNull(); });
  test('tapping through a rest', () => expect(judgeTaps(timed([1, -1, 1, 1]), [0, 1, 2, 3].map((b) => ({ down: b, up: b + .8 })))).toBe('Extra tap'));
  test('holding through a rest', () => expect(judgeTaps(timed([1, -1, 1, 1]), [[0, 1.9], [2, 2.8], [3, 3.8]].map(([down, up]) => ({ down, up })))).toBe('Note 1 too long'));
  test('a steady beat in place of half beats', () => expect(judgeTaps(timed([1, 1, .5, .5, 1]), [0, 1, 2, 3].map((b) => ({ down: b, up: b + .8 })))).not.toBeNull());
});
describe('four new bars at sight', () => {
  const songs = Array.from({ length: 8 }, (_, i) => sightTune(`t${i}`, 2, 'high')), tune = (s: (typeof songs)[0]): Tune => s.notes.map((n) => [n.midi, n.start, n.len]);
  const judged = (s: (typeof songs)[0], t: Tune, style: Style = {}) => { const v = sing(t, s.bpm, 22050, { sound: 'doo', ...style }); return judgeSight(assess(s, v.pcm, v.rate, v.zero)!).map((x) => x.ok); };
  test('sung well passes', () => { songs.forEach((s, i) => expect(judged(s, tune(s), { low: i % 2 === 1, seed: i + 1 }), s.id).toEqual([true, true, true, true])); }, 20000);
  test('stopping to think fails', () => { songs.slice(0, 4).forEach((s) => expect(judged(s, tune(s).map(([m, b, l]) => [m, b >= 8 ? b + 3 : b, l]))[3], s.id).toBe(false)); }, 20000);
  test('guessing half the notes fails', () => { songs.slice(0, 4).forEach((s) => expect(judged(s, tune(s).map(([m, b, l], i) => [i % 2 ? m + (m % 12 > 5 ? -4 : 5) : m, b, l]))[0], s.id).toBe(false)); }, 20000);
  test('two bars also come home', () => { const s = sightTune('x', 2, 'low', 2), last = s.notes[s.notes.length - 1]; expect(last.start + last.len).toBe(8); expect(last.midi).toBe(48); });
});

describe('the current lesson', () => {
  const now = (last: string, ...passed: string[]) => currentLesson(last, new Set(passed))?.id;
  test('starts at the first', () => expect(now('')).toBe('staff'));
  test('stays on the one opened last until it is passed', () => { expect(now('steps')).toBe('steps'); expect(now('steps', 'steps')).toBe('sight'); });
  test('moves over to the next stage, past what is already passed', () => expect(now('breath', 'breath', 'letters')).toBe('scale'));
  test('goes back for any that were skipped, then has nothing left', () => { expect(now('record', 'record', 'staff')).toBe('seven'); expect(now('record', ...CONCEPTS.map((c) => c.id))).toBeUndefined(); });
});
