import { useEffect, useRef, useState } from 'react';
import type { Song } from '../music/types';
import { barTrouble, barsOf, doFor, type Bar } from '../music/bars';
import { pitchOf } from '../music/theory';
import { assess } from '../audio/assess';
import { judgeTaps } from '../lessons/judge';
import { SCALE } from '../lessons/content';
import { db, learnBar } from '../db';
import { Dock, NoteKeys, Steps, TapPad, useDrill } from './lessonparts';
import { useSinging } from './useSinging';
import { Staff, type StaffHandle } from './Staff';
import { Button, IconButton, RoundButton, swap } from './kit';

type StepProps = { bar: Bar; onDone: () => void };
const Skip = ({ onClick }: { onClick: () => void }) => <button type="button" className="text-btn" onClick={onClick}>Skip</button>;

/** Name each note, from the staff alone. A wrong answer says which way to look. */
function ReadBar({ bar, onDone }: StepProps) {
  const drill = useDrill(), { song } = bar, [i, setI] = useState(0), [word, setWord] = useState('');
  // The same note twice running is only asked once.
  const ask = song.notes.filter((n, k) => !k || n.midi !== song.notes[k - 1].midi), note = ask[i], timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [busy, setBusy] = useState(false);
  const answer = (k: number) => {
    const p = pitchOf(note.midi, song.key), right = SCALE.findIndex((s) => s.s === p.syllable);
    if (k !== right) { setWord(`Not ${SCALE[k].name}. ${k < right ? 'Higher' : 'Lower'}.`); return; }
    setWord(p.name); drill.play(song.key, [{ midi: note.midi, at: 0, len: .5 }]);
    if (i + 1 < ask.length) setI(i + 1); else { setBusy(true); timer.current = window.setTimeout(onDone, 700); }
  };
  return (
    <>
      <div className="stage"><Staff song={song} look="ink" plain fill selected={new Set([note.id])} /><p className={`verdict center ${word.startsWith('Not') ? 'off' : ''}`} role="status">{word || '\u00a0'}</p></div>
      <Dock><NoteKeys onPick={answer} disabled={busy} /><div className="transport"><span className="side" /><Skip onClick={onDone} /><span className="side" /></div></Dock>
    </>
  );
}

function TapBar({ bar, onDone }: StepProps) {
  const [word, setWord] = useState(''), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <>
      <div className="stage"><TapPad song={bar.song} line startLabel={word && word !== 'Right' ? 'Try again' : 'Start'} onStart={() => { clearTimeout(timer.current); setWord(''); }}
        onDone={(p) => { const wrong = judgeTaps(bar.song.notes, p); setWord(wrong ?? 'Right'); if (!wrong) timer.current = window.setTimeout(onDone, 700); }} />
        <p className={`verdict center ${word && word !== 'Right' ? 'off' : ''}`} role="status">{word || '\u00a0'}</p></div>
      <Dock><div className="transport"><span className="side" /><Skip onClick={onDone} /><span className="side" /></div></Dock>
    </>
  );
}

function SingBar({ bar, home, onLearned, next, onNext }: { bar: Bar; home: number; onLearned: () => Promise<void>; /** What comes after this bar. */ next: string; onNext: () => void }) {
  const drill = useDrill(), staff = useRef<StaffHandle>(null), { song } = bar, [word, setWord] = useState(''), [good, setGood] = useState(false), pace = 60 / song.bpm;
  const { phase, setPhase, error, fail, start, lead, pulse, tooQuiet, counting, gone } = useSinging(song, { home, onTake: async (take) => {
    const wrong = barTrouble(song, assess(song, take.pcm, take.rate, take.zero));
    if (!wrong) try { await onLearned(); } catch { fail('Couldn’t save. This device may be out of space.'); return; }
    if (gone.current) return;
    setGood(!wrong); setWord(wrong ?? 'Learned'); setPhase('ready');
  } });
  const busy = phase === 'starting' || phase === 'singing' || phase === 'marking';
  const hear = () => drill.play(song.key, song.notes.map((n) => ({ midi: n.midi, at: n.start * pace, len: n.len * pace - .03 })), { end: song.beats * pace, onTime: (t) => staff.current?.setBeat(Math.max(0, Math.min(song.beats - .01, t / pace))), onEnd: () => staff.current?.setBeat(null) });
  return (
    <>
      <div className="stage">{phase === 'failed' ? <p className="empty" role="alert">{error}</p> : <Staff ref={staff} song={song} look="ink" plain fill />}</div>
      <Dock>
        <div className="reading"><span className={`big ${busy ? '' : good ? 'good' : 'fix'}`} role="status">{busy ? (phase === 'marking' ? '\u00a0' : lead ?? 'Sing') : word || '\u00a0'}</span>
          <span className="dots" aria-hidden="true">{Array.from({ length: song.beats }, (_, i) => <i key={i} className={phase === 'singing' && i === pulse ? 'on' : ''} />)}</span>
          <span className="muted hint">{phase === 'singing' && !counting && tooQuiet ? 'Too quiet. Move closer.' : ''}</span></div>
        <div className="transport"><span className="side"><Button className="listen" icon="play" disabled={busy} onClick={hear}>Hear it</Button></span>
          <RoundButton icon={good ? 'redo' : 'mic'} label={good ? 'Sing it again' : 'Sing this bar'} disabled={busy} onClick={() => { drill.stop(); staff.current?.setBeat(null); setGood(false); setWord(''); void start(); }} />
          <span className="side">{good ? <Button primary onClick={onNext}>{next}</Button> : <Skip onClick={onNext} />}</span></div>
      </Dock>
    </>
  );
}

const STEPS = ['Name each note', 'Tap the rhythm', 'Sing it'];
/** One bar at a time: read it, tap it, sing it. Carries on from the first bar not yet learned. */
export function LearnSong({ song }: { song: Song }) {
  const [bars] = useState(() => barsOf(song)), [learned, setLearned] = useState<string[]>(), [again, setAgain] = useState(false), [at, setAt] = useState(0), [step, setStep] = useState(0);
  useEffect(() => { void db.learned.get(song.id).then((l) => { const says = l?.bars ?? []; setLearned(says); setAgain(bars.every((b) => says.includes(b.says))); setAt(Math.max(0, bars.findIndex((b) => !says.includes(b.says)))); }); }, []);
  if (!learned) return null;
  const bar = bars[at], back = `/song/${song.id}`;
  // The next bar that is still new, looking past the end and round to any that were skipped.
  const after = (known: string[]) => {
    // Going over a song that is already learned: every different bar once more, in order.
    if (again) return bars.findIndex((b, i) => i > at && bars.findIndex((x) => x.says === b.says) === i);
     for (let k = 1; k < bars.length; k++) { const i = (at + k) % bars.length; if (!known.includes(bars[i].says) && bars[i].says !== bar.says) return i; }
    return -1;
  };
  const next = after(learned), done = next < 0;
  const move = () => { if (done) swap(learned.includes(bar.says) ? `${back}/sing` : back); else { setAt(next); setStep(0); } };
  const forward = () => setStep(step + 1);
  return (
    <>
      <div className="bar"><IconButton icon="back" label={step ? 'Previous' : 'Back to the song'} onClick={() => (step ? setStep(step - 1) : swap(back))} /><h1 className="grow">Bar {bar.number} of {bars[bars.length - 1].number}</h1></div>
      <main className="lesson"><Steps of={3} at={step} /><p className="say">{STEPS[step]}</p>
        {step === 0 ? <ReadBar key={at} bar={bar} onDone={forward} /> : step === 1 ? <TapBar key={at} bar={bar} onDone={forward} />
          : <SingBar key={at} bar={bar} home={doFor(song)} next={done ? 'Sing it all' : 'Next bar'} onNext={move} onLearned={async () => { await learnBar(song.id, bar.says); setLearned([...new Set([...learned, bar.says])]); }} />}
      </main>
    </>
  );
}
