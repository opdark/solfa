import { pitchOf, sounded } from '../music/theory';
import type { Song } from '../music/types';
import { follow, type Round } from './rounds';
import { singNote } from './sound';

/** One recorded part. Beat 1 is heard `zero` seconds in. */
export interface Track { pcm: Float32Array<ArrayBuffer>; rate: number; zero: number }
/** From 0 to 10 on a slider to loudness. */
export const gainOf = (level: number) => (level / 10) ** 2;

/** Brings every part to the same loudness first, so that the sliders alone decide the balance. */
export function levelled({ pcm, rate, zero }: { pcm: Float32Array; rate: number; zero: number }): Track {
  const size = Math.round(rate * .05), loud: number[] = [];
  for (let i = 0; i + size < pcm.length; i += size) { let s = 0; for (let k = i; k < i + size; k++) s += pcm[k] ** 2; loud.push(Math.sqrt(s / size)); }
  // The loudest twentieth may be a knock, so the part's own level is taken just below it.
  const own = loud.sort((a, b) => a - b)[Math.floor(loud.length * .8)] || .01, by = Math.min(12, .12 / Math.max(.002, own)), out = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) out[i] = Math.max(-1, Math.min(1, pcm[i] * by));
  return { pcm: out, rate, zero };
}
/** The app singing one part, as if it had been recorded. */
export async function appTrack(song: Song): Promise<Track> {
  const beat = 60 / song.bpm, rate = 44100, seconds = Math.max(...song.notes.map((n) => n.start + n.len)) * beat + .2, ctx = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate);
  for (const n of sounded(song.notes)) singNote(ctx, ctx.destination, pitchOf(n.midi, song.key).syllable, n.midi, n.start * beat, n.len * beat - .05);
  return levelled({ pcm: (await ctx.startRendering()).getChannelData(0), rate, zero: 0 });
}
const sources = (ctx: BaseAudioContext, t: Track, out: AudioNode) => { const b = ctx.createBuffer(1, Math.max(1, t.pcm.length), t.rate), s = ctx.createBufferSource(); b.copyToChannel(t.pcm, 0); s.buffer = b; s.connect(out); return s; };
/** Starts a track so that its beat 1 falls at a given moment. */
export function sound(ctx: BaseAudioContext, t: Track, out: AudioNode, beatOne: number) { const s = sources(ctx, t, out); s.start(Math.max(0, beatOne - t.zero), Math.max(0, t.zero - beatOne)); return s; }

/** Plays parts together. Their loudness can be moved while they sound. */
export class Mixer {
  private ctx?: AudioContext;
  private halt?: () => void;
  private gains: GainNode[] = [];
  play(tracks: Track[], levels: number[], from: number, length: number, { wanted, onTime, onEnd }: { wanted: () => boolean; onTime: (seconds: number) => void; onEnd: () => void }) {
    this.stop();
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' })); void ctx.resume();
    this.gains = tracks.map((_, i) => { const g = ctx.createGain(); g.gain.value = gainOf(levels[i]); g.connect(ctx.destination); return g; });
    const round = (begin: number, from: number): Round => {
      const out = ctx.createGain(); // Everything of this time through, so that it can be dropped as one.
      const buses = tracks.map((t, i) => { const g = ctx.createGain(); g.connect(this.gains[i]); const s = sources(ctx, t, g); s.start(begin, t.zero + from); s.stop(begin + length - from); return g; });
      const cut = out.disconnect.bind(out); out.disconnect = (() => { buses.forEach((b) => b.disconnect()); cut(); }) as typeof out.disconnect;
      return { begin, end: begin + length - from, out, onTime: (t) => onTime(Math.max(from, Math.min(length, from + t))) };
    };
    this.halt = follow(ctx, round(ctx.currentTime + .12, from), { wanted, again: (at) => round(at, 0), onEnd: () => { this.stop(); onEnd(); } });
  }
  level(i: number, level: number) { if (this.ctx) this.gains[i]?.gain.setTargetAtTime(gainOf(level), this.ctx.currentTime, .03); }
  stop() { this.halt?.(); this.halt = undefined; if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close(); this.ctx = undefined; this.gains = []; }
}
/** All parts in one recording that begins on beat 1. */
export function mixDown(tracks: Track[], levels: number[], seconds: number): { pcm: Float32Array; rate: number } {
  const rate = tracks[0].rate, pcm = new Float32Array(Math.ceil(seconds * rate));
  tracks.forEach((t, k) => { const by = gainOf(levels[k]); for (let i = 0; i < pcm.length; i++) { const at = (t.zero + i / rate) * t.rate, j = Math.floor(at), part = at - j; pcm[i] += ((t.pcm[j] ?? 0) * (1 - part) + (t.pcm[j + 1] ?? 0) * part) * by; } });
  let peak = 0; for (const x of pcm) peak = Math.max(peak, Math.abs(x));
  if (peak > .95) for (let i = 0; i < pcm.length; i++) pcm[i] *= .95 / peak;
  return { pcm, rate };
}
