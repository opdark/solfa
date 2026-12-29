import { useEffect, useRef, useState } from 'react';
import { LETTERS, MOVES, READ_KEY, SCALE, bassLetter, echoQuestions, letterAt, letterQuestions, moveQuestions, placeName } from '../lessons/content';
import { LEAKED, judgeSight, judgeTaps, leaked, type Item, type Press } from '../lessons/judge';
import type { Song } from '../music/types';
import { assess, type Report } from '../audio/assess';
import type { Take } from '../audio/recorder';
import { newId } from '../audio/transcribe';
import { keepScore } from '../db';
import { sightTune } from '../music/library';
import { useSettings } from '../settings';
import { Beats } from './BarPlay';
import { MoveKeys, moveTones } from './LearnReader';
import { Dark, Dock, Keys, OneNote, Problem, Steps, TapPad, TwoNotes, rhythmSong, useDrill, type Run } from './lessonparts';
import { useSinging } from './useSinging';
import { Staff, type StaffHandle } from './Staff';
import { RoundButton } from './kit';

/** Collects one answer for each question, then hands them all over. */
export function useAnswers(of: number, onDone: Run['onDone']) {
  const [got, setGot] = useState<Item[]>([]);
  return [got.length, (label: string, ok: boolean, detail: string) => { const next = [...got, { label, ok, detail: ok ? 'Right' : detail }]; if (next.length === of) onDone(next); else setGot(next); }] as const;
}

export function NameLetters({ onDone, bass }: Run & { bass?: boolean }) {
  const [qs] = useState(() => letterQuestions()), [at, answer] = useAnswers(qs.length, onDone), q = qs[at], letter = bass ? bassLetter(q) : letterAt(q);
  return (
    <>
      <Steps of={qs.length} at={at} /><h2>Which letter?</h2>
      <div className="stage"><OneNote step={q} sig={0} bass={bass} label={`A note on ${placeName(q).toLowerCase()}`} /></div>
      <Dock><Keys key={at} label="Letters" names={LETTERS} onPick={(i) => answer(`${placeName(q)}, ${letter}`, LETTERS[i] === letter, `You said ${LETTERS[i]}`)} /></Dock>
    </>
  );
}

export function EchoBars({ onDone }: Run) {
  const [qs] = useState(() => echoQuestions().map((l) => rhythmSong(l))), [at, answer] = useAnswers(qs.length, onDone), song = qs[at];
  const done = (presses: Press[]) => { const wrong = judgeTaps(song.notes, presses); answer(`Bar ${at + 1}`, !wrong, wrong ?? ''); };
  return <><Steps of={qs.length} at={at} /><h2>Listen, then tap bar {at + 1}</h2><div className="stage"><TapPad key={at} song={song} echo onDone={done} /></div></>;
}

export function NameMoves({ onDone }: Run) {
  const drill = useDrill(), [qs] = useState(() => moveQuestions()), [at, answer] = useAnswers(qs.length, onDone), q = qs[at];
  const play = () => drill.play(READ_KEY, moveTones(q));
  useEffect(() => { if (q.by === 'ear') play(); else drill.stop(); }, [at]);
  return (
    <>
      <Steps of={qs.length} at={at} /><h2>{q.by === 'eye' ? 'What do you see?' : 'What do you hear?'}</h2>
      <div className="stage">{q.by === 'eye' ? <TwoNotes move={q} /> : <div className="ear"><RoundButton icon="play" label="Hear it again" onClick={play} /></div>}</div>
      <Dock><MoveKeys key={at} onPick={(i) => answer(`${SCALE[q.from].name} to ${SCALE[q.to].name}, by ${q.by}`, i === q.is, `You said ${MOVES[i].toLowerCase()}`)} /></Dock>
    </>
  );
}

export function SingSight({ onDone }: Run) {
  const { voice } = useSettings(), [song] = useState(() => sightTune(String(Math.random()), 2, voice));
  return <SingTune song={song} say="Read it through, then sing." onReport={async (report) => { await keepScore(newId(), report).catch(() => {}); onDone(judgeSight(report)); }} />;
}
/** Four bars to sing from the staff, from Do and a count. */
export function SingTune({ song, say, home, onReport }: { /** The note given first, when it is not Do. */ home?: number; song: Song; say: string; onReport: (report: Report, take: Take) => void | Promise<void> }) {
  const staff = useRef<StaffHandle>(null), of = Math.ceil(Math.max(...song.notes.map((n) => n.start + n.len)) / song.beats);
  const { phase, error, fail, start, lead, pulse, bar, tooQuiet, counting } = useSinging(song, { home, onLive: (b) => staff.current?.follow(b), onTake: async (take) => {
    if (leaked(song, take.pcm, take.rate, take.zero)) { fail(LEAKED); return; }
    const report = assess(song, take.pcm, take.rate, take.zero);
    if (!report) { fail('No clear notes heard. Sing closer to the microphone.'); return; }
    await onReport(report, take);
  } });
  if (phase === 'failed') return <Problem text={error} again={() => void start()} />;
  return (
    <>
      <div className={`stage ${song.others && song.others.length > 1 ? 'wide' : ''}`}><Staff ref={staff} song={song} look="ink" plain fill={!!song.others} />{song.others && <Dark many={song.others.length > 1} />}</div>
      <Dock>
        {phase === 'ready' ? <p className="muted center">{say}</p>
          : <div className="reading"><span className="big" role="status">{phase === 'marking' ? '\u00a0' : lead ?? `Bar ${Math.min(of, bar)} of ${of}`}</span><Beats at={phase === 'singing' ? pulse : null} /><span className="muted hint">{!counting && tooQuiet ? 'Too quiet. Move closer.' : ''}</span></div>}
        <div className="transport"><span className="side" /><RoundButton icon="mic" label="Sing" disabled={phase !== 'ready'} onClick={() => void start()} /><span className="side" /></div>
      </Dock>
    </>
  );
}
