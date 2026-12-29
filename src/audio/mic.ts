import { PitchTracker, type Frame } from './pitch';

/** The plain microphone: phone-call processing would smear the notes. */
export function askForMic(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('no microphone access', 'NotSupportedError');
  return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
}

/** Sends every block of sound, with the time it began, and the pitch at its end. */
export async function listen(ctx: AudioContext, stream: MediaStream, onBlock: (at: number, samples: Float32Array, read: (t: number) => Frame) => void) {
  await ctx.resume();
  await ctx.audioWorklet.addModule(`${import.meta.env.BASE_URL}capture.js`);
  const node = new AudioWorkletNode(ctx, 'capture', { numberOfOutputs: 1 });
  const mute = ctx.createGain(); mute.gain.value = 0;
  ctx.createMediaStreamSource(stream).connect(node); node.connect(mute); mute.connect(ctx.destination);
  const tracker = new PitchTracker(ctx.sampleRate);
  let recent = new Float32Array(tracker.size);
  node.port.onmessage = (e: MessageEvent<{ at: number; samples: Float32Array }>) => {
    const { at, samples } = e.data, joined = new Float32Array(recent.length + samples.length);
    joined.set(recent); joined.set(samples, recent.length);
    recent = joined.slice(-tracker.size);
    onBlock(at, samples, (t) => tracker.read(recent, t));
  };
}

/** Seconds kept: enough for the longest exercise. */
const KEEP = 60;

/** An open microphone for lessons. Sounds are played on the same clock, so what was sung can be cut out by time. */
export class Mic {
  private chunks: { at: number; samples: Float32Array }[] = [];
  private constructor(readonly ctx: AudioContext, private stream: MediaStream) {}

  static async open(onFrame: (f: Frame) => void): Promise<Mic> {
    const stream = await askForMic(), ctx = new AudioContext({ latencyHint: 'interactive' }), mic = new Mic(ctx, stream);
    try {
      await listen(ctx, stream, (at, samples, read) => {
        mic.chunks.push({ at, samples });
        while (mic.chunks[0].at < at - KEEP) mic.chunks.shift();
        onFrame(read(at));
      });
      return mic;
    } catch (e) { mic.close(); throw e; }
  }
  /** What was heard between two moments of the audio clock. */
  cut(from: number, to: number): Float32Array {
    const parts = this.chunks.filter((c) => c.at >= from && c.at < to), out = new Float32Array(parts.reduce((n, c) => n + c.samples.length, 0));
    let at = 0; for (const c of parts) { out.set(c.samples, at); at += c.samples.length; }
    return out;
  }
  close() { this.stream.getTracks().forEach((t) => t.stop()); if (this.ctx.state !== 'closed') void this.ctx.close(); }
}
