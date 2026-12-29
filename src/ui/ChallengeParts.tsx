import { useEffect, useRef, useState } from 'react';
import { GAPS, GAP_BY, SCALE, SING_KEY, gapQuestions, lockQuestions, noteName, pickSome } from '../lessons/content';
import { LEAKED, judgeEntry, judgeOwn, judgePart, judgeSight, type Item } from '../lessons/judge';
import { DUET_TUNES, GAP_TUNES, ROUND_TUNES, duetSong, gapSong, roundSong } from '../music/parts';
import { settings } from '../settings';
import { NameLetters, SingTune } from './ChallengeReader';
import { Dock, Keys, Problem, Steps, useDrill, type Run } from './lessonparts';
import { gapTones, useLock } from './partparts';
import { RoundButton } from './kit';

const capital = (s: string) => s[0].toUpperCase() + s.slice(1), some = (n: number) => Math.floor(Math.random() * n);

export function LockNotes({ onDone }: Run) {
  const { turn, ask, error } = useLock(), [qs] = useState(() => lockQuestions()), [at, setAt] = useState(0), [stuck, setStuck] = useState(''), items = useRef<Item[]>([]);
  const next = (i: number) => { setAt(i); void ask(qs[i], (wrong) => { if (wrong === LEAKED) { setStuck(wrong); return; } items.current.push({ label: `${capital(noteName(qs[i]))} over Do`, ok: !wrong, detail: wrong ?? 'Locked' }); if (i + 1 < qs.length) next(i + 1); else onDone(items.current); }); };
  // Carries on from the note that could not be heard.
  const start = () => { setStuck(''); next(items.current.length); };
  useEffect(() => { const wait = setTimeout(start, 0); return () => clearTimeout(wait); }, []);
  if (error || stuck) return <Problem text={error || stuck} again={start} />;
  return <><Steps of={qs.length} at={at} /><div className="stage"><p className="asked">{capital(noteName(qs[at]))}</p><p className={`turn ${turn === 'sing' ? 'sing' : ''}`} role="status">{turn === 'sing' ? 'Hold' : 'Listen'}</p><p className="muted center">Use headphones</p></div></>;
}

export function SingRound({ onDone }: Run) {
  const [song] = useState(() => roundSong(some(ROUND_TUNES), settings().voice));
  return <SingTune song={song} say="Count two bars, then come in." onReport={(r) => { const [notes, pitch, rhythm, stops] = judgeSight(r); onDone([judgeEntry(song, r), notes, pitch, rhythm, stops]); }} />;
}

export function NameGaps({ onDone }: Run) {
  const drill = useDrill(), [qs] = useState(() => gapQuestions()), [tunes] = useState(() => pickSome(GAP_TUNES, 2)), [got, setGot] = useState<Item[]>([]), at = got.length, of = qs.length + 2, q = qs[at];
  const add = (item: Item) => { const next = [...got, item]; if (next.length === of) onDone(next); else setGot(next); }, play = () => drill.play(SING_KEY, gapTones(q));
  useEffect(() => { if (q) play(); else drill.stop(); }, [at]);
  if (!q) { const is = at - qs.length, song = gapSong(is, tunes[is], settings().voice); return <><Steps of={of} at={at} /><SingTune key={at} song={song} say={`Sing the lower part, in ${GAPS[is].toLowerCase()}s.`} onReport={(r) => add(judgePart(`Singing ${GAPS[is].toLowerCase()}s`, r))} /></>; }
  return (
    <>
      <Steps of={of} at={at} /><h2>Third or sixth?</h2>
      <div className="stage"><div className="ear"><RoundButton icon="play" label="Hear it again" onClick={play} /></div></div>
      <Dock><Keys key={at} className="gaps" label="Width" names={GAPS} onPick={(i) => add({ label: `${SCALE[q.low].name} and ${SCALE[(q.low + GAP_BY[q.is]) % 7].name}`, ok: i === q.is, detail: i === q.is ? 'Right' : `You said ${GAPS[i].toLowerCase()}` })} /></Dock>
    </>
  );
}

export const NameBass = ({ onDone }: Run) => <NameLetters onDone={onDone} bass />;

export function SingOwn({ onDone }: Run) {
  const [song] = useState(() => duetSong(some(DUET_TUNES), settings().voice));
  return <SingTune song={song} say="Sing the lower part." onReport={(r) => onDone([...judgeSight(r), judgeOwn(song, r)])} />;
}
