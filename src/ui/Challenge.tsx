import { useEffect, useRef, useState } from 'react';
import { practised, progress } from '../db';
import { homeName, homePath } from './places';
import { CONCEPTS, DO_PLACE, READ_DO, READ_KEY, SCALE, SING_KEY, findQuestions, nameAt, nameQuestions, pitchQuestions, placeName, placeQuestions, rhythmQuestions, singDo, type Concept } from '../lessons/content';
import { IN_TUNE, inWords, judgeHold, judgeTaps, sungOff, type Item } from '../lessons/judge';
import { remember, settings, useSettings } from '../settings';
import { EchoBars, NameLetters, NameMoves, SingSight } from './ChallengeReader';
import { MarkPhrases, NameLoudness, NameTimes, SingLeaps, TapDotted } from './ChallengeMelody';
import { LockNotes, NameBass, NameGaps, SingOwn, SingRound } from './ChallengeParts';
import { BlendIn, NameChords, SingMinor, SingTwoParts, TellEndings } from './ChallengeEnsemble';
import { FinishRecording, FixNotes, KeepPattern, PlanTextures, WriteFloor } from './ChallengeArrange';
import { Button, Choice, IconButton, RoundButton, swap } from './kit';
import { Dock, NoteKeys, OneNote, Problem, Steps, TAP_BEAT, TapPad, rhythmSong, useDrill, useMic, type Run } from './lessonparts';


function PlaceNotes({ onDone }: Run) {
  const [qs] = useState(() => placeQuestions()), [got, setGot] = useState<Item[]>([]), [step, setStep] = useState<number | null>(null), q = qs[got.length];
  const check = () => {
    const chose = q.ask.includes('Do') ? nameAt(step!) : placeName(step!);
    const next = [...got, { label: q.ask, ok: step === q.step, detail: step === q.step ? 'Right' : `You chose ${chose}` }];
    if (next.length === qs.length) onDone(next); else { setGot(next); setStep(null); }
  };
  return (
    <>
      <Steps of={qs.length} at={got.length} /><h2>{q.ask}</h2>
      <div className="stage"><OneNote step={step} onPlace={setStep} label="Place the note" /></div>
      <Dock><div className="transport"><span className="side" /><RoundButton icon="check" label="Place it here" disabled={step === null} onClick={check} /><span className="side" /></div></Dock>
    </>
  );
}

function NameNotes({ onDone }: Run) {
  const drill = useDrill(), [qs] = useState(() => nameQuestions()), [got, setGot] = useState<Item[]>([]), q = qs[got.length];
  const play = () => drill.play(READ_KEY, [{ midi: READ_DO, at: 0, len: .9 }, { midi: READ_DO + SCALE[q.note].up, at: 1.05, len: 1.2 }]);
  useEffect(() => { if (q.by === 'ear') play(); else drill.stop(); }, [got.length]);
  const answer = (i: number) => {
    const next = [...got, { label: `${SCALE[q.note].name}, by ${q.by}`, ok: i === q.note, detail: i === q.note ? 'Right' : `You said ${SCALE[i].name}` }];
    if (next.length === qs.length) onDone(next); else setGot(next);
  };
  return (
    <>
      <Steps of={qs.length} at={got.length} /><h2>{q.by === 'eye' ? 'Name this note' : 'Do, then which note?'}</h2>
      <div className="stage">{q.by === 'eye' ? <OneNote step={DO_PLACE + q.note} label={`A note on ${placeName(DO_PLACE + q.note).toLowerCase()}`} /> : <div className="ear"><RoundButton icon="play" label="Hear it again" onClick={play} /></div>}</div>
      <Dock><NoteKeys key={got.length} onPick={answer} /></Dock>
    </>
  );
}

function TapRhythms({ onDone }: Run) {
  const [qs] = useState(() => rhythmQuestions()), [got, setGot] = useState<Item[]>([]), song = rhythmSong(qs[got.length]);
  const done = (presses: Parameters<typeof judgeTaps>[1]) => {
    const wrong = judgeTaps(song.notes, presses), next = [...got, { label: `Rhythm ${got.length + 1}`, ok: !wrong, detail: wrong ?? 'Right' }];
    if (next.length === qs.length) onDone(next); else setGot(next);
  };
  return <><Steps of={qs.length} at={got.length} /><h2>Rhythm {got.length + 1}</h2><div className="stage"><TapPad key={got.length} song={song} onDone={done} /></div></>;
}

export const SING_FOR = 2.6;
function SingBack({ onDone, find }: Run & { /** Only Do is given; the note is named, not heard. */ find?: boolean }) {
  const { mic, open, error } = useMic(), drill = useDrill(), [qs] = useState(() => (find ? findQuestions() : pitchQuestions())), [at, setAt] = useState(0), [turn, setTurn] = useState<'listen' | 'sing'>('listen');
  const items = useRef<Item[]>([]), timer = useRef(0), low = singDo(settings().voice);
  const ask = (i: number) => {
    const m = mic.current; if (!m) return;
    const n = SCALE[qs[i]], target = low + n.up; setAt(i); setTurn('listen');
    drill.play(SING_KEY, [{ midi: find ? low : target, at: 0, len: 1.1 }], { end: 1.35, onEnd: () => {
      setTurn('sing'); const from = m.ctx.currentTime;
      timer.current = window.setTimeout(() => {
        const off = sungOff(m.cut(from, m.ctx.currentTime), m.ctx.sampleRate, target);
        items.current.push({ label: `Note ${i + 1}, ${n.name}`, ok: off !== null && Math.abs(off) <= IN_TUNE, detail: inWords(off) });
        if (i + 1 < qs.length) ask(i + 1); else onDone(items.current);
      }, (find ? 4 : SING_FOR) * 1000);
    } });
  };
  const start = async () => { items.current = []; if (await open()) ask(0); };
  useEffect(() => { const wait = setTimeout(() => void start(), 0); return () => { clearTimeout(wait); clearTimeout(timer.current); }; }, []);
  if (error) return <Problem text={error} again={() => void start()} />;
  return <><Steps of={qs.length} at={at} /><div className="stage">{find && <p className="asked">{SCALE[qs[at]].name}</p>}<p className={`turn ${turn}`} role="status">{turn === 'listen' ? (find ? 'Do' : 'Listen') : 'Sing'}</p></div></>;
}
const FindNotes = ({ onDone }: Run) => <SingBack onDone={onDone} find />;

function HoldNote({ onDone }: Run) {
  const { open, error } = useMic(), drill = useDrill(), [beat, setBeat] = useState<number | null>(null), timer = useRef(0), low = singDo(settings().voice);
  const start = async () => {
    const m = await open(); if (!m) return;
    // Do, then four clicks, then hold. The clicks stop before the singing starts.
    const lead = 1.6;
    drill.play(SING_KEY, [{ midi: low, at: 0, len: 1.2 }], {
      clicks: [0, 1, 2, 3].map((i) => lead + i * TAP_BEAT), end: lead + 4 * TAP_BEAT + 9.5 * TAP_BEAT, onTime: (t) => setBeat(t < lead ? null : Math.floor((t - lead) / TAP_BEAT) - 4),
      onEnd: () => { const now = m.ctx.currentTime; onDone(judgeHold(m.cut(now - 9.9 * TAP_BEAT, now), m.ctx.sampleRate, TAP_BEAT, 8)); },
    });
  };
  useEffect(() => { const wait = setTimeout(() => void start(), 0); return () => { clearTimeout(wait); clearTimeout(timer.current); }; }, []);
  if (error) return <Problem text={error} again={() => void start()} />;
  return <><Steps of={8} at={beat === null ? -1 : Math.max(-1, Math.min(8, beat))} /><div className="stage"><p className={`turn ${beat !== null && beat >= 0 ? 'sing' : 'listen'}`} role="status">{beat === null ? 'Listen' : beat < 0 ? beat + 5 : beat < 8 ? 'Hold' : 'Let go'}</p></div></>;
}

export function Challenge({ concept }: { concept: Concept }) {
  const { voice } = useSettings(), [items, setItems] = useState<Item[]>(), [round, setRound] = useState(0), [note, setNote] = useState('');
  const sings = ['pitch', 'breath', 'scale', 'sight', 'leaps', 'phrasing', 'dynamics', 'tuning', 'rounds', 'thirds', 'own', 'minor', 'blend'].includes(concept.id), cold = !!navigator.userActivation && !navigator.userActivation.hasBeenActive;
  useEffect(() => { if (settings().lesson !== concept.id) remember('lesson', concept.id); }, []);
  // After a reload browsers hold back sound until a tap.
  useEffect(() => { if (cold) swap(homePath()); }, []);
  const done = async (list: Item[], more = '') => { setNote(more); const best = list.filter((i) => i.ok).length; try { await progress(concept.id, (p) => ({ best: Math.max(p.best, best), of: concept.of, passed: p.passed || best >= concept.pass })); await practised('lesson'); } finally { setItems([...list]); } };
  const again = () => { setItems(undefined); setRound(round + 1); };
  const back = <IconButton icon="back" label={`Back to ${homeName()}`} onClick={() => swap(homePath())} />;
  if (cold) return null;
  if (!items) {
    const Run = { staff: PlaceNotes, seven: NameNotes, beat: TapRhythms, pitch: SingBack, breath: HoldNote, letters: NameLetters, scale: FindNotes, eighths: EchoBars, steps: NameMoves, sight: SingSight, leaps: SingLeaps, dotted: TapDotted, metre: NameTimes, phrasing: MarkPhrases, dynamics: NameLoudness, tuning: LockNotes, rounds: SingRound, thirds: NameGaps, bass: NameBass, own: SingOwn, chords: NameChords, cadences: TellEndings, minor: SingMinor, blend: BlendIn, any: SingTwoParts, floor: WriteFloor, leading: FixNotes, texture: PlanTextures, drums: KeepPattern, record: FinishRecording }[concept.id];
    return <><div className="bar">{back}<h1 className="grow">{concept.name}</h1></div><main className="lesson"><Run key={round} onDone={(l, more) => void done(l, more).catch(() => {})} /></main></>;
  }
  const score = items.filter((i) => i.ok).length, passed = score >= concept.pass, next = CONCEPTS[CONCEPTS.indexOf(concept) + 1];
  const shown = ['breath', 'sight', 'rounds', 'own', 'minor', 'drums', 'record'].includes(concept.id) ? items : items.filter((i) => !i.ok);
  return (
    <>
      <div className="bar">{back}<h1 className="grow">{passed ? 'Passed' : 'Not yet'}, {score} of {items.length}</h1></div>
      <main>
        {!passed && <p className="muted">{concept.pass} to pass</p>}{note && <p className="muted">{note}</p>}
        {shown.length ? <ul className="skills one" aria-label="Result">{shown.map((i, k) => <li key={k}><strong>{i.label}</strong><span className={`level ${i.ok ? 'secure' : 'practise'}`}>{i.detail}</span></li>)}</ul> : <p className="empty">Every one right</p>}
      </main>
      <Dock>
        {sings && !passed && <Choice label="Voice" value={voice} onChange={(v) => remember('voice', v)} options={[['low', 'Low voice'], ['high', 'High voice']]} />}
        <div className="transport">
          <span className="side"><Button onClick={() => swap(`/lessons/${concept.id}/learn`)}>Learn</Button></span>
          <RoundButton icon="redo" label="Try again" onClick={again} />
          <span className="side">{passed && <Button primary onClick={() => swap(next ? `/lessons/${next.id}/learn` : '/lessons')}>{next ? 'Next' : 'Lessons'}</Button>}</span>
        </div>
      </Dock>
    </>
  );
}
