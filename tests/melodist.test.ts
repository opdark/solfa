import { describe, expect, test } from 'vitest';
import { assess } from '../src/audio/assess';
import { conceptOf, dottedQuestions, leapQuestions, metreQuestions, noteUp, signQuestions, timed } from '../src/lessons/content';
import { judgeLeap, judgePhrases, judgeSwell, judgeTaps, type Swell } from '../src/lessons/judge';
import { PHRASE_TUNES, phraseTune } from '../src/music/library';
import { writeOut } from '../src/music/layout';
import { random, sing, type Style, type Tune } from './voice';

test('every random set is complete and fair', () => {
  for (let seed = 1; seed < 400; seed++) {
    const r = () => random(seed), l = leapQuestions(r()), d = dottedQuestions(r()), m = metreQuestions(r()), s = signQuestions(r());
    expect(l.length).toBe(conceptOf('leaps')!.of); expect(new Set(l.map((x) => `${x.from}${x.to}`)).size).toBe(8); expect(l.filter((x) => x.to > x.from).length).toBe(4); expect(l.filter((x) => Math.abs(x.to - x.from) === 7).length).toBe(1); expect(l.every((x) => Math.abs(x.to - x.from) >= 3)).toBe(true);
    expect(d.length).toBe(conceptOf('dotted')!.of); expect(d.every((q) => q.reduce((a, b) => a + b) === 8)).toBe(true);
    // The first two have a dot and the last two a tie over the bar line.
    const written = d.map((q) => writeOut({ beats: 4, notes: timed(q).map((n, i) => ({ id: `${i}`, midi: 67, ...n })) }).flat()); expect(written.slice(0, 2).every((w) => w.some((g) => g.len === 3 || g.len === 1.5))).toBe(true); expect(written.slice(2).every((w) => w.some((g) => g.tieOut))).toBe(true);
    expect(m.ear.length + m.tap.length).toBe(conceptOf('metre')!.of); expect(m.tap.every((q) => q.lengths.reduce((a, b) => a + b) === 6)).toBe(true); expect(m.tap.filter((q) => q.six).length).toBe(2);
    expect(s.length + 3).toBe(conceptOf('dynamics')!.of); expect(new Set(s).size).toBe(4);
  }
});
test('dots and ties tapped by a person', () => {
  const r = random(3), all = Array.from({ length: 30 }, (_, i) => [...dottedQuestions(random(i + 1)), ...metreQuestions(random(i + 1)).tap.map((q) => q.lengths)]).flat().map(timed);
  for (const n of all) expect(judgeTaps(n, n.map((x) => ({ down: x.start + .08 + (r() - .5) * .2, up: x.start + .08 + x.len * .85 })))).toBeNull();
  expect(judgeTaps(timed([1.5, .5, 2, 4]), [[0, .8], [1, 1.8], [2, 3.7], [4, 7.6]].map(([down, up]) => ({ down, up })))).not.toBeNull();
  expect(judgeTaps(timed([2, 1, 2, 1, 2]), [[0, 1.8], [2, 2.8], [3, 3.8], [5, 5.8], [6, 7.8]].map(([down, up]) => ({ down, up })))).toBe('Note 3 too short');
});
describe('leaps', () => {
  const at = (a: number, b: number, s: Style = {}) => { const v = sing([[60 + a, 0, 1.5], [60 + b, 1.5, 1.5]], 72, 22050, s); return judgeLeap(v.pcm, v.rate, 60 + a, 60 + b); };
  test('sung well, in either octave', () => { leapQuestions(random(5)).forEach((l, i) => expect(at(noteUp(l.from), noteUp(l.to), { low: i % 2 === 1, seed: i + 1, sound: i % 3 ? 'la' : 'doo' }), JSON.stringify(l)).toBeNull()); }, 20000);
  const sung = (a: number, b: number) => { const v = sing([[60 + a, 0, 1.5], [60 + b, 1.5, 1.5]], 72, 22050); return judgeLeap(v.pcm, v.rate, 60, 67); };
  test('says what went wrong', () => { expect(sung(0, 5)).toBe('Too narrow'); expect(sung(0, 9)).toBe('Too wide'); expect(sung(0, -5)).toBe('Wrong way'); expect(sung(3, 10)).toBe('Started high'); const v = sing([[60, 0, 3]], 72, 22050); expect(judgeLeap(v.pcm, v.rate, 60, 67)).toBe('Only one note'); expect(judgeLeap(new Float32Array(40000), 22050, 60, 67)).toBe('Not heard'); }, 20000);
});
describe('phrases', () => {
  const all = Array.from({ length: PHRASE_TUNES }, (_, i) => phraseTune(i, 'high'));
  const judged = (i: number, change: (t: Tune) => Tune = (t) => t, style: Style = {}) => { const s = all[i], v = sing(change(s.notes.map((n) => [n.midi, n.start, n.len])), s.bpm, 22050, style); return judgePhrases(s, assess(s, v.pcm, v.rate, v.zero)); };
  test('each tune fills its bars, and breathes after its one longest note', () => { for (const s of all) { const [[, end]] = s.phrases!, body = s.notes.slice(0, -1), long = Math.max(...body.map((n) => n.len)), at = body.filter((n) => n.len === long); expect(s.phrases![1][1]).toBe(16); expect(at.length, s.id).toBe(1); expect(at[0].start + at[0].len).toBe(end); } });
  test('one breath each', () => { all.forEach((s, i) => expect(judged(i, undefined, { low: i % 2 === 1, seed: i + 1, sound: i % 3 ? 'la' : 'doo' }).map((x) => x.detail), s.id).toEqual(['One breath', 'One breath'])); }, 30000);
  test('a breath between the phrases is right, inside one is not', () => {
    const cut = (k: number) => (t: Tune): Tune => t.map(([m, b, l], i) => [m, b, i === k ? l - .5 : l]);
    expect(judged(1, cut(4)).map((x) => x.ok)).toEqual([true, true]); expect(judged(1, cut(1))[0].detail).toBe('Breath after Mi'); expect(judged(1, cut(6)).map((x) => x.ok)).toEqual([true, false]);
  }, 20000);
  test('silence', () => expect(judgePhrases(all[0], null).map((x) => x.detail)).toEqual(['Not heard', 'Not heard']));
});
describe('getting louder and softer', () => {
  const RATE = 22050, held = (vol: (x: number) => number, share = 1) => { const n = Math.floor(6.7 * RATE), r = random(4); return Float32Array.from({ length: n }, (_, i) => { const t = i / RATE; return (i < n * share ? vol(i / n) * [1, 2, 3, 4].reduce((a, h) => a + Math.sin(2 * Math.PI * 220 * h * t) / h, 0) * (1 + .15 * Math.sin(2 * Math.PI * 5 * t)) : 0) + (r() - .5) * .002; }); };
  const judged = (vol: (x: number) => number, shape: Swell, share?: number) => judgeSwell(held(vol, share), RATE, shape, 6.7), soft = .03, loud = .15;
  test('done well', () => { expect(judged((x) => (x < .5 ? soft : loud), 'step')).toBeNull(); expect(judged((x) => soft + (loud - soft) * x, 'grow')).toBeNull(); expect(judged((x) => loud - (loud - soft) * x, 'fade')).toBeNull(); });
  test('a quiet microphone makes no difference', () => expect(judged((x) => (soft + (loud - soft) * x) / 6, 'grow')).toBeNull());
  test('says what went wrong', () => { expect(judged(() => .1, 'grow')).toBe('Change more'); expect(judged((x) => loud - .1 * x, 'grow')).toBe('Faded'); expect(judged((x) => (x < .7 ? soft : loud), 'grow')).toBe('Too sudden'); expect(judged((x) => soft + .1 * x, 'grow', .5)).toBe('Let go early'); expect(judged(() => 0, 'fade')).toBe('Not heard'); });
});
