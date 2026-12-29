import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { newId } from '../audio/transcribe';
import { ImportProblem, importSong } from '../music/import';
import { db, keepImported, makeBackup, removeSong, restoreBackup } from '../db';
import type { Song } from '../music/types';
import { barsOf } from '../music/bars';
import { library } from '../music/library';
import { pitchOf, SYLLABLES } from '../music/theory';
import { COLOR, Shape } from './Staff';
import { loadSettings, remember, useSettings } from '../settings';
import { Slider } from './controls';
import { PlaceTitle } from './places';
import { Button, Choice, IconButton, RoundButton, Sheet, Tabs, go } from './kit';

/** How much of a song has been learned, as a line of text. */
const learnedOf = (song: Song, says?: string[]) => { const bars = barsOf(song), n = bars.filter((b) => says?.includes(b.says)).length; return n ? (n === bars.length ? 'Learned' : `${n} of ${bars.length} bars learned`) : `${bars.length} bars`; };

const NAMES = { all: 'All', default: 'Default', recorded: 'Recorded', imported: 'Imported' };
export function Songs() {
  const songs = useLiveQuery(() => db.songs.orderBy('createdAt').reverse().toArray());
  const [removing, setRemoving] = useState<Song>();
  const [pace, setPace] = useState(false);
  const { bpm, beats, voice, shelf } = useSettings();
  const learned = useLiveQuery(async () => new Map((await db.learned.toArray()).map((l) => [l.id, l.bars])));
  const [options, setOptions] = useState(false);
  const [message, setMessage] = useState('');
  const file = useRef<HTMLInputElement>(null), score = useRef<HTMLInputElement>(null), [problem, setProblem] = useState('');
  const own = (songs ?? []).filter((s) => shelf === 'all' || (shelf === 'imported' && s.imported) || (shelf === 'recorded' && !s.imported)), ready = shelf === 'all' || shelf === 'default' ? library(voice) : [];
  const bring = async (f?: File) => {
    if (!f) return; setProblem('');
    try { const song = await importSong(f, newId()); await keepImported(song); go(`/song/${song.id}`); }
    catch (e) { setProblem(e instanceof ImportProblem ? e.message : 'Couldn’t save. This device may be out of space.'); }
  };

  const save = async () => {
    const url = URL.createObjectURL(new Blob([await makeBackup()], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `solfa-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    setMessage('Saved to your downloads.');
  };
  const restore = async (f?: File) => {
    if (!f) return;
    try { const n = await restoreBackup(await f.text()); await loadSettings(); setMessage(`${n} ${n === 1 ? 'song' : 'songs'} restored.`); }
    catch { setMessage('That isn’t a Solfa backup. Nothing changed.'); }
  };

  return (
    <>
      <div className="bar"><PlaceTitle at="songs" /><IconButton icon="more" label="Backup and restore" onClick={() => { setMessage(''); setOptions(true); }} /></div>
      <Tabs label="Songs" value={shelf} onChange={(v) => { setProblem(''); remember('shelf', v); }} options={[['all', 'All'], ['default', 'Default'], ['recorded', 'Recorded'], ['imported', 'Imported']]} />
      <main role="tabpanel" aria-label={NAMES[shelf]}>
        {problem && <p className="verdict off" role="alert">{problem}</p>}
        {songs && learned && (own.length || ready.length ? <ul className="list" aria-label="Songs">
          {own.map((s) => (
            <li key={s.id}>
              <a href={`#/song/${s.id}`}><strong>{s.name}</strong><span className="muted">{new Date(s.createdAt).toLocaleDateString()}{learned.has(s.id) ? `, ${learnedOf(s, learned.get(s.id)).toLowerCase()}` : ''}</span></a>
              <IconButton icon="trash" label={`Delete ${s.name}`} onClick={() => setRemoving(s)} />
            </li>
          ))}
          {ready.map((s) => {
            const uses = new Set(s.notes.map((n) => pitchOf(n.midi, s.key).syllable));
            return <li key={s.id}><a href={`#/song/${s.id}`}><strong>{s.name}</strong><span className="muted">{learnedOf(s, learned.get(s.id))}</span></a>
              <span className="uses" aria-hidden="true">{SYLLABLES.filter((x) => uses.has(x)).map((x) => <svg key={x} width={14} height={14}><Shape s={x} x={7} y={7} r={5.6} fill={COLOR[x]} /></svg>)}</span></li>;
          })}
        </ul> : <p className="empty">{shelf === 'imported' ? 'Import a MIDI or MusicXML file.' : 'Nothing recorded yet.'}</p>)}
      </main>
      {shelf === 'imported'
        ? <div className="dock captioned"><RoundButton icon="import" label="Import a song" onClick={() => score.current!.click()} /><span aria-hidden="true">Import</span>
          <input ref={score} type="file" accept=".mid,.midi,.musicxml,.xml,.mxl,audio/midi,audio/x-midi,application/vnd.recordare.musicxml,application/vnd.recordare.musicxml+xml" hidden aria-label="Music file" onChange={(e) => { void bring(e.target.files?.[0]); e.target.value = ''; }} /></div>
        : shelf === 'recorded' && <div className="dock captioned"><RoundButton icon="mic" label="Record your voice" onClick={() => go('/record')} /><span aria-hidden="true">Record</span>
          <button type="button" className="text-btn" onClick={() => setPace(true)}>Speed {bpm}, {beats} beats</button></div>}
      {removing && (
        <Sheet label="Delete song" onClose={() => setRemoving(undefined)}>
          <h2>Delete {removing.name}?</h2><p className="muted">This can’t be undone.</p>
          <Button className="danger" onClick={async () => { await removeSong(removing); setRemoving(undefined); }}>Delete</Button>
          <Button onClick={() => setRemoving(undefined)}>Keep it</Button>
        </Sheet>
      )}
      {pace && (
        <Sheet label="Speed and beats" onClose={() => setPace(false)}>
          <Slider label="Speed" value={bpm} min={50} max={140} step={2} onChange={(v) => remember('bpm', v)} />
          <div className="field"><strong>Beats in a bar</strong><Choice label="Beats in a bar" value={beats === 3 ? '3' : '4'} onChange={(v) => remember('beats', v === '3' ? 3 : 4)} options={[['4', '4'], ['3', '3 (waltz)']]} /></div>
        </Sheet>
      )}
      {options && (
        <Sheet label="Backup and restore" onClose={() => setOptions(false)}>
          <h2>Backup</h2><p className="muted">Songs and progress are only on this device.</p>
          <Button primary onClick={save}>Save</Button>
          <Button onClick={() => file.current!.click()}>Restore</Button>
          <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Backup file" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ''; }} />
          <p role="status">{message}</p>
        </Sheet>
      )}
    </>
  );
}
