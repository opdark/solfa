import type { Note } from '../music/types';
import { findKey } from '../music/theory';
import { trackPitch, type Frame } from './pitch';

/** A note as it was sung, before it is placed on the beat. */
export interface Sung {
  midi: number;
  /** The pitch as sung, before any tuning is taken off. */
  exact: number;
  from: number;
  to: number;
  unsure?: string;
}

export interface Transcription {
  notes: Note[];
  key: number;
  bpm: number;
  tuning: number;
}

const HOP = 0.01;
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
const quantile = (v: number[], q: number) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0; };

/** Drop frames that are too quiet to be the singer, and smooth out single-frame octave jumps. */
function clean(frames: Frame[]): (number | null)[] {
  const levels = frames.map((f) => f.rms);
  const gate = Math.max(0.002, Math.min(quantile(levels, 0.1) * 2.5, quantile(levels, 0.95) * 0.3), quantile(levels, 0.95) * 0.07);
  const raw = frames.map((f) => (f.rms >= gate ? f.midi : null));
  return raw.map((m, i) => {
    if (m === null) return null;
    const near = raw.slice(Math.max(0, i - 3), i + 4).filter((x): x is number => x !== null);
    return near.length >= 4 ? median(near) : m;
  });
}

/** How far the singer sits from concert pitch, taken from the steady parts of the voice. */
function findTuning(pitch: (number | null)[]): number {
  let x = 0, y = 0;
  for (let i = 3; i < pitch.length - 3; i++) {
    const a = pitch[i - 3], b = pitch[i], c = pitch[i + 3];
    if (a === null || b === null || c === null || Math.abs(a - b) > 0.25 || Math.abs(c - b) > 0.25) continue;
    x += Math.cos(2 * Math.PI * b); y += Math.sin(2 * Math.PI * b);
  }
  return x || y ? Math.atan2(y, x) / (2 * Math.PI) : 0;
}

/**
 * The steadiest path through the semitones. Changing note has a price, so vibrato and
 * scoops stay inside one note while a real change of pitch still wins.
 */
function bestPath(pitch: number[]): number[] {
  const low = Math.floor(Math.min(...pitch)) - 1, count = Math.ceil(Math.max(...pitch)) + 2 - low;
  const PRICE = 3.2;
  let cost = new Float64Array(count);
  const from: Int16Array[] = [];
  pitch.forEach((p, i) => {
    let cheapest = 0;
    for (let s = 1; s < count; s++) if (cost[s] < cost[cheapest]) cheapest = s;
    const next = new Float64Array(count), back = new Int16Array(count);
    for (let s = 0; s < count; s++) {
      const off = Math.abs(p - (low + s));
      const jump = cost[cheapest] + (i ? PRICE : 0);
      back[s] = cost[s] <= jump ? s : cheapest;
      next[s] = Math.min(cost[s], jump) + Math.min(off * off, 1.5) * 0.9;
    }
    cost = next; from.push(back);
  });
  let s = 0;
  for (let i = 1; i < count; i++) if (cost[i] < cost[s]) s = i;
  const path = new Array(pitch.length);
  for (let i = pitch.length - 1; i >= 0; i--) { path[i] = low + s; s = from[i][s]; }
  return path;
}

/** Places where the voice dips and returns on one pitch: "la la la". */
function dips(level: number[], from: number, to: number): number[] {
  const cuts: number[] = [];
  const reach = 14;
  for (let i = from + 7; i < to - 7; i++) {
    const near = level.slice(Math.max(from, i - 4), Math.min(to, i + 5));
    if (level[i] > Math.min(...near)) continue;
    const before = Math.max(...level.slice(Math.max(from, i - reach), i)), after = Math.max(...level.slice(i + 1, Math.min(to, i + reach + 1)));
    if (level[i] < 0.6 * Math.min(before, after) && (!cuts.length || i - cuts[cuts.length - 1] > 9)) cuts.push(i);
  }
  return cuts;
}

/** Split a recording into the separate notes that were sung. */
export function findNotes(frames: Frame[]): { sung: Sung[]; tuning: number } {
  const pitch = clean(frames);
  const tuning = findTuning(pitch);
  const level = frames.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 1); j <= Math.min(frames.length - 1, i + 1); j++) { s += frames[j].rms; n++; } return s / n; });
  // Bridge single dropped frames.
  for (let i = 1; i < pitch.length - 2; i++) if (pitch[i] === null && pitch[i - 1] !== null) {
    const next = pitch[i + 1] ?? pitch[i + 2];
    if (next !== null && Math.abs(next - pitch[i - 1]!) < 0.6) pitch[i] = pitch[i - 1];
  }
  const sung: Sung[] = [];
  for (let i = 0; i < pitch.length;) {
    if (pitch[i] === null) { i++; continue; }
    let end = i;
    while (end < pitch.length && pitch[end] !== null) end++;
    if (end - i >= 7) {
      const run = pitch.slice(i, end).map((p) => p! - tuning);
      const path = bestPath(run);
      let pieces: [number, number][] = [];
      for (let a = 0; a < path.length;) {
        let b = a;
        while (b < path.length && path[b] === path[a]) b++;
        let at = a;
        for (const cut of dips(level, i + a, i + b)) { pieces.push([at, cut - i]); at = cut - i; }
        pieces.push([at, b]);
        a = b;
      }
      // Fold slides and flickers into the note beside them.
      for (let k = 0; k < pieces.length;) {
        const [a, b] = pieces[k];
        if (b - a >= 9 || pieces.length === 1) { k++; continue; }
        if (k + 1 < pieces.length) pieces[k + 1][0] = a; else pieces[k - 1][1] = b;
        pieces.splice(k, 1);
        k = Math.max(0, k - 1);
      }
      for (const [a, b] of pieces) {
        if (b - a < 8) continue;
        // Judge pitch on the settled middle, away from the scoop in and the release.
        const trim = Math.min(Math.floor((b - a) * 0.25), 15);
        const body = run.slice(a + trim, b - Math.floor(trim / 2));
        const centre = median(body), midi = Math.round(centre);
        const wander = median(body.map((p) => Math.abs(p - centre)));
        const between = Math.abs(centre - midi);
        const note: Sung = { midi, exact: centre + tuning, from: frames[i + a].t, to: frames[i + b - 1].t + HOP };
        if (between > 0.34) note.unsure = 'Between two notes';
        else if (wander > 0.4) note.unsure = 'Your voice slid';
        else if (b - a < 12) note.unsure = 'Very short';
        sung.push(note);
      }
    }
    i = end;
  }
  return { sung, tuning };
}

let serial = 0;
export const newId = () => Date.now().toString(36) + (serial++).toString(36) + Math.random().toString(36).slice(2, 6);

/** Put sung notes on the beat. `zero` is when beat 1 sounded, `bpm` is the speed of the count-in. */
export function placeOnBeat(sung: Sung[], bpm: number, zero: number): { notes: Note[]; bpm: number } {
  const beat = 60 / bpm;
  const heard = sung.filter((s) => s.from > zero - beat * 1.4);
  if (!heard.length) return { notes: [], bpm };
  const at = heard.map((s) => (s.from - zero) / beat);
  // People drift from the count-in, come in early or late, and microphones add delay.
  // Find the speed and offset that fit best, preferring one where notes begin on the beat.
  let best = { score: Infinity, speed: 1, offset: 0 };
  for (let speed = 0.86; speed <= 1.161; speed += 0.01)
    for (let offset = -0.7; offset <= 0.901; offset += 0.02) {
      let error = 0;
      for (const a of at) {
        const x = (a - offset) * speed, grid = Math.round(x * 2) / 2;
        error += Math.min(Math.abs(x - grid), 0.25) ** 2 + (Number.isInteger(grid) ? 0 : 0.0035);
      }
      const score = error / at.length + ((speed - 1) / 0.06) ** 2 * 0.0025 + ((offset - 0.08) / 0.4) ** 2 * 0.0014;
      if (score < best.score) best = { score, speed, offset };
    }
  const position = (t: number) => ((t - zero) / beat - best.offset) * best.speed;
  let drift = 0;
  const starts = heard.map((s) => {
    const x = position(s.from) - drift, grid = Math.round(x * 2) / 2;
    drift += Math.max(-0.2, Math.min(0.2, x - grid)) * 0.3;
    return { grid, x, drift };
  });
  // Someone who starts early still means their first note to open the song.
  const early = Math.max(0, Math.ceil(-starts[0].grid));
  starts.forEach((s) => { s.grid += early; s.drift -= early; });
  const notes: Note[] = [];
  starts.forEach((s, i) => {
    let start = s.grid;
    const previous = notes[notes.length - 1];
    if (previous && start <= previous.start) start = previous.start + 0.5;
    if (previous && previous.start + previous.len > start) previous.len = start - previous.start;
    const end = position(heard[i].to) - s.drift;
    const next = starts[i + 1]?.grid;
    // Voices let go a little early, so lean towards the longer length.
    let len = Math.max(0.5, Math.round((end - start + 0.12) * 2) / 2);
    // A breath between notes is not a rest.
    if (next !== undefined && next > start && (next - end < 0.55 || start + len > next)) len = next - start;
    // A final note usually fades before its full length.
    if (next === undefined && len > 1 && !Number.isInteger(len)) len = Math.ceil(len);
    notes.push({ id: newId(), midi: heard[i].midi, start, len, src: [heard[i].from, heard[i].to], ...(heard[i].unsure ? { unsure: heard[i].unsure } : {}) });
  });
  return { notes, bpm: Math.round(bpm * best.speed) };
}

export function transcribe(pcm: Float32Array, rate: number, bpm: number, zero: number, beats: number): Transcription {
  const { sung, tuning } = findNotes(trackPitch(pcm, rate));
  const placed = placeOnBeat(sung, bpm, zero);
  const notes = placed.notes;
  // Drop whole empty bars before the singer came in.
  const empty = notes.length ? Math.floor(notes[0].start / beats) * beats : 0;
  notes.forEach((n) => (n.start -= empty));
  return { notes, bpm: placed.bpm, tuning, key: findKey(notes) };
}
