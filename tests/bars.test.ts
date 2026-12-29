import { expect, it } from 'vitest';
import { assess } from '../src/audio/assess';
import { barTrouble, barsOf } from '../src/music/bars';
import { library } from '../src/music/library';
import type { Song } from '../src/music/types';
import { sing, type Tune } from './voice';

const tune = (s: Song): Tune => s.notes.map((n) => [n.midi, n.start, n.len]);
const take = (s: Song, sung: Tune, style = {}) => { const v = sing(sung, s.bpm, 44100, { sound: 'doo', ...style }); return assess(s, v.pcm, v.rate, v.zero); };
const bars = (s: Song) => { const seen = new Set<string>(); return barsOf(s).filter((b) => !seen.has(b.says) && seen.add(b.says)); };

it.each(library('high'))('every bar of $name passes when sung well, in either octave', (s) => {
  expect(bars(s).flatMap(({ number, song }, i) => { const t = barTrouble(song, take(song, tune(song), { low: i % 2 === 1, seed: i + 1 })); return t ? [`${number}: ${t}`] : []; })).toEqual([]);
}, 20000);
it.each(library('high'))('a wrong note is caught in every bar of $name', (s) => {
  expect(bars(s).flatMap(({ number, song }, i) => { const sung = tune(song), k = i % sung.length; sung[k] = [sung[k][0] + 3, sung[k][1], sung[k][2]]; return barTrouble(song, take(song, sung, { seed: i + 1 })) ? [] : [number]; })).toEqual([]);
}, 20000);
