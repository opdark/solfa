import { useEffect, useMemo, useRef, useState } from 'react';
import type { Take } from '../db';
import type { Level, Skill } from '../audio/assess';
import { pitchOf } from '../music/theory';
import { Player } from '../audio/player';
import { useSettings } from '../settings';
import { isSight } from '../music/library';
import { homePath } from './places';
import { Staff } from './Staff';
import { Button, IconButton, RoundButton, swap } from './kit';

export const SKILL: Record<Skill, string> = { reading: 'Note reading', pitch: 'Pitch', rhythm: 'Rhythm', length: 'Note length', pace: 'Steady pace', tone: 'Breath and tone' };
export const LEVEL: Record<Level, string> = { secure: 'Secure', nearly: 'Nearly', practise: 'Practise' };

export function Result({ take }: { take: Take }) {
  const { song, report, wav } = take, { look } = useSettings();
  const notes = useMemo(() => [...song.notes].sort((a, b) => a.start - b.start), [song]);
  const slips = report.notes.filter((n) => n.kind !== 'right');
  const marks = useMemo(() => new Map(slips.map((n) => [n.id, n.kind === 'wrong' ? 'wrong' : 'off'] as const)), [report]);
  const [picked, setPicked] = useState(slips[0]?.id ?? notes[0].id);
  const [playing, setPlaying] = useState(false);
  const player = useRef(new Player());
  useEffect(() => { const p = player.current; return () => p.stop(); }, []);

  const note = notes.find((n) => n.id === picked)!, found = report.notes.find((n) => n.id === picked)!;
  const at = (n: string) => notes.findIndex((x) => x.id === n), here = at(picked);
  const before = slips.filter((s) => at(s.id) < here).pop(), after = slips.find((s) => at(s.id) > here);
  const pick = (id: string) => { player.current.stop(); setPlaying(false); setPicked(id); };
  const hear = () => {
    if (playing) { player.current.stop(); setPlaying(false); return; }
    if (!wav || !found.heard) return;
    setPlaying(true); player.current.excerpt(wav, found.heard[0], found.heard[1], () => setPlaying(false));
  };
  const judged = report.skills.filter((s) => s.level), secure = judged.filter((s) => s.level === 'secure').length;
  const chosen = useMemo(() => new Set([picked]), [picked]);
  return (
    <>
      <div className="bar"><IconButton icon="back" label={isSight(song.id) ? 'Back' : 'Back to the song'} onClick={() => swap(isSight(song.id) ? homePath() : `/song/${song.id}`)} /><h1 className="grow">{secure} of {judged.length} skills secure</h1></div>
      <main>
        <Staff song={song} look={look} selected={chosen} onPick={pick} marks={marks} />
        <ul className="skills" aria-label="Skills">
          {report.skills.map((s) => <li key={s.skill}><strong>{SKILL[s.skill]}</strong><span className="muted">{s.detail}</span>{s.level && <span className={`level ${s.level}`}>{LEVEL[s.level]}</span>}</li>)}
        </ul>
      </main>
      <div className="dock panel">
        <div className="row">
          <IconButton icon="back" label="Previous slip" disabled={!before} onClick={() => pick(before!.id)} />
          <div className="grow center" role="status"><span className="big">{pitchOf(note.midi, song.key).name}</span><p className={`verdict ${found.kind}`}>{found.issues.join(', ') || 'Right'}</p></div>
          <IconButton icon="next" label="Next slip" disabled={!after} onClick={() => pick(after!.id)} />
        </div>
        <div className="transport">
          <span className="side"><Button className="listen" icon={playing ? 'stop' : 'play'} disabled={!wav || !found.heard} onClick={hear}>My voice</Button></span>
          <span className="captioned-round"><RoundButton icon="mic" label="Sing again" onClick={() => swap(`/song/${song.id}/sing`)} /><span aria-hidden="true">Sing again</span></span>
          <span className="side"><Button className="listen" icon="play" onClick={() => { setPlaying(false); player.current.note(note.midi, song.key); }}>Correct</Button></span>
        </div>
      </div>
    </>
  );
}
