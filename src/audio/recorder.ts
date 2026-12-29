import type { Song } from '../music/types';
import { pitchOf, sounded } from '../music/theory';
import { fullness, levelAt } from '../music/level';
import type { Frame } from './pitch';
import { askForMic, listen } from './mic';
import { sound, type Track } from './mixer';
import { click, singNote, speakerDelay } from './sound';

export const LONGEST = 90;

/** Why the microphone did not start, in words for the singer. */
export const micProblem = (e: unknown) => {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Microphone blocked. Allow it in your browser’s site settings.';
  if (name === 'NotFoundError') return 'No microphone found.';
  if (name === 'NotReadableError') return 'Another app is using the microphone.';
  if (name === 'NotSupportedError') return 'The microphone needs a secure (https) link.';
  return 'Recording couldn’t start.';
};

export interface Live {
  /** Beats since beat 1; negative during the count-in. */
  beat: number;
  seconds: number;
  frame: Frame | null;
}
export interface Take { pcm: Float32Array; rate: number; /** Seconds into the audio where beat 1 was heard. */ zero: number }

export class Recorder {
  private chunks: Float32Array[] = [];
  private startedAt = -1;
  private raf = 0;
  private over = false;
  private frame: Frame | null = null;
  private zero = 0;
  private constructor(private ctx: AudioContext, private stream: MediaStream, private bpm: number) {}

  static async start(bpm: number, beats: number, onLive: (l: Live) => void, onFull: () => void, { first, longest = LONGEST, song, backing = [] }: { /** Sung once before the count-in, so the singer can find their place. */ first?: number; longest?: number; /** Its other parts sound while the singer sings. */ song?: Song; /** Parts recorded earlier, sounding along. */ backing?: Track[] } = {}): Promise<Recorder> {
    const stream = await askForMic();
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const r = new Recorder(ctx, stream, bpm);
    try {
      await listen(ctx, stream, (at, samples, read) => {
        if (r.startedAt < 0) r.startedAt = at;
        r.chunks.push(samples);
        r.frame = read(at - r.startedAt);
      });
      const beat = 60 / bpm;
      const lead = first === undefined ? 0 : 1.4;
      if (first !== undefined) singNote(ctx, ctx.destination, song ? pitchOf(first, song.key).syllable : 'do', first, ctx.currentTime + 0.3, 1.1);
      r.zero = ctx.currentTime + 0.3 + lead + beats * beat;
      for (let i = 0; i < beats; i++) click(ctx, r.zero - (beats - i) * beat, i === 0);
      for (const t of backing) { const g = ctx.createGain(); g.gain.value = .6; g.connect(ctx.destination); sound(ctx, t, g, r.zero); }
      const others = sounded((song?.others ?? []).flatMap((o) => o.notes)), full = fullness(others);
      for (const n of others) {
        const at = r.zero + n.start * beat, end = at + n.len * beat, g = ctx.createGain(); g.connect(ctx.destination);
        g.gain.setValueAtTime(full * (song!.loudness ? levelAt(song!, n.start) : 1), at); g.gain.linearRampToValueAtTime(full * (song!.loudness ? levelAt(song!, n.start + n.len) : 1), end);
        singNote(ctx, g, pitchOf(n.midi, song!.key).syllable, n.midi, at, end - at - 0.05);
      }
      const tick = () => {
        if (r.over) return;
        const seconds = ctx.currentTime - speakerDelay(ctx) - r.zero;
        onLive({ beat: seconds / beat, seconds, frame: r.frame });
        // The listener may have ended the take just now.
        if (r.over) return;
        if (seconds > longest) { onFull(); return; }
        r.raf = requestAnimationFrame(tick);
      };
      r.raf = requestAnimationFrame(tick);
      return r;
    } catch (e) { r.cancel(); throw e; }
  }

  cancel() {
    this.over = true;
    cancelAnimationFrame(this.raf);
    this.stream.getTracks().forEach((t) => t.stop());
    if (this.ctx.state !== 'closed') void this.ctx.close();
  }

  stop(): Take {
    const rate = this.ctx.sampleRate, heard = this.zero + speakerDelay(this.ctx) - this.startedAt;
    this.cancel();
    const pcm = new Float32Array(this.chunks.reduce((n, c) => n + c.length, 0));
    let at = 0;
    for (const c of this.chunks) { pcm.set(c, at); at += c.length; }
    // Leave out the count-in, keeping a moment before beat 1 for early singers.
    const skip = Math.max(0, Math.floor((heard - (60 / this.bpm) * 1.5) * rate));
    return { pcm: pcm.slice(skip), rate, zero: heard - skip / rate };
  }
}
