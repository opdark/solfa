import { pitchOf } from '../music/theory';
import { follow, type Round } from './rounds';
import { click, singNote, speakerDelay } from './sound';

/** What to play each further time through. */
export interface Again { wanted: () => boolean; tones: Tone[]; clicks: number[]; strong: number; end: number; onTime: (seconds: number) => void }

export interface Tone { midi: number; /** Seconds from the start. */ at: number; len: number; /** When it differs from the rest. */ key?: number; /** Loudness at its start and end, from 0 to 1. */ vol?: [number, number] }

/** Short sounds for lessons, one set at a time. */
export class Drill {
  private ctx?: AudioContext;
  private begin = 0;
  private halt?: () => void;
  /** `clicks` are times in seconds; every `strong`th one is accented. */
  play(key: number, tones: Tone[], { clicks = [], strong = 4, onTime, end, onEnd, again }: { clicks?: number[]; strong?: number; onTime?: (seconds: number) => void; end?: number; onEnd?: () => void; again?: Again } = {}) {
    this.stop();
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' })); void ctx.resume();
    this.begin = ctx.currentTime + 0.12;
    const round = (begin: number, tones: Tone[], clicks: number[], strong: number, length: number, onTime?: (seconds: number) => void): Round => {
      const out = ctx.createGain(); out.connect(ctx.destination);
      const level = (at: number, len: number, [a, b]: [number, number]) => { const g = ctx.createGain(); g.gain.setValueAtTime(a, at); g.gain.linearRampToValueAtTime(b, at + len); g.connect(out); return g; };
      tones.forEach((t) => singNote(ctx, t.vol ? level(begin + t.at, t.len, t.vol) : out, pitchOf(t.midi, t.key ?? key).syllable, t.midi, begin + t.at, t.len));
      clicks.forEach((t, i) => click(ctx, begin + t, i % strong === 0, out));
      return { begin, end: begin + length, out, onTime: (t) => onTime?.(t) };
    };
    const last = end ?? Math.max(0, ...tones.map((t) => t.at + t.len), ...clicks) + 0.1;
    this.halt = follow(ctx, round(this.begin, tones, clicks, strong, last, onTime), {
      wanted: again?.wanted, again: again && ((at) => round(at, again.tones, again.clicks, again.strong, again.end, again.onTime)), onEnd: () => { onTime?.(last); this.stop(); onEnd?.(); },
    });
  }
  /** Seconds since the start, as heard. */
  now() { return this.ctx ? this.ctx.currentTime - speakerDelay(this.ctx) - this.begin : 0; }
  stop() { this.halt?.(); this.halt = undefined; if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close(); this.ctx = undefined; }
}
