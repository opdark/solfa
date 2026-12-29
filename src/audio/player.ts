import type { Song } from '../music/types';
import { pitchOf } from '../music/theory';
import { follow, type Round } from './rounds';
import { click, singNote } from './sound';
import { stretch } from './stretch';
import { fromWav } from './wav';

export type Hear = 'voice' | 'solfa' | 'both';

/**
 * Matches beats on the staff to moments in the recording, so the line can follow a real voice
 * that speeds up and slows down.
 */
export class Warp {
  private points: [beat: number, second: number][] = [];
  private pace: number;
  constructor(song: Song) {
    this.pace = 60 / song.bpm;
    for (const n of song.notes) if (n.src) this.add(n.start, n.src[0]);
    const last = song.notes[song.notes.length - 1];
    if (last?.src) this.add(last.start + last.len, Math.max(last.src[1], last.src[0] + last.len * this.pace * 0.6));
    if (!this.points.length) this.points.push([0, 0]);
  }
  private add(beat: number, second: number) {
    const p = this.points[this.points.length - 1];
    if (!p || (beat > p[0] && second > p[1])) this.points.push([beat, second]);
  }
  private map(x: number, from: 0 | 1, slope: number): number {
    const to = from ? 0 : 1, p = this.points, last = p[p.length - 1];
    if (x <= p[0][from]) return p[0][to] + (x - p[0][from]) * slope;
    if (x >= last[from]) return last[to] + (x - last[from]) * slope;
    let i = 1; while (p[i][from] < x) i++;
    return p[i - 1][to] + ((x - p[i - 1][from]) / (p[i][from] - p[i - 1][from])) * (p[i][to] - p[i - 1][to]);
  }
  second(beat: number) { return this.map(beat, 0, this.pace); }
  beat(second: number) { return this.map(second, 1, 1 / this.pace); }
}

export const songLength = (song: Song) => {
  const last = song.notes[song.notes.length - 1];
  return last ? Math.ceil((last.start + last.len) / song.beats) * song.beats : 0;
};

export class Player {
  private ctx?: AudioContext;
  private halt?: () => void;

  private last?: { wav: ArrayBuffer; speed: number; pcm: Float32Array<ArrayBuffer>; rate: number };
  /** The recording at this speed, kept so that pausing and playing again is instant. */
  private voice(wav: ArrayBuffer, speed: number) {
    if (this.last?.wav !== wav || this.last.speed !== speed) { const { pcm, rate } = fromWav(wav); this.last = { wav, speed, pcm: stretch(pcm, rate, speed), rate }; }
    return this.last;
  }

  stop() {
    this.halt?.(); this.halt = undefined;
    if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close();
    this.ctx = undefined;
  }

  /** Plays from beat `from`; only the very start gets a count-in, once. While `repeat` says so, it goes round again from beat 1. `sync` moves the line later (+) or earlier (-), in milliseconds, for slow wireless headphones. */
  play(song: Song, wav: ArrayBuffer | undefined, hear: Hear, from: number, { speed = 1, sync, repeat, onBeat, onEnd }: { /** 2 plays twice as fast, at the same pitch. */ speed?: number; sync: () => number; repeat: () => boolean; onBeat: (beat: number) => void; onEnd: () => void }) {
    this.stop();
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
    void ctx.resume();
    const mode: Hear = wav ? hear : 'solfa', beat = 60 / song.bpm / speed, counted = from > 0 ? 0 : song.beats, total = songLength(song);
    // With a real voice, time follows the singer. With Do Re Mi alone, time follows the beat.
    const real = mode === 'solfa' ? null : new Warp(song), warp = real && { second: (b: number) => real.second(b) / speed, beat: (s: number) => real.beat(s * speed) };
    let buffer: AudioBuffer | undefined, loud = 1;
    if (mode !== 'solfa' && wav) {
      const { pcm, rate } = this.voice(wav, speed);
      let peak = 0.01; for (const x of pcm) peak = Math.max(peak, Math.abs(x));
      buffer = ctx.createBuffer(1, Math.max(1, pcm.length), rate); buffer.copyToChannel(pcm, 0); loud = Math.min(8, 0.8 / peak);
    }
    const round = (from: number, begin: number): Round => {
      const origin = warp ? warp.second(from) : 0, when = (b: number) => begin + (warp ? warp.second(b) - origin : (b - from) * beat), end = when(total);
      const out = ctx.createGain(); out.connect(ctx.destination);
      if (mode !== 'voice') {
        const bus = ctx.createGain(); bus.gain.value = mode === 'both' ? 0.5 : 0.9; bus.connect(out);
        for (const n of song.notes) if (n.start + n.len - from > 0.05) singNote(ctx, bus, pitchOf(n.midi, song.key).syllable, n.midi + (mode === 'both' ? song.tuning : 0), when(Math.max(from, n.start)), when(n.start + n.len) - when(Math.max(from, n.start)) - 0.02);
      }
      if (buffer) {
        const source = ctx.createBufferSource(), gain = ctx.createGain();
        gain.gain.value = loud; source.buffer = buffer; source.connect(gain); gain.connect(out);
        source.start(begin + Math.max(0, -origin), Math.max(0, origin)); source.stop(end);
      }
      return { begin, end, out, onTime: (t) => onBeat(Math.min(total - 0.01, t < 0 ? from : warp ? Math.max(from, warp.beat(t + origin)) : from + t / beat)) };
    };
    const begin = ctx.currentTime + 0.15 + counted * beat, first = round(from, begin), sung = first.onTime;
    for (let i = 0; i < counted; i++) click(ctx, begin - (song.beats - i) * beat, i === 0);
    first.onTime = (t) => (t < 0 && counted ? onBeat(t / beat) : sung(t));
    this.halt = follow(ctx, first, { wanted: repeat, again: (at) => round(0, at), late: () => sync() / 1000, onEnd: () => { this.stop(); onEnd(); } });
  }

  /** Play one stretch of the recording by itself. */
  excerpt(wav: ArrayBuffer, from: number, to: number, onEnd: () => void) {
    this.stop();
    const ctx = (this.ctx = new AudioContext()); void ctx.resume();
    const { pcm, rate } = fromWav(wav);
    let peak = 0.01; for (const x of pcm) peak = Math.max(peak, Math.abs(x));
    const buffer = ctx.createBuffer(1, Math.max(1, pcm.length), rate); buffer.copyToChannel(pcm, 0);
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    gain.gain.value = Math.min(8, 0.8 / peak); source.buffer = buffer; source.connect(gain); gain.connect(ctx.destination);
    const start = Math.max(0, from - 0.15);
    source.onended = () => { if (this.ctx === ctx) { this.stop(); onEnd(); } };
    source.start(ctx.currentTime + 0.05, start, to + 0.15 - start);
  }

  note(midi: number, key: number) {
    this.stop();
    const ctx = (this.ctx = new AudioContext()); void ctx.resume();
    singNote(ctx, ctx.destination, pitchOf(midi, key).syllable, midi, ctx.currentTime + 0.05, 0.6);
  }
}
