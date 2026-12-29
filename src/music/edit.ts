import type { Note, Song } from './types';
import { moveByStep } from './theory';

const byStart = (a: Note, b: Note) => a.start - b.start;
/** A person has settled this note, so it is no longer in doubt. */
const settled = ({ unsure: _, ...n }: Note): Note => n;
const change = (song: Song, id: string, f: (n: Note) => Note): Song => ({ ...song, notes: song.notes.map((n) => (n.id === id ? settled(f(n)) : n)) });

export const confirmNote = (song: Song, id: string) => change(song, id, (n) => n);
export const movePitch = (song: Song, id: string, direction: 1 | -1) => change(song, id, (n) => ({ ...n, midi: Math.max(36, Math.min(96, moveByStep(n.midi, song.key, direction))) }));

/** Longer pushes later notes along only when there is no room. Shorter leaves a rest. */
export function changeLength(song: Song, id: string, direction: 1 | -1): Song {
  const note = song.notes.find((n) => n.id === id);
  if (!note || (direction < 0 && note.len <= 0.5)) return song;
  const next = song.notes.filter((n) => n.start > note.start).sort(byStart)[0];
  const push = direction > 0 && next && note.start + note.len >= next.start;
  const out = change(song, id, (n) => ({ ...n, len: n.len + 0.5 * direction }));
  return push ? { ...out, notes: out.notes.map((n) => (n.start > note.start ? { ...n, start: n.start + 0.5 } : n)) } : out;
}

/** Removing leaves a rest, so other notes stay on their beats. Whole empty bars at the start are dropped. */
export function removeNotes(song: Song, ids: ReadonlySet<string>): Song {
  const notes = song.notes.filter((n) => !ids.has(n.id));
  const bar = (list: Note[]) => (list.length ? Math.floor(Math.min(...list.map((n) => n.start)) / song.beats) : 0);
  const empty = Math.max(0, bar(notes) - bar(song.notes)) * song.beats;
  return { ...song, notes: empty ? notes.map((n) => ({ ...n, start: n.start - empty })) : notes };
}
