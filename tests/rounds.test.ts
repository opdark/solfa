import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { follow, type Round } from '../src/audio/rounds';

const ctx = { currentTime: 0, outputLatency: 0, baseLatency: 0 } as unknown as AudioContext & { currentTime: number };
let made: { begin: number; dropped: boolean }[], heard: [number, number][], ended: number;
const round = (begin: number): Round => { const r = { begin, dropped: false }, n = made.push(r); return { begin, end: begin + 4, out: { disconnect: () => { r.dropped = true; } } as unknown as AudioNode, onTime: (t) => heard.push([n, t]) }; };
const run = (to: number) => { while (ctx.currentTime < to) { ctx.currentTime += .25; vi.advanceTimersByTime(250); } };
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('requestAnimationFrame', () => 0); vi.stubGlobal('cancelAnimationFrame', () => {}); ctx.currentTime = 0; made = []; heard = []; ended = 0; });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

/** Drawing is off throughout, as when the app is in the background. */
describe('playing non-stop', () => {
  test('plays once and ends', () => { follow(ctx, round(0), { again: round, onEnd: () => ended++ }); run(12); expect([made.length, ended]).toEqual([1, 1]); });
  test('goes round and round with no gap', () => { const stop = follow(ctx, round(0), { wanted: () => true, again: round, onEnd: () => ended++ }); run(41); expect(made.slice(0, 4).map((r) => r.begin)).toEqual([0, 4, 8, 12]); expect(ended).toBe(0); expect(heard.at(-1)).toEqual([11, 1]); stop(); const n = heard.length; run(50); expect(heard.length).toBe(n); });
  test('turned off late, the round already lined up is dropped', () => { let on = true; follow(ctx, round(0), { wanted: () => on, again: round, onEnd: () => ended++ }); run(3); expect(made).toHaveLength(2); on = false; run(8); expect(made[1].dropped).toBe(true); expect(ended).toBe(1); });
  test('turned on while playing, it carries on', () => { let on = false; follow(ctx, round(0), { wanted: () => on, again: round, onEnd: () => ended++ }); run(3.5); on = true; run(9); expect(ended).toBe(0); });
  test('waits for late headphones before ending', () => { follow(ctx, round(0), { late: () => .5, onEnd: () => ended++ }); run(4.25); expect(ended).toBe(0); run(4.5); expect(ended).toBe(1); });
});
