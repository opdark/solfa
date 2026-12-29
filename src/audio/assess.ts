import type { Note, Song } from '../music/types';
import { pitchOf } from '../music/theory';
import { trackPitch, type Frame } from './pitch';
import { findNotes, type Sung } from './transcribe';

export type Skill = 'reading' | 'pitch' | 'rhythm' | 'length' | 'pace' | 'tone';
export type Level = 'secure' | 'nearly' | 'practise';
export interface SkillResult { skill: Skill; /** Null when the take gave nothing to judge it by. */ level: Level | null; detail: string }
export interface NoteResult {
  id: string;
  /** A reading slip is a different note; everything else is the right note, sung imperfectly. */
  kind: 'right' | 'off' | 'wrong';
  issues: string[];
  /** Where it was sung, in seconds of the take. */
  heard?: [number, number];
}
export interface Report { skills: SkillResult[]; notes: NoteResult[]; /** How late the first note came against the count, in beats. */ entry?: number }

const IN_TUNE = 0.35;
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));
const level = (share: number): Level => (share >= 0.9 ? 'secure' : share >= 0.7 ? 'nearly' : 'practise');

/** The written note the voice landed nearest to: a note of the scale, or the one asked for. */
function nearestNote(pitch: number, wanted: number, key: number): number {
  let best = wanted;
  for (let m = Math.floor(pitch) - 2; m <= pitch + 3; m++)
    if ([0, 2, 4, 5, 7, 9, 11].includes((((m - key) % 12) + 12) % 12) && Math.abs(m - pitch) < Math.abs(best - pitch) - 1e-6) best = m;
  return best;
}

interface Clock { /** When beat 0 fell, in seconds. */ origin: number; /** Seconds per beat. */ beat: number }

/** Pair written notes with sung ones, in order, allowing for missed, wrong and extra notes. */
function pair(notes: Note[], sung: Sung[], shift: number, clock: Clock): { match: (number | null)[]; cost: number } {
  const n = notes.length, m = sung.length, MISSED = 1;
  const cost = Array.from({ length: n + 1 }, () => new Float64Array(m + 1)), step = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
  const extra = (s: Sung) => 0.1 + 0.6 * Math.min(1, (s.to - s.from) / clock.beat / 0.5);
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    if (!i && !j) continue;
    let best = Infinity, how = 0;
    if (i && cost[i - 1][j] + MISSED < best) { best = cost[i - 1][j] + MISSED; how = 1; }
    if (j && cost[i][j - 1] + extra(sung[j - 1]) < best) { best = cost[i][j - 1] + extra(sung[j - 1]); how = 2; }
    if (i && j) {
      const note = notes[i - 1], s = sung[j - 1];
      const off = Math.abs(s.exact - shift - note.midi), late = Math.abs((s.from - clock.origin) / clock.beat - note.start);
      const c = cost[i - 1][j - 1] + Math.min(0.8, off * 0.5) + Math.min(1, late / 2) * 0.6;
      if (c < best) { best = c; how = 3; }
    }
    cost[i][j] = best; step[i][j] = how;
  }
  const match: (number | null)[] = new Array(n).fill(null);
  for (let i = n, j = m; i || j;) { const how = step[i][j]; if (how === 3) { match[--i] = --j; } else if (how === 1) i--; else j--; }
  return { match, cost: cost[n][m] };
}

/** The singer's own steady beat through the notes that were heard, with full stops taken out. */
function follow(at: { beat: number; time: number }[], beat: number, zero: number) {
  const time = at.map((p) => p.time);
  let stops = 0;
  const gap = (i: number) => time[i + 1] - time[i] - (at[i + 1].beat - at[i].beat) * beat;
  for (let i = 0; i + 1 < at.length; i++) {
    const lost = gap(i);
    if (lost < 0.8 * beat) continue;
    // One late note that is caught up afterwards is a timing slip, not a stop.
    if (i + 2 < at.length && gap(i + 1) < -0.5 * lost) continue;
    stops++;
    for (let k = i + 1; k < time.length; k++) time[k] -= lost;
  }
  let pace = beat;
  if (at.length >= 4) {
    const slopes: number[] = [];
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) if (at[j].beat - at[i].beat >= 2) slopes.push((time[j] - time[i]) / (at[j].beat - at[i].beat));
    if (slopes.length) pace = clamp(median(slopes), beat * 0.7, beat * 1.4);
  }
  const origin = at.length ? median(at.map((p, i) => time[i] - p.beat * pace)) : zero;
  return { time, stops, clock: { origin, beat: pace } };
}

/** How far a held note drifted, in semitones, and how much of its loudness it kept at its weakest. */
export function steadiness(frames: Frame[], s: Pick<Sung, 'from' | 'to' | 'exact'>): { drift: number; fade: number } {
  const length = s.to - s.from, trim = Math.max(0.15, length * 0.15);
  const own = frames.filter((f) => f.t >= s.from + trim && f.t <= s.to - trim);
  const smooth = (v: number[], reach: number) => v.slice(reach, v.length - reach).map((_, i) => { let t = 0; for (let k = i; k <= i + 2 * reach; k++) t += v[k]; return t / (2 * reach + 1); });
  // Averaging over one swing of vibrato leaves only the slower drift.
  const pitch = smooth(own.filter((f) => f.midi !== null && Math.abs(f.midi - s.exact) < 1.5).map((f) => f.midi!), 9);
  const loud = smooth(own.map((f) => f.rms), 9);
  return { drift: pitch.length ? Math.max(...pitch) - Math.min(...pitch) : 0, fade: loud.length ? Math.min(...loud) / Math.max(...loud) : 1 };
}
function hold(frames: Frame[], s: Sung): string | null {
  const { drift, fade } = steadiness(frames, s);
  return drift > 0.5 ? 'Wavered' : fade < 0.3 ? 'Faded' : null;
}

/** Compare a take with the written notes. Returns null when no singing was heard. */
export function assess(song: Song, pcm: Float32Array, rate: number, zero: number): Report | null {
  const frames = trackPitch(pcm, rate), beat = 60 / song.bpm;
  const notes = [...song.notes].sort((a, b) => a.start - b.start);
  const sung = findNotes(frames).sung.filter((s) => s.from > zero - beat * 1.4);
  if (!sung.length || !notes.length) return null;

  // Any octave is fine. A different Do is only believed when it explains the singing far better.
  let clock: Clock = { origin: zero, beat }, shift = 0, best = Infinity;
  for (let s = -30; s <= 30; s++) {
    const cost = pair(notes, sung, s, clock).cost + (s % 12 ? 0.8 + notes.length * 0.12 : 0) + Math.abs(s) * 0.001;
    if (cost < best) { best = cost; shift = s; }
  }
  let match: (number | null)[] = [], tuning = 0, timing = follow([], beat, zero);
  for (let pass = 0; pass < 3; pass++) {
    match = pair(notes, sung, shift + tuning, clock).match;
    const near = notes.flatMap((n, i) => { const d = match[i] === null ? 9 : sung[match[i]!].exact - shift - n.midi; return Math.abs(d) < 0.8 ? [d] : []; });
    tuning = near.length ? clamp(median(near), -0.5, 0.5) : 0;
    timing = follow(notes.flatMap((n, i) => (match[i] === null ? [] : [{ beat: n.start, time: sung[match[i]!].from }])), beat, zero);
    clock = timing.clock;
  }
  const heardCount = match.filter((j) => j !== null).length;
  if (!heardCount) return null;

  // Every microphone adds a little delay, so a small constant lateness is not the singer's.
  const entrance = timing.clock.origin - zero, unexplained = entrance - clamp(entrance, -0.12, 0.3);
  const tolerance = clamp(timing.clock.beat * 0.15, 0.07, 0.12);
  const count = { right: 0, tuned: 0, timed: 0, placed: 0, held: 0, holdable: 0, steady: 0, long: 0 };
  const used = new Set(match);
  const longest = Math.max(...notes.map((n) => n.len)), longFrom = Math.min(2, longest);
  let k = -1, covering: { to: number; midi: number } | null = null;

  const results = notes.map((note, i): NoteResult => {
    const j = match[i], end = timing.clock.origin + (note.start + note.len / 2) * timing.clock.beat;
    if (j === null) {
      if (covering && covering.midi === note.midi && covering.to > end) { count.right++; count.tuned++; return { id: note.id, kind: 'off', issues: ['Joined to the note before'] }; }
      covering = null;
      return { id: note.id, kind: 'wrong', issues: ['Not heard'] };
    }
    k++;
    const s = { ...sung[j] }, issues: string[] = [];
    // A held note that dipped in the middle is still one note.
    let broke = false;
    for (let e = j + 1; e < sung.length && !used.has(e) && Math.abs(sung[e].exact - s.exact) < 0.6 && sung[e].from - s.to < 0.35; e++) { broke ||= sung[e].from - s.to > 0.12; s.to = sung[e].to; }
    const pitch = s.exact - shift - tuning, landed = nearestNote(pitch, note.midi, song.key), off = pitch - note.midi, wrong = landed !== note.midi;
    if (wrong) issues.push(`Sung as ${pitchOf(landed, song.key).name}`);
    else {
      count.right++;
      if (Math.abs(off) <= IN_TUNE) count.tuned++; else issues.push(`${Math.round(Math.abs(off) * 100)} cents ${off > 0 ? 'high' : 'low'}`);
    }
    const late = timing.time[k] - (timing.clock.origin + note.start * timing.clock.beat) + (i === 0 ? unexplained : 0);
    count.placed++;
    if (Math.abs(late) <= tolerance) count.timed++; else issues.push(late > 0 ? 'Late' : 'Early');

    const next = notes[i + 1], joins = next && match[i + 1] === null && next.midi === note.midi;
    if (!joins) {
      const held = (s.to - s.from) / timing.clock.beat, short = Math.min(0.5 * note.len, Math.max(0.35, 0.15 * note.len));
      const rest = next && next.start - note.start - note.len > 0.01;
      count.holdable++;
      // Coming in late is already counted; what matters here is letting go too soon.
      if (held + Math.max(0, late / timing.clock.beat) < note.len - short) issues.push('Too short'); else if (rest && held > note.len + 0.4) issues.push('Too long'); else count.held++;
    }
    if (note.len >= longFrom && s.to - s.from > 0.6) {
      const trouble = broke ? 'Broke off' : hold(frames, s);
      count.long++;
      if (trouble) issues.push(trouble); else count.steady++;
    }
    covering = { to: s.to, midi: note.midi };
    return { id: note.id, kind: wrong ? 'wrong' : issues.length ? 'off' : 'right', issues, heard: [s.from, s.to] };
  });

  // Good timing on a handful of notes does not show the skill is secure.
  const cap = (l: Level): Level => (heardCount < notes.length / 2 && l === 'secure' ? 'nearly' : l);
  const lower = (l: Level, most: Level): Level => (l === 'practise' || most === 'practise' ? 'practise' : l === 'nearly' || most === 'nearly' ? 'nearly' : 'secure');
  const moved = ((shift % 12) + 18) % 12 - 6, flat = Math.round(Math.abs(tuning) * 100);
  const { right, tuned, timed, placed, held, holdable, steady, long } = count;
  const speed = beat / timing.clock.beat - 1, percent = Math.round(Math.abs(speed) * 100), { stops } = timing;
  const drift = `${percent}% too ${speed > 0 ? 'fast' : 'slow'}`;
  const skills: SkillResult[] = [
    { skill: 'reading', level: level(right / notes.length), detail: `${right} of ${notes.length} notes right` },
    right ? {
      skill: 'pitch', level: lower(cap(level(tuned / right)), moved ? 'practise' : flat > 25 ? 'nearly' : 'secure'),
      detail: moved ? `Started ${Math.abs(moved)} semitone${Math.abs(moved) === 1 ? '' : 's'} ${moved > 0 ? 'above' : 'below'} Do` : flat > 25 ? `${flat} cents ${tuning > 0 ? 'high' : 'low'} throughout` : `${tuned} of ${right} in tune`,
    } : { skill: 'pitch', level: null, detail: 'No right notes to judge' },
    { skill: 'rhythm', level: cap(level(timed / placed)), detail: `${timed} of ${placed} on time` },
    holdable ? { skill: 'length', level: cap(level(held / holdable)), detail: `${held} of ${holdable} held in full` } : { skill: 'length', level: null, detail: 'Nothing to judge' },
    heardCount < 4 ? { skill: 'pace', level: null, detail: 'Too few notes to judge' }
      : { skill: 'pace', level: cap(stops > 1 || percent > 10 ? 'practise' : stops || percent > 4 ? 'nearly' : 'secure'), detail: stops ? `Stopped ${stops === 1 ? 'once' : `${stops} times`}` : percent > 4 ? drift : 'Steady' },
    long ? { skill: 'tone', level: cap(level(steady / long)), detail: `${steady} of ${long} long note${long === 1 ? '' : 's'} steady` } : { skill: 'tone', level: null, detail: 'No long notes heard' },
  ];
  const first = results[0].heard;
  return { skills, notes: results, ...(first ? { entry: (first[0] - zero) / beat - notes[0].start } : {}) };
}
