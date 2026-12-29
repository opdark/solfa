import { useEffect, useState } from 'react';
import { practised } from '../db';
import { SCALE, singDo } from '../lessons/content';
import { remember, useSettings } from '../settings';
import { homePath } from './places';
import { Dock, Steps, useDrill } from './lessonparts';
import { COLOR, Shape } from './Staff';
import { Choice, IconButton, RoundButton, swap } from './kit';

/** Rounds of a short pattern, sung along with. Do moves by a half step each time: `at` is how far from home. */
const WARM = {
  warmup: { name: 'Warm-up', pattern: [0, 1, 2, 3, 4, 3, 2, 1, 0], beat: .5, rounds: [0, 1, 2, 3, 4, 5, 4, 3, 2, 1].map((at, i) => ({ at, say: i < 5 ? 'Hum with it, lips closed.' : 'Now on “la”.' })) },
  cooldown: { name: 'Cool-down', pattern: [4, 3, 2, 1, 0], beat: .75, rounds: [3, 2, 1, 0, -1, -2].map((at) => ({ at, say: 'Hum softly. Let it fall.' })) },
};

export function Warm({ part }: { part: keyof typeof WARM }) {
  const { name, pattern, beat, rounds } = WARM[part], { voice } = useSettings(), drill = useDrill();
  const [round, setRound] = useState(0), [on, setOn] = useState(false), [note, setNote] = useState(-1);
  /** The last note is held for two, then there is time to breathe. */
  const span = (pattern.length + 1) * beat + 1.1;
  const play = (from: number, home = singDo(voice)) => {
    setOn(true); setRound(from); setNote(-1);
    drill.play(0, rounds.slice(from).flatMap((r, k) => pattern.map((p, i) => ({ midi: home + r.at + SCALE[p].up, key: (((home + r.at) % 12) + 12) % 12, at: k * span + i * beat, len: (i === pattern.length - 1 ? 2 : 1) * beat - .02 }))), {
      end: (rounds.length - from) * span - .4,
      onTime: (t) => { const k = Math.max(0, Math.floor(t / span)), i = Math.floor((t - k * span) / beat); setRound(Math.min(rounds.length - 1, from + k)); setNote(t < 0 || i > pattern.length ? -1 : Math.min(i, pattern.length - 1)); },
      onEnd: () => void practised(part).catch(() => {}).then(() => swap(homePath())),
    });
  };
  const pause = () => { drill.stop(); setOn(false); setNote(-1); };
  // After a reload browsers hold back sound until a tap.
  useEffect(() => { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; const wait = setTimeout(() => play(0), 0); return () => clearTimeout(wait); }, []);
  const w = 100 / pattern.length;
  return (
    <>
      <div className="bar"><IconButton icon="back" label="Back" onClick={() => swap(homePath())} /><h1 className="grow">{name}</h1></div>
      <main className="lesson"><Steps of={rounds.length} at={round} /><p className="say">{rounds[round].say}</p>
        <div className="stage"><div className="hill" role="img" aria-label={pattern.map((p) => SCALE[p].name).join(' ')}>
          {pattern.map((p, i) => <span key={i} className={i === note ? 'on' : ''} style={{ left: `${i * w}%`, width: `${w}%`, bottom: `${p * 19}%` }}><svg viewBox="0 0 30 30" aria-hidden="true"><Shape s={SCALE[p].s} x={15} y={15} r={11} fill={COLOR[SCALE[p].s]} /></svg>{SCALE[p].name}</span>)}
        </div></div>
        <Dock><Choice label="Voice" value={voice} onChange={(v) => { remember('voice', v); if (on) play(round, singDo(v)); }} options={[['low', 'Low voice'], ['high', 'High voice']]} />
          <div className="transport"><span className="side"><IconButton icon="back" label="Previous round" disabled={!round} onClick={() => (on ? play(round - 1) : setRound(round - 1))} /></span>
            <RoundButton icon={on ? 'pause' : 'play'} label={on ? 'Pause' : 'Play'} onClick={() => (on ? pause() : play(round))} />
            <span className="side"><IconButton icon="next" label="Next round" disabled={round === rounds.length - 1} onClick={() => (on ? play(round + 1) : setRound(round + 1))} /></span></div></Dock>
      </main>
    </>
  );
}
