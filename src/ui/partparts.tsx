import { useEffect, useRef, useState, type ReactNode } from 'react';
import { GAP_BY, PURE, scaleUp, singDo, type Gap } from '../lessons/content';
import { judgeLock } from '../lessons/judge';
import { Drone } from '../audio/drone';
import type { Tone } from '../audio/drill';
import { settings } from '../settings';
import { SING_KEY } from '../lessons/content';
import { Dock, Keys, useDrill, useMic } from './lessonparts';
import { Button, RoundButton } from './kit';

export function useDrone() {
  const drone = useRef<Drone>(undefined); drone.current ??= new Drone();
  useEffect(() => { const d = drone.current!; return () => d.stop(); }, []);
  return drone.current;
}
const ALONE = 1.4, SING = 5;
/** Do sounds alone, then the singer finds a note against it. */
export function useLock() {
  const { open, error } = useMic(), drone = useDrone(), timer = useRef(0), asked = useRef(0), [turn, setTurn] = useState<'listen' | 'sing' | null>(null);
  const stop = () => { asked.current++; clearTimeout(timer.current); drone.stop(); setTurn(null); };
  useEffect(() => () => { asked.current = -1; clearTimeout(timer.current); }, []);
  const ask = async (i: number, then: (wrong: string | null) => void) => {
    const mine = ++asked.current; setTurn('listen');
    const m = await open(); if (asked.current !== mine) return; if (!m) { setTurn(null); return; }
    const home = singDo(settings().voice); drone.start(home); const from = m.ctx.currentTime + .4;
    timer.current = window.setTimeout(() => {
      setTurn('sing'); const alone = m.ctx.currentTime - from;
      timer.current = window.setTimeout(() => { drone.stop(); const wrong = judgeLock(m.cut(from, m.ctx.currentTime), m.ctx.sampleRate, home, PURE[i], alone); setTurn(null); then(wrong); }, SING * 1000);
    }, ALONE * 1000);
  };
  return { ask, stop, turn, error };
}
/** Both notes at once, then one after the other. */
export function gapTones({ is, low }: Gap): Tone[] {
  const a = 60 + scaleUp(low), b = 60 + scaleUp(low + GAP_BY[is]);
  return [{ midi: a, at: 0, len: 1.5 }, { midi: b, at: 0, len: 1.5 }, { midi: a, at: 1.7, len: .6 }, { midi: b, at: 2.35, len: .8 }];
}

/** Hear one, name it, and hear it again as often as wanted. */
export function EarPage<Q>({ any, tones, is, names, label, say, className, nav }: { any: () => Q; tones: (q: Q) => Tone[]; is: (q: Q) => number; names: string[]; label: string; /** The answer in words. */ say: (q: Q) => string; className?: string; nav: ReactNode }) {
  const drill = useDrill(), [q, setQ] = useState<Q>(any), [said, setSaid] = useState<number>(), [heard, setHeard] = useState(false), right = said === is(q);
  const play = () => { let n = q; if (said !== undefined) { n = any(); setQ(n); setSaid(undefined); } setHeard(true); drill.play(SING_KEY, tones(n)); };
  return (
    <>
      <div className="stage"><p className={`verdict center ${right ? '' : 'off'}`} role="status">{said === undefined ? '\u00a0' : `${right ? 'Right. ' : ''}${say(q)}`}</p><Keys className={className} label={label} names={names} disabled={!heard || said !== undefined} onPick={setSaid} /></div>
      <Dock><div className="transport"><span className="side">{said !== undefined && <Button className="listen" icon="play" onClick={() => drill.play(SING_KEY, tones(q))}>Again</Button>}</span><RoundButton icon="play" label={said === undefined ? 'Hear it' : 'Next one'} onClick={play} />{nav}</div></Dock>
    </>
  );
}
