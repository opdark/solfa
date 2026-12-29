import type { Song } from '../music/types';
import { pitchOf, sounded } from '../music/theory';
import { midiToHz, trackPitch } from '../audio/pitch';
import { findNotes } from '../audio/transcribe';
import type { Hit } from '../audio/beats';
import { steadiness, type Report, type Skill } from '../audio/assess';

/** One line of a challenge's result. */
export interface Item { label: string; ok: boolean; detail: string }

const middle = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];

export interface Press { down: number; up: number }
/** Compare presses with a rhythm. Everything is in beats. Returns the first thing to fix, or null when it was right. */
export function judgeTaps(notes: { start: number; len: number }[], presses: Press[]): string | null {
  if (!presses.length) return 'No taps';
  const nearest = (p: Press) => notes.reduce((a, b) => (Math.abs(b.start - p.down) < Math.abs(a.start - p.down) ? b : a));
  // Screens and speakers add a small, constant delay that is not the player's.
  const delay = Math.max(-0.1, Math.min(0.2, middle(presses.map((p) => p.down - nearest(p).start))));
  const left = presses.map((p) => ({ down: p.down - delay, up: p.up - delay }));
  for (const [i, n] of notes.entries()) {
    const at = left.findIndex((p) => Math.abs(p.down - n.start) < 0.5), name = `Note ${i + 1}`;
    if (at < 0) return `${name} missed`;
    const [p] = left.splice(at, 1), off = p.down - n.start, held = p.up - p.down;
    if (Math.abs(off) > 0.2) return `${name} ${off > 0 ? 'late' : 'early'}`;
    if (held < n.len - Math.max(0.5, 0.2 * n.len)) return `${name} too short`;
    if (held > n.len + 0.4) return `${name} too long`;
  }
  return left.length ? 'Extra tap' : null;
}

/** How far from the note the voice settled, in semitones, in whichever octave was sung. Null when nothing was heard. */
export function sungOff(pcm: Float32Array, rate: number, target: number): number | null {
  const { sung } = findNotes(trackPitch(pcm, rate));
  if (!sung.length) return null;
  // People slide to the note, so the last settled pitch is the answer.
  const settled = sung.filter((s) => s.to - s.from >= 0.3), s = settled.length ? settled[settled.length - 1] : sung.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a));
  const off = s.exact - target;
  return off - 12 * Math.round(off / 12);
}
export const IN_TUNE = 0.5;
export const inWords = (off: number | null) => (off === null ? 'Not heard' : Math.abs(off) <= IN_TUNE ? 'In tune' : Math.abs(off) < 1 ? `A little ${off > 0 ? 'high' : 'low'}` : `Too ${off > 0 ? 'high' : 'low'}`);

/** A long held note: how long, how level, and how even the breath was. */
export function judgeHold(pcm: Float32Array, rate: number, beat: number, beats: number): Item[] {
  const frames = trackPitch(pcm, rate), { sung } = findNotes(frames);
  if (!sung.length) return [{ label: 'Length', ok: false, detail: 'Not heard' }, { label: 'Pitch', ok: false, detail: 'Not heard' }, { label: 'Breath', ok: false, detail: 'Not heard' }];
  // Join pieces of one breath, then judge the longest.
  const runs = [{ ...sung[0] }];
  for (const s of sung.slice(1)) { const r = runs[runs.length - 1]; if (s.from - r.to < 0.25 && Math.abs(s.exact - r.exact) < 1.6) r.to = s.to; else runs.push({ ...s }); }
  const run = runs.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a)), held = (run.to - run.from) / beat;
  const inside = frames.filter((f) => f.t >= run.from && f.t <= run.to && f.midi !== null && Math.abs(f.midi - run.exact) < 3).map((f) => f.midi!);
  const { drift, fade } = steadiness(frames, { from: run.from, to: run.to, exact: middle(inside) });
  return [
    { label: 'Length', ok: held >= beats - 0.6, detail: `${Math.min(beats, Math.floor(held + 0.6))} of ${beats} beats` },
    { label: 'Pitch', ok: drift <= 0.6, detail: drift <= 0.6 ? 'Steady' : 'Wavered' },
    { label: 'Breath', ok: fade >= 0.3, detail: fade >= 0.3 ? 'Even' : 'Faded' },
  ];
}

/** Four new bars: the notes, the tuning and the timing nearly there or better, and no stops. */
export function judgeSight(report: Report): Item[] {
  const of = (skill: Skill, label: string, ok?: (detail: string) => boolean): Item => { const s = report.skills.find((x) => x.skill === skill)!; return { label, ok: ok ? !!s.level && ok(s.detail) : s.level === 'secure' || s.level === 'nearly', detail: s.detail }; };
  return [of('reading', 'Note reading'), of('pitch', 'Pitch'), of('rhythm', 'Rhythm'), of('pace', 'No stops', (d) => !d.startsWith('Stopped'))];
}

/** Two notes sung one after the other. The width counts, in whichever octave it was sung. */
export function judgeLeap(pcm: Float32Array, rate: number, from: number, to: number): string | null {
  const settled = findNotes(trackPitch(pcm, rate)).sung.filter((s) => s.to - s.from >= 0.25);
  if (!settled.length) return 'Not heard';
  if (settled.length < 2) return 'Only one note';
  const first = settled[0].exact, last = settled[settled.length - 1].exact, start = first - from - 12 * Math.round((first - from) / 12), off = (last - first) - (to - from);
  if (Math.abs(start) > 0.75) return `Started ${start > 0 ? 'high' : 'low'}`;
  return Math.abs(off) <= 0.6 ? null : Math.sign(last - first) !== Math.sign(to - from) ? 'Wrong way' : off > 0 === to > from ? 'Too wide' : 'Too narrow';
}

/** A gap longer than this is a breath, not a consonant. */
const BREATH = 0.25;
/** Each phrase sung through, with no breath inside it and most of its notes right. */
export function judgePhrases(song: Song, report: Report | null): Item[] {
  return song.phrases!.map(([a, b], k) => {
    const label = `Phrase ${k + 1}`, own = song.notes.filter((n) => n.start >= a && n.start < b), found = own.map((n) => report?.notes.find((r) => r.id === n.id)), right = found.filter((r) => r && r.kind !== 'wrong').length;
    if (right < own.length * 0.7) return { label, ok: false, detail: right ? `${right} of ${own.length} notes right` : 'Not heard' };
    let end: number | undefined, last = '';
    for (const [i, r] of found.entries()) {
      if (!r?.heard) continue;
      if (end !== undefined && r.heard[0] - end > BREATH) return { label, ok: false, detail: `Breath after ${last}` };
      end = r.heard[1]; last = pitchOf(own[i].midi, song.key).name;
    }
    return { label, ok: true, detail: 'One breath' };
  });
}

/** How long a note must last, in seconds, and how far it may lie from pure, in hundredths of a half step. */
const LOCK_FOR = 2.5, LOCK_BY = 25;
/** A note held against a sounding Do, `pure` hundredths above it. The first `alone` seconds hold only what leaked into the microphone. */
export function judgeLock(pcm: Float32Array, rate: number, home: number, pure: number, alone: number): string | null {
  const heard = trackPitch(pcm, rate).filter((f) => f.midi !== null), loud = (v: typeof heard) => middle(v.map((f) => f.rms));
  const before = heard.filter((f) => f.t < alone && Math.abs(f.midi! - home) < 0.4), sung = heard.filter((f) => f.t >= alone);
  if (before.length > alone * 50 && (sung.length < 40 || loud(before) > loud(sung) * 0.3)) return LEAKED;
  // Sliding up to the note is fine, so only what follows is judged.
  const all = sung.map((f) => { const off = f.midi! * 100 - home * 100 - pure; return off - 1200 * Math.round(off / 1200); }).slice(40);
  if (all.length < 40) return 'Not heard';
  const off = middle(all), third = Math.floor(all.length / 3), drift = [0, 1, 2].map((i) => middle(all.slice(i * third, (i + 1) * third)));
  if (Math.abs(off) > 60) return `Too ${off > 0 ? 'high' : 'low'}`;
  if (all.length < LOCK_FOR * 100) return 'Let go early';
  if (Math.abs(off) > LOCK_BY) return `A little ${off > 0 ? 'high' : 'low'}`;
  return Math.max(...drift) - Math.min(...drift) > 45 ? 'Wavered' : null;
}
export const LEAKED = 'Use headphones. The other voice got in.';
/** Whether the app's own part reached the microphone loudly enough to be taken for the singer. */
export function leaked(song: Song, pcm: Float32Array, rate: number, zero: number): boolean {
  if (!song.others?.length) return false;
  if (song.others.length > 1 || song.others[0].notes.some((n) => n.with?.length)) return choirLeaked(song, pcm, rate, zero);
  const other = song.others[0];
  const beat = 60 / song.bpm, at = (notes: Song['notes'], b: number) => notes.find((n) => n.start <= b && b < n.start + n.len)?.midi;
  const voiced = trackPitch(pcm, rate).flatMap((f) => (f.midi === null ? [] : [{ midi: f.midi, rms: f.rms, b: (f.t - zero) / beat - 0.1 }]));
  if (!voiced.length) return false;
  const loud = [...voiced].sort((a, b) => a.rms - b.rms)[Math.floor(voiced.length * 0.8)].rms;
  // Where both parts are on the same note, nothing can be told apart.
  const apart = voiced.filter((f) => { const theirs = at(other.notes, f.b), mine = at(song.notes, f.b); return theirs !== undefined && (mine === undefined || (theirs - mine) % 12 !== 0); });
  const share = (v: typeof apart, hit: (f: (typeof apart)[0]) => boolean) => v.filter(hit).length / v.length;
  // Someone singing their own part too early or too late can cross the other one's notes. That is a slip, not a leak.
  const shifted = (v: typeof apart) => Math.max(...Array.from({ length: 17 }, (_, i) => share(v, (f) => { const mine = at(song.notes, f.b - (i - 8) / 2); return mine !== undefined && Math.abs(f.midi - mine - 12 * Math.round((f.midi - mine) / 12)) < 0.6; })));
  const got = (v: typeof apart, least: number) => { if (v.length < 60) return false; const theirs = share(v, (f) => Math.abs(f.midi - at(other.notes, f.b)!) < 0.4 && f.rms > loud * 0.3); return theirs > least && theirs > shifted(v); };
  return got(apart, 0.5) || got(apart.filter((f) => at(song.notes, f.b) === undefined), 0.6);
}
/** One voice cannot sing two parts at once, so two of the app's notes heard together must have come from a speaker. */
function choirLeaked(song: Song, pcm: Float32Array, rate: number, zero: number): boolean {
  const beat = 60 / song.bpm, size = Math.round(rate * 0.37), parts = [song, ...song.others!].map((p) => sounded(p.notes)), frames = trackPitch(pcm, rate);
  const strength = (from: number, midi: number) => {
    const w = (2 * Math.PI * midiToHz(midi)) / rate, c = 2 * Math.cos(w); let a = 0, b = 0;
    for (let i = 0; i < size; i++) { const x = pcm[from + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size)) + c * a - b; b = a; a = x; }
    return (Math.sqrt(Math.max(0, a * a + b * b - c * a * b)) * 4) / size;
  };
  let tried = 0, caught = 0;
  for (let b = 0.35; b < Math.max(...song.notes.map((n) => n.start + n.len)) - 0.5; b += 0.5) {
    const from = Math.floor((zero + b * beat) * rate); if (from < 0 || from + size > pcm.length) continue;
    // Only notes that sound through the whole window can be told apart.
    const held = (v: Song['notes']) => v.filter((n) => n.start <= b && n.start + n.len >= b + (0.3 / beat)).map((n) => n.midi);
    const near = frames.filter((f) => f.midi !== null && f.t > from / rate && f.t < (from + size) / rate).map((f) => f.midi!), own = near.length ? [middle(near)] : [];
    const mine = (m: number) => own.some((o) => [1, 2, 3, 4, 5, 6, 7, 8].some((k) => Math.abs(m - o - 12 * Math.log2(k)) < 0.45));
    const theirs = [...new Set(parts.slice(1).flatMap(held))].filter((m) => m > 47 && !held(parts[0]).includes(m)); if (theirs.length < 2) continue;
    let sum = 0; for (let i = 0; i < size; i++) sum += pcm[from + i] ** 2; const loud = Math.sqrt(sum / size); if (loud < 0.002) continue;
    tried++;
    const heard = theirs.filter((m) => { const s = Math.max(strength(from, m - 0.1), strength(from, m), strength(from, m + 0.1)); return s > loud * 0.06 && s > 2.5 * Math.max(strength(from, m - 1.5), strength(from, m + 1.5)); });
    if (heard.length > 1 && heard.some((m) => !mine(m))) caught++;
  }
  return caught > 2;
}
/** Coming in at the right moment, from the first note of the part. */
export function judgeEntry(song: Song, report: Report): Item {
  // Sound takes a moment to reach the ear and come back, so a little lateness is not the singer's.
  const first = report.notes.find((n) => n.id === song.notes[0].id)!, off = report.entry === undefined ? undefined : report.entry > 0.5 ? 'Late' : report.entry < -0.35 ? 'Early' : undefined;
  return { label: 'Entry', ok: first.kind !== 'wrong' && !off, detail: first.kind === 'wrong' ? first.issues[0] : off ?? 'On time' };
}
/** Whether the singer was pulled onto the other part. */
export function judgeOwn(song: Song, report: Report): Item {
  const pulled = song.notes.flatMap((n) => { const r = report.notes.find((x) => x.id === n.id); return r?.kind === 'wrong' ? song.others!.filter((o) => { const theirs = o.notes.find((x) => x.start <= n.start && n.start < x.start + x.len); return theirs && r.issues[0] === `Sung as ${pitchOf(theirs.midi, song.key).name}`; }) : []; });
  return { label: 'Own part', ok: !pulled.length, detail: pulled.length ? `Pulled to the ${pulled[0].name?.toLowerCase() ?? 'tune'}` : 'Kept' };
}
/** A whole part in one line: the first thing wrong with its notes or tuning. */
export function judgePart(label: string, report: Report | null): Item {
  if (!report) return { label, ok: false, detail: 'Not heard' };
  const bad = judgeSight(report).slice(0, 3).find((x) => !x.ok);
  return { label, ok: !bad, detail: bad?.detail ?? 'Right' };
}

/** One long note inside a chord: in together, at the same pitch, as loud all through or growing with the others, and off together. */
export function judgeBlend(song: Song, pcm: Float32Array, rate: number, zero: number, grows: boolean): Item[] {
  const beat = 60 / song.bpm, note = song.notes[0], end = zero + note.len * beat, frames = trackPitch(pcm, rate), top = Math.max(0, ...frames.map((f) => f.rms)), heard = frames.filter((f) => f.midi !== null && f.rms > Math.max(0.003, top * 0.03) && f.t > zero - beat * 1.4);
  if (heard.length < 40) return ['Start', 'Tuning', 'Loudness', 'End'].map((label) => ({ label, ok: false, detail: 'Not heard' }));
  // Sound takes a moment to reach the ear and come back, so a little lateness is not the singer's.
  const from = heard[0].t, to = heard[heard.length - 1].t, late = (from - zero) / beat - 0.1, over = (to - end) / beat - 0.1;
  const offs = heard.slice(20, -10).map((f) => { const o = f.midi! - note.midi; return o - 12 * Math.round(o / 12); }), off = middle(offs), cents = Math.round(Math.abs(off) * 100);
  const part = (a: number, b: number) => { const v = heard.filter((f) => f.t >= from + a * (to - from) && f.t <= from + b * (to - from)).map((f) => 20 * Math.log10(f.rms)); return v.length ? middle(v) : -100; };
  const levels = [part(.06, .3), part(.38, .62), part(.7, .92)], change = levels[2] - levels[0], spread = Math.max(...levels) - Math.min(...levels);
  const loud = grows ? (change >= 4 ? null : change < -2 ? 'Faded' : 'Grow more') : spread <= 5 ? null : change > 3 ? 'Got louder' : change < -3 ? 'Faded' : 'Uneven';
  return [
    { label: 'Start', ok: Math.abs(late) <= 0.35, detail: Math.abs(late) <= 0.35 ? 'Together' : late > 0 ? 'Late' : 'Early' },
    { label: 'Tuning', ok: cents <= 30, detail: cents <= 30 ? 'In tune' : cents > 100 ? 'Another note' : `${cents} cents ${off > 0 ? 'high' : 'low'}` },
    { label: 'Loudness', ok: !loud, detail: loud ?? (grows ? 'Grew together' : 'Even') },
    { label: 'End', ok: Math.abs(over) <= 0.6, detail: Math.abs(over) <= 0.6 ? 'Together' : over > 0 ? 'Held too long' : 'Let go early' },
  ];
}

/** One name of a drum pattern for each half beat of a bar. Empty where nothing sounds. */
export type Drum = 'B' | 'Ts' | 'K' | '';
/** A pattern kept over many bars, four bars to a line, then whether the three sounds were clear. `zero` is where bar 1 begins, in seconds. */
export function judgeBeats(pattern: readonly Drum[], hits: Hit[], bpm: number, zero: number, bars: number): Item[] {
  const half = 30 / bpm, due = Array.from({ length: bars * 8 }, (_, i) => ({ at: zero + i * half, is: pattern[i % 8], bar: Math.floor(i / 8) })).filter((d) => d.is), near = hits.filter((h) => h.at > zero - half && h.at < zero + bars * 8 * half);
  const closest = (at: number) => near.reduce<Hit | undefined>((a, h) => (!a || Math.abs(h.at - at) < Math.abs(a.at - at) ? h : a), undefined);
  // Sound takes a moment to go out and come back. That constant delay is not the singer's.
  const gaps = due.filter((d) => d.bar < 2).flatMap((d) => { const h = closest(d.at); return h && Math.abs(h.at - d.at) < half * .9 ? [h.at - d.at] : []; }), delay = gaps.length ? Math.max(-.1, Math.min(.22, middle(gaps))) : 0;
  let clear = 0, matched = 0, at = delay;
  // Follows the singer from sound to sound, so that a slow drift is told apart from a missed beat.
  const heard = due.map((d) => { const h = closest(d.at + at), off = h ? h.at - d.at - at : 9, hit = !!h && Math.abs(off) <= .11; if (hit) { at += .3 * off; matched++; if (h.is === d.is) clear++; } return { ...d, hit, lean: at - delay, time: d.at + at }; });
  const blocks = Array.from({ length: Math.ceil(bars / 4) }, (_, k): Item => {
    const own = heard.filter((d) => Math.floor(d.bar / 4) === k), kept = own.filter((d) => d.hit).length, extra = near.filter((h) => h.at >= own[0].time - .11 && h.at <= own[own.length - 1].time + .11).length - own.length, lean = middle(own.map((d) => d.lean));
    const label = `Bars ${k * 4 + 1} to ${Math.min(bars, k * 4 + 4)}`, ok = kept >= own.length * .8 && extra <= own.length * .25 && Math.abs(lean) <= .15;
    return { label, ok, detail: ok ? `${kept} of ${own.length}` : !kept ? 'Not heard' : lean < -.15 ? 'Rushed' : lean > .15 ? 'Dragged' : extra > own.length * .25 ? 'Extra sounds' : `${own.length - kept} missed` };
  });
  const ok = matched > 0 && clear >= matched * .75;
  return [...blocks, { label: 'Three sounds', ok, detail: ok ? 'Clear' : matched ? 'Hard to tell apart' : 'Not heard' }];
}

export type Swell = 'step' | 'grow' | 'fade';
const CHANGE = 5;
/** How loudness moved over one held note, in decibels. Microphones differ, so only the change counts. */
export function judgeSwell(pcm: Float32Array, rate: number, shape: Swell, seconds: number): string | null {
  const all = trackPitch(pcm, rate), top = Math.max(0, ...all.map((f) => f.rms)), heard = all.filter((f) => f.midi !== null && f.rms > Math.max(0.0015, top * 0.01));
  if (heard.length < 20) return 'Not heard';
  const from = heard[0].t, span = heard[heard.length - 1].t - from;
  if (span < seconds * 0.7) return 'Let go early';
  const part = (a: number, b: number) => { const v = heard.filter((f) => f.t >= from + a * span && f.t <= from + b * span).map((f) => 20 * Math.log10(f.rms)); return v.length ? middle(v) : -100; };
  const up = shape === 'fade' ? -1 : 1, start = part(.03, .25), mid = part(.4, .6), end = part(.75, .95), change = (end - start) * up;
  if (change < -2) return up > 0 ? 'Faded' : 'Grew';
  if (change < CHANGE) return 'Change more';
  const share = ((mid - start) * up) / change;
  return shape !== 'step' && (share < 0.1 || share > 0.93) ? 'Too sudden' : null;
}
