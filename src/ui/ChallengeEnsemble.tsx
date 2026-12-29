import { useEffect, useRef, useState } from 'react';
import { CHORDS, SING_KEY, chordQuestions, endingQuestions, pickSome } from '../lessons/content';
import { judgeBlend, judgeOwn, judgeSight, type Item } from '../lessons/judge';
import type { Tone } from '../audio/drill';
import { CHOIR_PIECES, HOLD_CHORDS, PARTS, PHRASE_ENDS, choirSong, holdSong } from '../music/choir';
import { minorTune } from '../music/library';
import { settings } from '../settings';
import { SingTune, useAnswers } from './ChallengeReader';
import { ENDS, chordTones, endingTones } from './ensembleparts';
import { Dock, Keys, Steps, useDrill, type Run } from './lessonparts';
import { RoundButton } from './kit';

/** One question after another, each heard as often as wanted. */
export function HearOnes<Q>({ questions, ask, tones, is, names, label, className, name, onDone }: Run & { questions: () => Q[]; ask: string; tones: (q: Q) => Tone[]; is: (q: Q) => number; names: string[]; label: string; className?: string; /** What the question was, for the result. */ name: (q: Q) => string }) {
  const drill = useDrill(), [qs] = useState(questions), [at, answer] = useAnswers(qs.length, onDone), q = qs[at], play = () => drill.play(SING_KEY, tones(q));
  useEffect(play, [at]);
  return (
    <>
      <Steps of={qs.length} at={at} /><h2>{ask}</h2>
      <div className="stage"><div className="ear"><RoundButton icon="play" label="Hear it again" onClick={play} /></div></div>
      <Dock><Keys key={at} className={className} label={label} names={names} onPick={(i) => answer(name(q), i === is(q), `You said ${names[i]}`)} /></Dock>
    </>
  );
}
const NAMES = CHORDS.map((c) => c.name);
export const NameChords = ({ onDone }: Run) => <HearOnes onDone={onDone} questions={() => chordQuestions()} ask="Do chord first. Which is next?" tones={chordTones} is={(q) => q} names={NAMES} label="Chords" className="three" name={(q) => `${NAMES[q]} chord`} />;
export const TellEndings = ({ onDone }: Run) => <HearOnes onDone={onDone} questions={() => endingQuestions(PHRASE_ENDS)} ask="Closed or open?" tones={endingTones} is={(q) => Number(q.open)} names={ENDS} label="Endings" className="gaps" name={(q) => `${ENDS[Number(q.open)]} ending`} />;

export function SingMinor({ onDone }: Run) {
  const [song] = useState(() => minorTune(String(Math.random()), settings().voice));
  return <SingTune song={song} home={song.notes[0].midi} say="La is home. Read it through, then sing." onReport={(r) => onDone(judgeSight(r))} />;
}

export function BlendIn({ onDone }: Run) {
  const [at, setAt] = useState(0), [songs] = useState(() => pickSome(HOLD_CHORDS, 2).map((i, k) => holdSong(i, k === 1, settings().voice))), got = useRef<Item[]>([]), song = songs[at];
  return <><Steps of={2} at={at} /><SingTune key={at} song={song} home={song.notes[0].midi} say={at ? 'Grow with the others.' : 'Stay level with the others.'} onReport={(_, t) => { got.current.push(...judgeBlend(song, t.pcm, t.rate, t.zero, at === 1).map((x) => ({ ...x, label: `Chord ${at + 1}: ${x.label.toLowerCase()}` }))); if (at) onDone(got.current); else setAt(1); }} /></>;
}

export function SingTwoParts({ onDone }: Run) {
  const [at, setAt] = useState(0), [songs] = useState(() => { const piece = Math.floor(Math.random() * CHOIR_PIECES); return pickSome(4, 2).map((part) => ({ part, song: choirSong(piece, part) })); }), got = useRef<Item[]>([]), { part, song } = songs[at];
  return <><Steps of={2} at={at} /><SingTune key={at} song={song} say={`Sing the ${PARTS[part].toLowerCase()} part.`} onReport={(r) => { got.current.push(...[...judgeSight(r).slice(0, 3), judgeOwn(song, r)].map((x) => ({ ...x, label: `${PARTS[part]}: ${x.label.toLowerCase()}` }))); if (at) onDone(got.current); else setAt(1); }} /></>;
}
