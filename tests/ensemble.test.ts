import { describe, expect, test } from 'vitest';
import { assess } from '../src/audio/assess';
import { CHORDS, chordQuestions, conceptOf, endingQuestions } from '../src/lessons/content';
import { judgeBlend, judgeSight } from '../src/lessons/judge';
import { CHORD_WALKS, HOLD_CHORDS, MODE_TUNES, PHRASE_ENDS, TRIAD, endingSong, holdSong, modeTones, spellSong, walkSong } from '../src/music/choir';
import { minorTune } from '../src/music/library';
import type { Song } from '../src/music/types';
import { random, sing, type Tune } from './voice';

const each = (n: number) => Array.from({ length: n }, (_, i) => i), tune = (n: Song['notes']): Tune => n.map((x) => [x.midi, x.start, x.len]);
const at = (n: Song['notes'], b: number) => n.find((x) => x.start <= b && b < x.start + x.len)!.midi, end = (n: Song['notes']) => n[n.length - 1].start + n[n.length - 1].len;
const triad = (pitches: number[]) => ['0,4,7', '0,5,9', '2,7,11', '0,4,9', '2,5,9'].includes([...new Set(pitches.map((p) => p % 12))].sort((a, b) => a - b).join());

test('every random set is complete and fair', () => {
  for (let seed = 1; seed < 300; seed++) {
    const c = chordQuestions(random(seed)), e = endingQuestions(PHRASE_ENDS, random(seed));
    expect(c.length).toBe(conceptOf('chords')!.of); expect(c.every((x, i) => x !== c[i - 1])).toBe(true); for (const k of each(3)) expect(c.filter((x) => x === k).length).toBeGreaterThan(1);
    expect(e.length).toBe(conceptOf('cadences')!.of); expect(e.filter((x) => x.open).length).toBe(4);
  }
  for (const c of CHORDS) expect(TRIAD[c.name].map((m) => m - 60)).toEqual(c.notes);
});
test('chords are true, and phrases end where they should', () => {
  for (const i of each(CHORD_WALKS)) for (const n of walkSong(i).notes) expect(triad([n.midi, ...n.with!]), walkSong(i).id).toBe(true);
  for (const i of each(PHRASE_ENDS)) for (const open of [false, true]) {
    const s = endingSong(i, open), under = s.others![0].notes; expect(end(s.notes)).toBe(16); expect(end(under)).toBe(16);
    expect(under[under.length - 1].midi % 12, s.id).toBe(open ? 7 : 0); expect([open ? [2, 11] : [0]][0]).toContain(s.notes[s.notes.length - 1].midi % 12);
    // The tune belongs to its chord on every strong beat.
    for (let b = 0; b < 16; b += 2) { const c = under.find((n) => n.start <= b && b < n.start + n.len)!; expect([c.midi, ...c.with!].map((m) => m % 12), `${s.id} beat ${b + 1}`).toContain(at(s.notes, b) % 12); }
  }
  for (const i of each(MODE_TUNES)) { const a = modeTones(i, false), b = modeTones(i, true); expect(a.map((t) => t.at)).toEqual(b.map((t) => t.at)); expect(a.some((t, k) => t.midi !== b[k].midi), `shape ${i}`).toBe(true); }
});
test('minor tunes start and end on La and stay in the scale', () => {
  for (let i = 0; i < 60; i++) { const s = minorTune(`m${i}`, 'high'); expect(s.notes[0].midi).toBe(57); expect(s.notes[s.notes.length - 1].midi).toBe(57); expect(end(s.notes)).toBe(16); for (const n of s.notes) expect([9, 11, 0, 2, 4, 5]).toContain(n.midi % 12); }
});

for (const [what, songs] of [['chords sung note by note', each(3).map((i) => spellSong(i, 'high'))], ['four minor tunes', each(4).map((i) => minorTune(`t${i}`, 'high'))], ['four more minor tunes', each(4).map((i) => minorTune(`t${i + 4}`, 'high'))]] as const) test(`marks ${what} right`, () => {
  for (const s of songs) { const v = sing(tune(s.notes), s.bpm, 22050, { sound: 'doo' }), r = assess(s, v.pcm, v.rate, v.zero)!; expect(judgeSight(r).slice(0, 3).filter((x) => !x.ok), s.id).toEqual([]); }
});

describe('blend', () => {
  const held = (s: Song, { from = .1, to = 7.9, cents = 0, shape = (_: number): number => 1, by = 0 } = {}) => {
    const beat = 60 / s.bpm, rate = 22050, zero = 1.2, pcm = new Float32Array(Math.ceil((zero + 12 * beat) * rate)), hz = 440 * 2 ** ((s.notes[0].midi + by + cents / 100 - 69) / 12), rnd = random(3); let phase = 0;
    for (let i = 0; i < pcm.length; i++) { const t = i / rate, b = (t - zero) / beat; pcm[i] = (rnd() - .5) * .002; if (b < from || b > to) continue; phase += (hz * 2 ** (.02 * Math.sin(33 * t))) / rate; const edge = Math.min(1, (b - from) / .08, (to - b) / .08); for (let h = 1; h < 7; h++) pcm[i] += .12 * edge * shape((b - from) / (to - from)) * Math.sin(2 * Math.PI * h * phase) / h; }
    return { pcm, rate, zero };
  };
  const words = (s: Song, grows: boolean, o = {}) => { const t = held(s, o); return judgeBlend(s, t.pcm, t.rate, t.zero, grows).map((x) => x.detail); };
  test('right when it matches, in either octave', () => { for (const i of each(HOLD_CHORDS)) for (const by of [0, -12]) { const a = held(holdSong(i, false, 'high'), { by }), b = held(holdSong(i, true, 'high'), { by, shape: (x) => .2 + .8 * x }); expect(judgeBlend(holdSong(i, false, 'high'), a.pcm, a.rate, a.zero, false).every((x) => x.ok), `${i}`).toBe(true); expect(judgeBlend(holdSong(i, true, 'high'), b.pcm, b.rate, b.zero, true).every((x) => x.ok), `${i}`).toBe(true); } });
  test('says what stood out', () => {
    const s = holdSong(0, false, 'high');
    expect(words(s, false, { from: 1.2 })[0]).toBe('Late'); expect(words(s, false, { from: -.8 })[0]).toBe('Early'); expect(words(s, false, { cents: 45 })[1]).toMatch(/4\d cents high/); expect(words(s, false, { cents: 300 })[1]).toBe('Another note');
    expect(words(s, false, { shape: (x: number) => .2 + .8 * x })[2]).toBe('Got louder'); expect(words(s, true, {})[2]).toBe('Grow more'); expect(words(s, true, { shape: (x: number) => 1 - .8 * x })[2]).toBe('Faded');
    expect(words(s, false, { to: 9.5 })[3]).toBe('Held too long'); expect(words(s, false, { to: 5 })[3]).toBe('Let go early'); expect(judgeBlend(s, new Float32Array(40000), 22050, 1.2, false).every((x) => x.detail === 'Not heard')).toBe(true);
  });
});
