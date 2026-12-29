import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CHORDS } from '../lessons/content';
import { judgeBlend } from '../lessons/judge';
import { CHOIR_PIECES, CHORD_WALKS, HOLD_CHORDS, MODE_TUNES, PARTS, PHRASE_ENDS, choirSong, endingSong, holdSong, homeSong, spellSong, stackSong, walkSong } from '../music/choir';
import { minorTune } from '../music/library';
import { Choir, VOWELS } from '../audio/drone';
import { remember, useSettings } from '../settings';
import { Fresh, PartsPage, type Who } from './LearnParts';
import { SingPage } from './LearnReader';
import { ENDS, MODES, chordTones, endingTones, modeQuestionTones } from './ensembleparts';
import { EarPage } from './partparts';
import { Dock, Keys } from './lessonparts';
import { Slider } from './controls';
import { Choice, RoundButton } from './kit';

type PageProps = { page: number; nav: ReactNode };
const some = (n: number) => Math.floor(Math.random() * n), NAMES = CHORDS.map((c) => c.name);
/** Any one but the one just heard. */
const other = (n: number, not: number) => (not + 1 + some(n - 1)) % n;

export function ChordsPage({ page, nav }: PageProps) {
  const { voice } = useSettings(), [i, setI] = useState(0), [walk, setWalk] = useState(0), last = useRef(-1);
  const choice = <Choice label="Chord" value={String(i)} onChange={(v) => setI(Number(v))} options={NAMES.map((n, k) => [String(k), `${n} chord`])} />;
  if (page === 0) return <PartsPage key={i} song={stackSong(NAMES[i])} named choice={choice} nav={nav} />;
  if (page === 1) return <PartsPage key={`w${walk}`} song={walkSong(walk)} named fresh={<Fresh name="New order" onClick={() => setWalk((walk + 1) % CHORD_WALKS)} />} nav={nav} />;
  if (page === 2) return <SingPage key={`${i}${voice}`} song={spellSong(i, voice)} above={choice} fresh={null} nav={nav} />;
  return <EarPage any={() => (last.current = last.current < 0 ? some(3) : other(3, last.current))} tones={chordTones} is={(q) => q} names={NAMES} label="Chords" className="three" say={(q) => `The ${NAMES[q]} chord`} nav={nav} />;
}

export function CadencesPage({ page, nav }: PageProps) {
  const { voice } = useSettings(), [at, setAt] = useState(() => some(PHRASE_ENDS)), [end, setEnd] = useState<'closed' | 'open'>('closed'), song = endingSong(at, end === 'open', voice), key = `${page}-${at}-${end}-${voice}`, last = useRef(-1);
  if (page === 2) return <EarPage any={() => { last.current = last.current < 0 ? some(PHRASE_ENDS) : other(PHRASE_ENDS, last.current); return { tune: last.current, open: Math.random() < .5 }; }} tones={endingTones} is={(q) => Number(q.open)} names={ENDS} label="Endings" className="gaps" say={(q) => (q.open ? 'Open. It waits on Sol' : 'Closed. It rests on Do')} nav={nav} />;
  const fresh = <Fresh name="New phrase" onClick={() => setAt((at + 1) % PHRASE_ENDS)} />, choice = <Choice label="Ending" value={end} onChange={setEnd} options={[['closed', 'Closed'], ['open', 'Open']]} />;
  return page === 0 ? <PartsPage key={key} song={song} choice={choice} fresh={fresh} nav={nav} /> : <SingPage key={key} song={song} above={choice} fresh={fresh} nav={nav} />;
}

export function MinorPage({ page, nav }: PageProps) {
  const { voice } = useSettings(), [mode, setMode] = useState<'major' | 'minor'>('minor'), [id, setId] = useState(() => String(Math.random()));
  if (page === 0) return <PartsPage key={mode} song={homeSong(mode === 'minor')} named choice={<Choice label="Scale" value={mode} onChange={setMode} options={[['major', 'Major'], ['minor', 'Minor']]} />} nav={nav} />;
  if (page === 1) return <EarPage any={() => ({ tune: some(MODE_TUNES), minor: Math.random() < .5 })} tones={modeQuestionTones} is={(q) => Number(q.minor)} names={MODES} label="Scales" className="gaps" say={(q) => (q.minor ? 'Minor. Its third note is lower' : 'Major. Its third note is higher')} nav={nav} />;
  const song = minorTune(id, voice);
  return <SingPage key={`${id}${voice}`} song={song} home={song.notes[0].midi} fresh={<Fresh name="New tune" onClick={() => setId(String(Math.random()))} />} nav={nav} />;
}

const CHOIRS = [[48, 55, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62]], YOURS = 3;
/** One voice of a held chord, to be fitted to the others. */
function MixPage({ by, nav }: { by: 'level' | 'vowel'; nav: ReactNode }) {
  const choir = useRef<Choir>(undefined); choir.current ??= new Choir();
  const [chord, setChord] = useState(0), [on, setOn] = useState(false), [db, setDb] = useState(by === 'level' ? 10 : 0), [theirs, setTheirs] = useState(1), [mine, setMine] = useState(by === 'vowel' ? 2 : 1);
  useEffect(() => { const c = choir.current!; return () => c.stop(); }, []);
  const sound = (c: number, their: number, my: number, loud: number) => choir.current!.start(CHOIRS[c].map((midi, k) => ({ midi, vowel: k === YOURS ? my : their, db: k === YOURS ? loud : 0 })));
  const toggle = () => { if (on) choir.current!.stop(); else sound(chord, theirs, mine, db); setOn(!on); };
  const fresh = () => { const c = (chord + 1) % CHOIRS.length, their = by === 'vowel' ? other(3, theirs) : 1, my = by === 'vowel' ? other(3, their) : 1, loud = by === 'level' ? (db > 0 ? -10 : 10) : 0; setChord(c); setTheirs(their); setMine(my); setDb(loud); if (on) sound(c, their, my, loud); };
  const blended = by === 'level' ? Math.abs(db) <= 2 : mine === theirs;
  return (
    <>
      <div className="stage">{by === 'level' ? <Slider label="Your voice" value={db} min={-14} max={14} step={2} onChange={(v) => { setDb(v); choir.current!.level(YOURS, v); }} /> : <><p className="muted center">Your vowel</p><Keys className="three" label="Your vowel" names={VOWELS} chosen={mine} onPick={(v) => { setMine(v); choir.current!.vowel(YOURS, v); }} /></>}<div className="under"><Fresh name="New chord" onClick={fresh} /></div></div>
      <Dock>
        <div className="reading"><span className={`big ${on && blended ? 'good' : ''}`} role="status">{!on ? '\u00a0' : blended ? 'Blended' : by === 'level' && db < 0 ? 'Lost' : 'Stands out'}</span></div>
        <div className="transport"><span className="side" /><RoundButton icon={on ? 'pause' : 'play'} label={on ? 'Pause' : 'Play'} onClick={toggle} />{nav}</div>
      </Dock>
    </>
  );
}
export function BlendPage({ page, nav }: PageProps) {
  const { voice } = useSettings(), [at, setAt] = useState(() => some(HOLD_CHORDS)), grows = page === 3;
  if (page < 2) return <MixPage by={page ? 'vowel' : 'level'} nav={nav} />;
  const song = holdSong(at, grows, voice);
  return <SingPage key={`${at}${voice}`} song={song} home={song.notes[0].midi} fresh={<Fresh name="New chord" onClick={() => setAt((at + 1) % HOLD_CHORDS)} />} nav={nav} praise="Blended" judge={(_, t) => { const bad = judgeBlend(song, t.pcm, t.rate, t.zero, grows).find((x) => !x.ok); return bad ? (bad.detail === 'Not heard' ? bad.detail : `${bad.label}: ${bad.detail.toLowerCase()}`) : null; }} />;
}

export function AnyPage({ page, nav }: PageProps) {
  // The same piece stays through all three pages, so it is known by the time all the parts sound.
  const { part } = useSettings(), [at, setAt] = useState(() => some(CHOIR_PIECES)), [who, setWho] = useState<Who>('both'), song = choirSong(at, part), key = `${page}-${at}-${part}`;
  const fresh = <Fresh name="New piece" onClick={() => setAt((at + 1) % CHOIR_PIECES)} />, parts = <Choice label="Part" value={String(part)} onChange={(v) => remember('part', Number(v) as 0 | 1 | 2 | 3)} options={PARTS.map((p, i) => [String(i), p])} />;
  if (page === 0) return <PartsPage key={key} song={song} who={who} fresh={fresh} nav={nav} choice={<>{parts}<Choice label="Hear" value={who} onChange={setWho} options={[['both', 'All'], ['mine', 'Mine'], ['theirs', 'The others']]} /></>} />;
  return <SingPage key={key} song={page === 1 ? { ...song, others: undefined } : song} above={parts} fixed fresh={fresh} nav={nav} praise={page === 1 ? 'Every note right' : 'You held your part'} />;
}
