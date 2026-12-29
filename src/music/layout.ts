import type { Note, Song } from './types';

/** One written symbol: a note may need several, tied together, to cross a bar line. */
export interface Glyph { note?: Note; start: number; len: number; tieIn: boolean; tieOut: boolean }
const VALUES = [4, 3, 2, 1.5, 1, 0.5];

function split(from: number, to: number, beats: number): [number, number][] {
  const out: [number, number][] = [];
  let at = from;
  while (at < to - 1e-6) {
    const bar = (Math.floor(at / beats) + 1) * beats, room = Math.min(bar, to) - at;
    let len = VALUES.find((v) => v <= room + 1e-6)!;
    // From an off-beat, first fill up to the beat so the pulse stays visible, unless one plain value fits.
    if (at % 1 && len !== room && room > 0.5) len = 0.5;
    out.push([at, len]); at += len;
  }
  return out;
}

/** Notes and rests, bar by bar. */
export function writeOut(song: Pick<Song, 'notes' | 'beats'>): Glyph[][] {
  const notes = [...song.notes].sort((a, b) => a.start - b.start), glyphs: Glyph[] = [];
  let at = 0;
  const rest = (from: number, to: number) => split(from, to, song.beats).forEach(([start, len]) => {
    // Rests are never dotted here: beginners meet them one plain value at a time.
    if (len === 3) glyphs.push({ start, len: 2, tieIn: false, tieOut: false }, { start: start + 2, len: 1, tieIn: false, tieOut: false });
    else if (len === 1.5) glyphs.push({ start, len: 1, tieIn: false, tieOut: false }, { start: start + 1, len: 0.5, tieIn: false, tieOut: false });
    else glyphs.push({ start, len, tieIn: false, tieOut: false });
  });
  for (const n of notes) {
    if (n.start > at) rest(at, n.start);
    const parts = split(n.start, n.start + n.len, song.beats);
    parts.forEach(([start, len], i) => glyphs.push({ note: n, start, len, tieIn: i > 0, tieOut: i < parts.length - 1 }));
    at = n.start + n.len;
  }
  const end = Math.max(1, Math.ceil(at / song.beats - 1e-6)) * song.beats;
  if (end > at) rest(at, end);
  const bars: Glyph[][] = Array.from({ length: end / song.beats }, () => []);
  glyphs.forEach((g) => bars[Math.floor(g.start / song.beats)].push(g));
  return bars;
}
