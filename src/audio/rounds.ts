import { speakerDelay } from './sound';

/** One time through, on the audio clock. Everything it plays goes to `out`. */
export interface Round { begin: number; end: number; out: AudioNode; onTime: (/** Seconds since `begin`, as heard. */ t: number) => void }

/** How far ahead the next time through is lined up. Long enough to survive a slow timer while the app is in the background. */
const AHEAD = 1.5;

/**
 * Follows a round as it is heard. While another is `wanted`, it follows on exactly on the beat;
 * one that is no longer wanted is dropped before it sounds.
 */
export function follow(ctx: AudioContext, first: Round, { wanted = () => false, again, late = () => 0, onEnd }: { wanted?: () => boolean; again?: (begin: number) => Round; late?: () => number; onEnd: () => void }) {
  let now = first, next: Round | undefined, raf = 0, over = false;
  const stop = () => { over = true; cancelAnimationFrame(raf); clearInterval(timer); };
  const step = () => {
    if (over) return;
    // Until the next round begins, the choice to repeat can still change.
    if (ctx.currentTime < now.end) {
      if (next && !wanted()) { next.out.disconnect(); next = undefined; }
      if (!next && again && wanted() && ctx.currentTime > now.end - AHEAD) next = again(now.end);
    }
    const heard = () => ctx.currentTime - speakerDelay(ctx) - late() - now.begin;
    if (heard() >= now.end - now.begin) {
      if (!next) { stop(); onEnd(); return; }
      now.out.disconnect(); now = next; next = undefined;
    }
    now.onTime(heard());
  };
  const frame = () => { step(); if (!over) raf = requestAnimationFrame(frame); };
  // Screens stop drawing in the background; the timer keeps the music going.
  const timer = setInterval(step, 250);
  raf = requestAnimationFrame(frame);
  return stop;
}
