import { useEffect, useRef, useState, type ReactNode } from 'react';
import { GAPS, GAP_BY, LETTERS, MIDDLE_C, PURE, SCALE, SING_KEY, bassLetter, bassMidi, gapQuestions, letterQuestions, noteName, placeName, singDo, type Gap } from '../lessons/content';
import { judgeEntry } from '../lessons/judge';
import { barTrouble } from '../music/bars';
import { DUET_TUNES, GAP_TUNES, ROUND_TUNES, duetSong, gapSong, roundSong } from '../music/parts';
import type { Song } from '../music/types';
import { useSettings } from '../settings';
import { Beats, NonStop, usePlay } from './BarPlay';
import { SingPage, Verdict } from './LearnReader';
import { Dock, GrandStaff, Keys, Ladder, OneNote, VoiceChoice, useDrill, useMic } from './lessonparts';
import { EarPage, gapTones, useDrone, useLock } from './partparts';
import { Slider } from './controls';
import { Button, Choice, RoundButton } from './kit';

type PageProps = { nav: ReactNode };
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const some = (n: number) => Math.floor(Math.random() * n);
/** The notes that ring with Do. */
const RING = [4, 7, 2, 3, 5], RINGS = RING.map((i) => capital(noteName(i)));

export function TuningPage({ page, nav }: PageProps & { page: number }) {
  return page === 0 ? <WobblePage nav={nav} /> : page === 1 ? <HoldPage nav={nav} /> : <FindPage nav={nav} />;
}
const OFF = 30;
/** Two held notes, one of them to be bent until they agree. */
function WobblePage({ nav }: PageProps) {
  const drone = useDrone(), [i, setI] = useState(4), [bend, setBend] = useState(OFF), [on, setOn] = useState(false), at = (n: number, b: number) => 60 + (PURE[n] + b) / 100;
  const pick = (n: number) => { setI(n); setBend(OFF); if (on) drone.start(60, at(n, OFF)); };
  const toggle = () => { if (on) drone.stop(); else drone.start(60, at(i, bend)); setOn(!on); };
  return (
    <>
      <div className="stage"><Keys className="five" label="Notes" names={RINGS} chosen={RING.indexOf(i)} onPick={(k) => pick(RING[k])} /><Slider label="Bend" value={bend} min={-40} max={40} step={2} onChange={(v) => { setBend(v); drone.bend(at(i, v)); }} /></div>
      <Dock>
        <div className="reading"><span className={`big ${bend ? '' : 'good'}`} role="status">{!bend ? 'Locked' : Math.abs(bend) <= 12 ? 'Slow wobble' : 'Fast wobble'}</span><span className="muted">Do and {noteName(i)}</span></div>
        <div className="transport"><span className="side" /><RoundButton icon={on ? 'pause' : 'play'} label={on ? 'Pause' : 'Play'} onClick={toggle} />{nav}</div>
      </Dock>
    </>
  );
}
/** Do sounds for as long as wanted, while the line shows how close the voice is. */
function HoldPage({ nav }: PageProps) {
  const { voice } = useSettings(), { mic, open, close, frame, error } = useMic(), drone = useDrone(), drill = useDrill(), points = useRef<{ t: number; m: number | null }[]>([]), inside = useRef(0);
  const [i, setI] = useState(4), [on, setOn] = useState(false), [word, setWord] = useState(''), target = singDo(voice) + PURE[i] / 100;
  frame.current = (f) => {
    if (!on) return;
    const m = f.rms > .004 ? f.midi : null; points.current.push({ t: mic.current?.ctx.currentTime ?? 0, m }); points.current = points.current.slice(-160);
    if (m === null) { inside.current = 0; return; }
    const off = m - target - 12 * Math.round((m - target) / 12), hit = Math.abs(off) <= .25;
    inside.current = hit ? inside.current + 1 : Math.max(0, inside.current - 3);
    setWord(!hit ? (off > 0 ? 'Lower' : 'Higher') : inside.current * 2048 / mic.current!.ctx.sampleRate > 1 ? 'Locked' : 'Hold');
  };
  const reset = () => { points.current = []; inside.current = 0; setWord(''); };
  const stop = () => { drone.stop(); close(); setOn(false); reset(); };
  useEffect(() => { if (on) { reset(); drone.start(singDo(voice)); } }, [voice]);
  const start = async () => { reset(); if (!(await open())) return; drill.stop(); drone.start(singDo(voice)); setOn(true); };
  return (
    <>
      <div className="stage">{error ? <p className="empty" role="alert">{error}</p> : <Ladder points={points} target={target} fine />}<p className="muted center">Use headphones</p><VoiceChoice /><Keys className="five" label="Notes" names={RINGS} chosen={RING.indexOf(i)} onPick={(k) => { reset(); setI(RING[k]); }} /></div>
      <Dock>
        <div className="reading"><span className={`big ${word === 'Locked' ? 'good' : ''}`} role="status">{word || '\u00a0'}</span></div>
        <div className="transport"><span className="side"><Button className="listen" icon="play" onClick={() => { stop(); drill.play(SING_KEY, [{ midi: singDo(voice), at: 0, len: 2 }, { midi: target, at: .6, len: 1.4 }]); }}>Hear it</Button></span>
          <RoundButton icon={on ? 'stop' : 'mic'} label={on ? 'Stop' : 'Sing'} onClick={() => (on ? stop() : void start())} />{nav}</div>
      </Dock>
    </>
  );
}
function FindPage({ nav }: PageProps) {
  const { turn, ask, stop, error } = useLock(), [i, setI] = useState(4), [word, setWord] = useState<string | null>();
  return (
    <>
      <div className="stage">{error ? <p className="empty" role="alert">{error}</p> : <p className="asked">{capital(noteName(i))}</p>}<p className="muted center">Use headphones</p><VoiceChoice disabled={!!turn} /><Keys className="five" label="Notes" names={RINGS} chosen={RING.indexOf(i)} onPick={(k) => { stop(); setWord(undefined); setI(RING[k]); }} /></div>
      <Dock>
        <div className="reading"><span className={`big ${turn || word === undefined ? '' : word ? 'fix' : 'good'} ${word && word.length > 20 ? 'long' : ''}`} role="status">{turn === 'listen' ? 'Listen' : turn === 'sing' ? 'Hold' : word === undefined ? '\u00a0' : word ?? 'Locked'}</span></div>
        <div className="transport"><span className="side" /><RoundButton icon={turn ? 'stop' : 'mic'} label={turn ? 'Stop' : 'Sing'} onClick={() => { if (turn) { stop(); return; } setWord(undefined); void ask(i, setWord); }} />{nav}</div>
      </Dock>
    </>
  );
}

export type Who = 'both' | 'mine' | 'theirs';
/** Two parts to listen to, together or one at a time, from any point. */
export function PartsPage({ song, who = 'both', choice, fresh, nav, named }: PageProps & { song: Song; who?: Who; choice?: ReactNode; fresh?: ReactNode; /** With colours and names under the notes. */ named?: boolean }) {
  const { view, on, beat, play, pause } = usePlay(song, named ? 'color' : 'ink', !named, false, who);
  return (
    <>
      <div className={`stage ${song.others && song.others.length > 1 ? 'wide' : ''}`}>{choice}{view}{fresh && <div className="under">{fresh}</div>}</div>
      <Dock><div className="reading"><Beats at={beat} /></div><div className="transport"><span className="side"><NonStop playing={!!on} start={() => play()} /></span><RoundButton icon={on ? 'pause' : 'play'} label={on ? 'Pause' : 'Play'} onClick={() => (on ? pause() : play())} />{nav}</div></Dock>
    </>
  );
}
export const Fresh = ({ name, onClick }: { name: string; onClick: () => void }) => <button type="button" className="text-btn" onClick={onClick}>{name}</button>;

export function RoundsPage({ page, nav }: PageProps & { page: number }) {
  const { voice } = useSettings(), [at, setAt] = useState(() => some(ROUND_TUNES)), [who, setWho] = useState<Who>('theirs'), song = roundSong(at, voice, page === 1), key = `${page}-${at}-${voice}`;
  const fresh = <Fresh name="New round" onClick={() => setAt((at + 1) % ROUND_TUNES)} />;
  if (page === 0) return <PartsPage key={key} song={song} who={who} fresh={fresh} nav={nav} choice={<Choice label="Voices" value={who} onChange={setWho} options={[['theirs', 'One voice'], ['both', 'Two voices']]} />} />;
  return <SingPage key={key} song={song} fresh={fresh} nav={nav} praise="Kept your place" judge={(r) => { const entry = r && judgeEntry(song, r); return entry && !entry.ok && /^(Late|Early)$/.test(entry.detail) ? `Came in ${entry.detail.toLowerCase()}` : barTrouble(song, r); }} />;
}

export function ThirdsPage({ page, nav }: PageProps & { page: number }) {
  const { voice } = useSettings(), [at, setAt] = useState(() => some(GAP_TUNES)), [is, setIs] = useState(0), song = gapSong(is, at, voice), key = `${page}-${is}-${at}-${voice}`;
  if (page === 1) return <GapPage nav={nav} />;
  const fresh = <Fresh name="New tune" onClick={() => setAt((at + 1) % GAP_TUNES)} />, choice = <Choice label="Width" value={String(is)} onChange={(v) => setIs(Number(v))} options={[['0', 'Thirds'], ['1', 'Sixths']]} />;
  return page === 0 ? <PartsPage key={key} song={song} who="both" fresh={fresh} nav={nav} choice={choice} /> : <SingPage key={key} song={song} fresh={fresh} nav={nav} above={choice} praise="Every note fits" />;
}
const GapPage = ({ nav }: PageProps) => <EarPage any={() => gapQuestions()[0]} tones={gapTones} is={(q: Gap) => q.is} names={GAPS} label="Width" className="gaps" nav={nav} say={(q) => `A ${GAPS[q.is].toLowerCase()}: ${SCALE[q.low].name} and ${SCALE[(q.low + GAP_BY[q.is]) % 7].name}`} />;

export function BassPage({ page, nav }: PageProps & { page: number }) {
  const drill = useDrill(), [step, setStep] = useState(page === 1 ? MIDDLE_C : 6), hear = (s: number) => drill.play(0, [{ midi: bassMidi(s), at: 0, len: .8 }]), put = (s: number) => { if (s !== step) { setStep(s); hear(s); } };
  if (page === 2) return <NamePage nav={nav} />;
  return (
    <>
      <div className="stage">{page === 0 ? <OneNote step={step} onPlace={put} sig={0} bass mark={{ step: 6, text: 'F' }} label="Place on the staff" /> : <GrandStaff step={step} onPlace={put} />}</div>
      <Dock>
        <div className="reading"><span className="big">{page && step === MIDDLE_C ? 'Middle C' : bassLetter(step)}</span><span className="muted">{page === 0 ? placeName(step) : step === MIDDLE_C ? 'Between the staves' : step > MIDDLE_C ? 'Treble clef' : 'Bass clef'}</span></div>
        <div className="transport"><span className="side" /><RoundButton icon="play" label="Hear it" onClick={() => hear(step)} />{nav}</div>
      </Dock>
    </>
  );
}
/** One note after another. The right answer sounds and moves on. */
function NamePage({ nav }: PageProps) {
  const drill = useDrill(), [qs, setQs] = useState(() => letterQuestions()), [word, setWord] = useState(''), [good, setGood] = useState(true), q = qs[0];
  const answer = (i: number) => {
    const ok = LETTERS[i] === bassLetter(q); setGood(ok);
    if (!ok) { setWord(`Not ${LETTERS[i]}. Count from F on line 4.`); return; }
    setWord(`Right, ${LETTERS[i]}`); drill.play(0, [{ midi: bassMidi(q), at: 0, len: .7 }]); let more = qs.slice(1); while (!more.length || more[0] === q) more = letterQuestions(); setQs(more);
  };
  return (
    <>
      <div className="stage"><Verdict word={word} good={good} /><OneNote step={q} sig={0} bass label={`A note on ${placeName(q).toLowerCase()}`} /></div>
      <Dock><Keys label="Letters" names={LETTERS} onPick={answer} /><div className="transport"><span className="side" /><span className="round-gap" />{nav}</div></Dock>
    </>
  );
}

export function OwnPage({ page, nav }: PageProps & { page: number }) {
  // The same tune stays through all three pages, so it is known by the time both parts sound.
  const { voice } = useSettings(), [at, setAt] = useState(() => some(DUET_TUNES)), [who, setWho] = useState<Who>('both'), song = duetSong(at, voice), key = `${page}-${at}-${voice}`;
  const fresh = <Fresh name="New tune" onClick={() => setAt((at + 1) % DUET_TUNES)} />;
  if (page === 0) return <PartsPage key={key} song={song} who={who} fresh={fresh} nav={nav} choice={<Choice label="Part" value={who} onChange={setWho} options={[['both', 'Both'], ['mine', 'Your part'], ['theirs', 'The tune']]} />} />;
  return <SingPage key={key} song={page === 1 ? { ...song, others: undefined } : song} fresh={fresh} nav={nav} praise={page === 1 ? 'Every note right' : 'You kept your part'} />;
}
