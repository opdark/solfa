import { describe, expect, it } from 'vitest';
import { assess } from '../src/audio/assess';
import { barTrouble, barsOf, doFor } from '../src/music/bars';
import { builtIn, library, sightId } from '../src/music/library';
import { dayOf, sightLevel, standings, streak, weakest, weekOf, type Score } from '../src/practice';
import { sing, type Tune } from './voice';
import type { Song } from '../src/music/types';

const tune = (s: Song): Tune => s.notes.map((n) => [n.midi, n.start, n.len]);
const take = (s: Song, sung = tune(s), style = {}) => { const v = sing(sung, s.bpm, 44100, { sound: 'doo', ...style }); return assess(s, v.pcm, v.rate, v.zero); };

describe('ready-made songs', () => {
  it.each(library('high'))('$name fills its bars and suits a voice', (s) => {
    const last = s.notes[s.notes.length - 1]; expect((last.start + last.len) % s.beats).toBe(0);
    s.notes.reduce((at, n) => { expect(n.start).toBeGreaterThanOrEqual(at); expect(n.start % .5).toBe(0); return n.start + n.len; }, 0);
    expect(Math.min(...s.notes.map((n) => n.midi))).toBeGreaterThanOrEqual(57); expect(Math.max(...s.notes.map((n) => n.midi))).toBeLessThanOrEqual(75);
    // The First Noel really does end on Mi. Every other tune comes home to Do.
    expect((last.midi - s.key) % 12).toBe(s.id === 'lib-noel' ? 4 : 0);
    const low = builtIn(s.id, 'low')!; expect(low.notes.map((n) => n.midi + 12)).toEqual(s.notes.map((n) => n.midi));
    expect(barsOf(low).map((b) => b.says)).toEqual(barsOf(s).map((b) => b.says));
  });
  it.each(library('low'))('$name is marked right when sung as written', (s) => {
    const r = take(s)!; expect(r.notes.filter((n) => n.kind === 'wrong')).toEqual([]);
  }, 20000);
});

describe('sight-singing', () => {
  const days = Array.from({ length: 200 }, (_, i) => dayOf(new Date(2026, 0, 1 + i, 12)));
  it.each([1, 2, 3])('level %i makes a fair new tune each day', (level) => {
    const seen = new Set<string>(), scale = [0, 2, 4, 5, 7, 9];
    for (const day of days) {
      const s = builtIn(sightId(day, level), 'high')!, at = s.notes.map((n) => scale.indexOf(n.midi - 60)), last = s.notes[s.notes.length - 1];
      expect(last.start + last.len).toBe(16); expect(at[0]).toBe(0); expect(at[at.length - 1]).toBe(0); expect(at).not.toContain(-1);
      expect(Math.max(...at.slice(1).map((x, i) => Math.abs(x - at[i])))).toBeLessThanOrEqual(level);
      expect(new Set(at).size).toBeGreaterThan(1); seen.add(tune(s).join());
    }
    expect(seen.size).toBeGreaterThan(100);
  });
  it('is the same all day', () => expect(builtIn('read-2026-05-01-2', 'high')).toEqual(builtIn('read-2026-05-01-2', 'high')));
  it('gets harder after good days, not during one', () => {
    const s = (day: string, level: 'secure' | 'nearly', i = 0): Score => ({ id: day + i, songId: `read-${day}-1`, createdAt: 0, skills: [{ skill: 'reading', level, detail: '' }, { skill: 'rhythm', level: 'secure', detail: '' }] });
    expect(sightLevel([s('2026-01-01', 'secure'), s('2026-01-01', 'secure', 1)], '2026-01-05')).toBe(1);
    expect(sightLevel([s('2026-01-01', 'secure'), s('2026-01-05', 'secure')], '2026-01-05')).toBe(1);
    expect(sightLevel([s('2026-01-01', 'secure'), s('2026-01-02', 'secure'), s('2026-01-03', 'nearly')], '2026-01-05')).toBe(2);
  });
});

describe('one bar at a time', () => {
  it('teaches repeated bars once and skips empty ones', () => {
    const bars = barsOf(builtIn('lib-twinkle', 'high')!); expect(bars.length).toBe(12); expect(new Set(bars.map((b) => b.says)).size).toBe(6);
    const held = barsOf({ ...builtIn('lib-buns', 'high')!, notes: [{ id: 'a', midi: 60, start: 2, len: 6 }, { id: 'b', midi: 62, start: 12, len: 1 }] });
    expect(held.map((b) => b.number)).toEqual([1, 4]); expect(held[0].song.notes[0].len).toBe(2);
  });
  it('hears silence as nothing', () => expect(barTrouble(builtIn('lib-buns', 'high')!, null)).toBe('Not heard. Move closer.'));
  it('puts Do under the tune', () => { expect(doFor(builtIn('lib-grace', 'high')!)).toBe(65); expect(doFor(builtIn('lib-buns', 'low')!)).toBe(48); });
});

describe('days and skills', () => {
  it('counts days in a row', () => {
    expect(streak(new Set(['2026-03-01', '2026-02-28', '2026-02-27', '2026-02-25']), '2026-03-01')).toBe(3);
    expect(streak(new Set(['2026-02-28']), '2026-03-01')).toBe(1); expect(streak(new Set(['2026-02-27']), '2026-03-01')).toBe(0);
    expect(weekOf('2026-03-01')).toEqual(['2026-02-23', '2026-02-24', '2026-02-25', '2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01']);
  });
  it('judges a skill by the last five takes', () => {
    const s = (levels: ('secure' | 'nearly' | 'practise' | null)[]) => levels.map((level, i): Score => ({ id: `${i}`, songId: 'x', createdAt: i, skills: [{ skill: 'rhythm', level, detail: '' }] }));
    const rhythm = (l: Parameters<typeof s>[0]) => standings(s(l)).find((x) => x.skill === 'rhythm')!;
    expect(rhythm(['practise', 'practise', 'practise', 'secure', 'secure', 'secure', 'nearly', 'secure']).level).toBe('secure');
    expect(rhythm(['secure', 'practise']).level).toBe('practise'); expect(rhythm([null]).level).toBe(null);
    expect(weakest(s(['practise']))).toBe('eighths'); expect(weakest(s(['secure']))).toBeUndefined();
  });
});
