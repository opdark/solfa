import type { Song } from './types';
import type { Report } from '../audio/assess';
import { pitchOf } from './theory';

/** Do, in the octave that sits under this tune. */
export function doFor(song: Pick<Song, 'notes' | 'key'>): number {
  const low = Math.min(...song.notes.map((n) => n.midi));
  return low + 5 - ((((low + 5 - song.key) % 12) + 12) % 12);
}

export interface Bar { /** Counted from 1. */ number: number; /** What the bar says. Bars that say the same are learned together, in any octave. */ says: string; song: Song }
/** The bars that have something new to sing. A note held over from the bar before belongs to that bar. */
export function barsOf(song: Song): Bar[] {
  const home = song.notes.length ? doFor(song) : 0, out = new Map<number, Song['notes']>();
  for (const n of [...song.notes].sort((a, b) => a.start - b.start)) {
    const bar = Math.floor(n.start / song.beats), start = n.start - bar * song.beats;
    out.set(bar, [...(out.get(bar) ?? []), { id: n.id, midi: n.midi, start, len: Math.min(n.len, song.beats - start) }]);
  }
  return [...out].map(([bar, notes]) => ({ number: bar + 1, says: notes.map((n) => `${n.midi - home}:${n.start}:${n.len}`).join(' '), song: { ...song, bpm: Math.min(80, song.bpm), notes, recordingId: undefined } }));
}

/** What to fix after singing one bar, or null when it was sung as written. */
export function barTrouble(bar: Song, report: Report | null): string | null {
  if (!report) return 'Not heard. Move closer.';
  const pitch = report.skills.find((s) => s.skill === 'pitch')!;
  const wrong = report.notes.find((n) => n.kind === 'wrong');
  if (wrong) return `${pitchOf(bar.notes.find((n) => n.id === wrong.id)!.midi, bar.key).name}: ${wrong.issues[0].toLowerCase().replace(/as (.)/, (_, c: string) => `as ${c.toUpperCase()}`)}`;
  return pitch.level === 'practise' ? pitch.detail : null;
}
