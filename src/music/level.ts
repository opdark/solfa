import type { Note, Song } from './types';

/** Many voices at once are each a little softer, so that together they stay clear. */
export const fullness = (notes: Note[]) => { const at = (b: number) => notes.filter((n) => n.start <= b && b < n.start + n.len).length, most = Math.max(1, ...notes.map((n) => at(n.start))); return most > 2 ? 1.5 / most : 1; };
const LEVEL = { p: .16, mp: .35, mf: .62, f: 1.1 };
/** How loud a tune is at one moment, when it says. */
export function levelAt(song: Song, beat: number): number {
  const l = [...song.loudness!].reverse().find((x) => x.at <= beat + 1e-6); if (!l) return LEVEL.mf;
  if (l.sign !== '<' && l.sign !== '>') return LEVEL[l.sign];
  const done = Math.min(1, (beat - l.at) / (l.to! - l.at)); return LEVEL.p + (LEVEL.f - LEVEL.p) * (l.sign === '<' ? done : 1 - done);
}
