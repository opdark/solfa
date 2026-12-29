import { useEffect, useRef, useState } from 'react';
import { SIGNS, SING_KEY, TIMES, dottedQuestions, leapQuestions, metreQuestions, noteName, pickSome, signQuestions } from '../lessons/content';
import { judgePhrases, judgeTaps, type Item, type Press, type Swell } from '../lessons/judge';
import { PHRASE_TUNES, phraseTune } from '../music/library';
import { pitchOf } from '../music/theory';
import { useSettings } from '../settings';
import { SingTune, useAnswers } from './ChallengeReader';
import { Dock, Keys, Problem, Steps, TapPad, rhythmSong, useDrill, type Run } from './lessonparts';
import { LeapStaff, SWELLS, SignKeys, SwellShape, signTones, timeTones, useLeap, useSwell } from './melodyparts';
import { Staff } from './Staff';
import { RoundButton } from './kit';

export function SingLeaps({ onDone }: Run) {
  const { turn, ask, error } = useLeap(), [qs] = useState(() => leapQuestions()), [at, setAt] = useState(0), items = useRef<Item[]>([]);
  const next = (i: number) => { setAt(i); void ask(qs[i], (wrong) => { items.current.push({ label: `${noteName(qs[i].from)} to ${noteName(qs[i].to)}`.replace(/^./, (c) => c.toUpperCase()), ok: !wrong, detail: wrong ?? 'Landed' }); if (i + 1 < qs.length) next(i + 1); else onDone(items.current); }); };
  const start = () => { items.current = []; next(0); };
  useEffect(() => { const wait = setTimeout(start, 0); return () => clearTimeout(wait); }, []);
  if (error) return <Problem text={error} again={start} />;
  return <><Steps of={qs.length} at={at} /><div className="stage"><LeapStaff leap={qs[at]} /><p className={`turn ${turn === 'sing' ? 'sing' : ''}`} role="status">{turn === 'sing' ? 'Sing both' : 'Listen'}</p></div></>;
}

export function TapDotted({ onDone }: Run) {
  const [qs] = useState(() => dottedQuestions().map((l) => rhythmSong(l))), [at, answer] = useAnswers(qs.length, onDone);
  return <><Steps of={qs.length} at={at} /><h2>Tap rhythm {at + 1}</h2><div className="stage"><TapPad key={at} song={qs[at]} onDone={(p: Press[]) => { const wrong = judgeTaps(qs[at].notes, p); answer(`Rhythm ${at + 1}`, !wrong, wrong ?? ''); }} /></div></>;
}

export function NameTimes({ onDone }: Run) {
  const drill = useDrill(), [{ ear, tap }] = useState(() => { const q = metreQuestions(); return { ear: q.ear, tap: q.tap.map((x) => ({ name: x.six ? '6/8' : '3/4', song: rhythmSong(x.lengths, { beats: 3, six: x.six }) })) }; }), of = ear.length + tap.length, [at, answer] = useAnswers(of, onDone);
  const play = () => drill.play(SING_KEY, timeTones(ear[at])), t = tap[at - ear.length];
  useEffect(() => { if (at < ear.length) play(); else drill.stop(); }, [at]);
  if (t) return <><Steps of={of} at={at} /><h2>Tap it in {t.name}</h2><div className="stage"><TapPad key={at} song={t.song} onDone={(p: Press[]) => { const wrong = judgeTaps(t.song.notes, p); answer(`Tapping ${t.name}`, !wrong, wrong ?? ''); }} /></div></>;
  return (
    <>
      <Steps of={of} at={at} /><h2>Which time do you hear?</h2>
      <div className="stage"><div className="ear"><RoundButton icon="play" label="Hear it again" onClick={play} /></div></div>
      <Dock><Keys key={at} className="times" label="Times" names={TIMES} onPick={(i) => answer(`${TIMES[ear[at]]}, by ear`, i === ear[at], `You said ${TIMES[i]}`)} /></Dock>
    </>
  );
}

const MARKS = 4;
export function MarkPhrases({ onDone }: Run) {
  const { voice } = useSettings(), [qs] = useState(() => pickSome(PHRASE_TUNES, MARKS + 1)), [got, setGot] = useState<Item[]>([]), at = got.length, song = phraseTune(qs[at], voice);
  if (at === MARKS) return <><Steps of={MARKS + 1} at={at} /><SingTune song={song} say="One breath for each curve." onReport={(r) => onDone([...got, ...judgePhrases(song, r)])} /></>;
  const end = song.phrases![0][1], answer = song.notes.find((n) => n.start + n.len === end)!;
  const pick = (id: string) => { const ok = id === answer.id, n = song.notes.find((x) => x.id === id)!; setGot([...got, { label: `Breath ${at + 1}`, ok, detail: ok ? 'Right' : `After ${pitchOf(answer.midi, song.key).name}, not ${pitchOf(n.midi, song.key).name} in bar ${Math.floor(n.start / 4) + 1}` }]); };
  return <><Steps of={MARKS + 1} at={at} /><h2>Tap the note to breathe after</h2><div className="stage"><Staff key={at} song={{ ...song, phrases: undefined }} look="ink" plain fill onPick={pick} /></div></>;
}

const SHAPES: Swell[] = ['step', 'grow', 'fade'];
export function NameLoudness({ onDone }: Run) {
  const drill = useDrill(), [qs] = useState(() => signQuestions()), [got, setGot] = useState<Item[]>([]), at = got.length, of = qs.length + SHAPES.length;
  const play = () => drill.play(SING_KEY, signTones(qs[at]));
  useEffect(() => { if (at < qs.length) play(); else drill.stop(); }, [at]);
  if (at >= qs.length) return <SingLoudness done={at} of={of} onDone={(items) => onDone([...got, ...items])} />;
  return (
    <>
      <Steps of={of} at={at} /><h2>How is it the second time?</h2>
      <div className="stage"><div className="ear"><RoundButton icon="play" label="Hear it again" onClick={play} /></div></div>
      <Dock><SignKeys key={at} onPick={(i) => setGot([...got, { label: `${SIGNS[qs[at]].name}, by ear`, ok: i === qs[at], detail: i === qs[at] ? 'Right' : `You said ${SIGNS[i].name.toLowerCase()}` }])} /></Dock>
    </>
  );
}
function SingLoudness({ done, of, onDone }: Run & { done: number; of: number }) {
  const { run, busy, word, points, error } = useSwell(), [at, setAt] = useState(0), items = useRef<Item[]>([]), shape = SHAPES[at];
  const sing = () => void run(shape, (wrong) => { items.current.push({ label: SWELLS[shape].name, ok: !wrong, detail: wrong ?? 'Well shaped' }); if (at + 1 < SHAPES.length) { points.current = []; setAt(at + 1); } else onDone(items.current); });
  if (error) return <Problem text={error} again={sing} />;
  return (
    <>
      <Steps of={of} at={done + at} /><h2>{SWELLS[shape].name}</h2>
      <div className="stage"><SwellShape shape={shape} points={points} /></div>
      <Dock><div className="reading"><span className="big" role="status">{busy ? word(shape) : '\u00a0'}</span></div><div className="transport"><span className="side" /><RoundButton icon="mic" label="Sing" disabled={busy} onClick={sing} /><span className="side" /></div></Dock>
    </>
  );
}
