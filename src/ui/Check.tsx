import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { db } from '../db';
import type { Recording, Song } from '../music/types';
import { keyName, pitchOf } from '../music/theory';
import { changeLength, confirmNote, movePitch, removeNotes } from '../music/edit';
import { Player } from '../audio/player';
import { Staff } from './Staff';
import { Button, IconButton, swap } from './kit';
import { Select, TextField } from './controls';

const KEYS = Array.from({ length: 12 }, (_, k): [number, string] => [k, keyName(k)]);

export const lengthName = (n: number) => (n === 0.5 ? 'half a beat' : n === 1 ? '1 beat' : `${n} beats`);

const ignore = () => {};

export function Check({ song: saved, recording }: { song: Song; recording?: Recording }) {
  const [song, setSong] = useState(saved);
  const [past, setPast] = useState<Song[]>([]);
  const [picked, setPicked] = useState<string | undefined>(() => (saved.notes.find((n) => n.unsure) ?? saved.notes[0])?.id);
  const [listening, setListening] = useState(false);
  /** Notes chosen together, or null when working on one note. */
  const [group, setGroup] = useState<ReadonlySet<string> | null>(null);
  const sweep = useRef<{ from: string; before: ReadonlySet<string>; adding: boolean } | null>(null);
  const player = useRef(new Player());
  useEffect(() => { const p = player.current; return () => p.stop(); }, []);

  const update = (next: Song) => { if (next === song) return; setPast([...past.slice(-49), song]); setSong(next); void db.songs.put(next); };
  const undo = () => { const last = past[past.length - 1]; if (!last) return; setPast(past.slice(0, -1)); setSong(last); void db.songs.put(last); if (!last.notes.some((n) => n.id === picked)) setPicked(last.notes[0]?.id); };
  const notes = [...song.notes].sort((a, b) => a.start - b.start), index = notes.findIndex((n) => n.id === picked), note = notes[index];
  const doubts = notes.filter((n) => n.unsure).length;
  const pitch = note && pitchOf(note.midi, song.key);
  const pick = (id?: string) => { player.current.stop(); setListening(false); setPicked(id); };
  const shift = (d: 1 | -1) => { const next = movePitch(song, note.id, d); update(next); player.current.note(next.notes.find((n) => n.id === note.id)!.midi, song.key); };
  const remove = () => { const other = notes[index + 1] ?? notes[index - 1]; player.current.stop(); setListening(false); update(removeNotes(song, new Set([note.id]))); setPicked(other?.id); };

  const one = useMemo(() => new Set(picked ? [picked] : []), [picked]);
  const noteAt = (e: PointerEvent) => document.elementFromPoint(e.clientX, e.clientY)?.closest<SVGElement>('[data-note]')?.dataset.note;
  /** A tap changes one note; dragging changes every note passed over. */
  const stretch = (to: string) => {
    const s = sweep.current!, a = notes.findIndex((n) => n.id === s.from), b = notes.findIndex((n) => n.id === to), next = new Set(s.before);
    notes.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((n) => (s.adding ? next.add(n.id) : next.delete(n.id)));
    setGroup(next);
  };
  const down = (e: PointerEvent) => { const id = noteAt(e); if (!group || !id) return; sweep.current = { from: id, before: group, adding: !group.has(id) }; stretch(id); };
  const over = (e: PointerEvent) => { if (!sweep.current) return; if (e.pointerType === 'mouse' && !e.buttons) { sweep.current = null; return; } const id = noteAt(e); if (id) stretch(id); };
  // The browser took over to scroll, so this was not a choice of notes.
  const cancelled = () => { if (sweep.current) setGroup(sweep.current.before); sweep.current = null; };
  const removeGroup = () => {
    if (!group?.size) return;
    const next = removeNotes(song, group); update(next); setGroup(null);
    if (!next.notes.some((n) => n.id === picked)) setPicked([...next.notes].sort((a, b) => a.start - b.start)[0]?.id);
  };
  useEffect(() => {
    if (!group) return;
    const key = (e: KeyboardEvent) => { if (e.target instanceof HTMLInputElement) return; if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeGroup(); } else if (e.key === 'Escape') setGroup(null); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  });
  const yes = () => { update(confirmNote(song, note.id)); const next = notes.find((n) => n.unsure && n.id !== note.id); if (next) setPicked(next.id); };
  const hear = () => {
    if (listening) { player.current.stop(); setListening(false); return; }
    setListening(true); player.current.excerpt(recording!.wav, note.src![0], note.src![1], () => setListening(false));
  };

  return (
    <>
      <div className="bar"><IconButton icon="back" label="Back to the song" onClick={() => swap(`/song/${song.id}`)} /><h1 className="grow">Fix notes</h1>{group
        ? <button type="button" className="text-btn" onClick={() => setGroup(null)}>Cancel</button>
        : <><button type="button" className="text-btn" onClick={undo} disabled={!past.length}>Undo</button><button type="button" className="text-btn" disabled={!notes.length} onClick={() => { pick(picked); setGroup(new Set()); }}>Select</button></>}</div>
      <main>
        {!group && doubts > 0 && <p className="muted">{doubts} circled to check</p>}
        {group && <p className="muted">Tap or drag across notes</p>}
        <div className={group ? 'choosing' : ''} onPointerDown={down} onPointerMove={over} onPointerUp={() => { sweep.current = null; }} onPointerCancel={cancelled}>
          <Staff song={song} selected={group ?? one} onPick={group ? ignore : pick} />
        </div>
        {!group && (
          <div className="facts">
            <TextField label="Name" value={song.name} maxLength={60} onText={(name) => { const next = { ...song, name }; setSong(next); void db.songs.put({ ...next, name: name.trim() || saved.name }); }} />
            <Select label="Do is" value={song.key} options={KEYS} onChange={(key) => update({ ...song, key })} />
          </div>
        )}
      </main>
      <div className="dock panel">
        {group ? (
          <>
            <p className="center" role="status"><span className="big">{group.size}</span> selected</p>
            <div className="pair"><Button onClick={() => setGroup(group.size === notes.length ? new Set() : new Set(notes.map((n) => n.id)))}>{group.size === notes.length ? 'None' : 'All'}</Button>
              <Button className="danger" icon="trash" disabled={!group.size} onClick={removeGroup}>Remove</Button></div>
          </>
        ) : note && pitch ? (
          <>
            <div className="row">
              <IconButton icon="back" label="Previous note" disabled={index <= 0} onClick={() => pick(notes[index - 1].id)} />
              <div className="grow center"><span className="big" aria-live="polite">{note.unsure ? `${pitch.name}?` : pitch.name}</span>
                <div className="muted">{pitch.letterName}, {lengthName(note.len)}</div></div>
              <IconButton icon="next" label="Next note" disabled={index >= notes.length - 1} onClick={() => pick(notes[index + 1].id)} />
            </div>
            {note.unsure && <div className="notice row"><span className="grow">{note.unsure}</span><button type="button" className="text-btn strong" onClick={yes}>It’s right</button></div>}
            <div className="edits">
              <Button className="pitch" icon="up" onClick={() => shift(1)}>Higher</Button><Button className="pitch" icon="down" onClick={() => shift(-1)}>Lower</Button>
              <Button className="length" icon="minus" disabled={note.len <= .5} onClick={() => update(changeLength(song, note.id, -1))}>Shorter</Button><Button className="length" icon="plus" onClick={() => update(changeLength(song, note.id, 1))}>Longer</Button>
              <Button className="listen" icon={listening ? 'stop' : 'play'} aria-label="Hear my recording here" disabled={!recording || !note.src} onClick={hear}>My voice</Button><Button className="remove" icon="trash" aria-label="Remove this note" onClick={remove}>Remove</Button>
            </div>
          </>
        ) : <p className="muted center">No notes left</p>}
      </div>
    </>
  );
}
