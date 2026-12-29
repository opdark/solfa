import type { Note, Song } from './types';
import { findKey } from './theory';

/** Said to the singer as it is. */
export class ImportProblem extends Error {}
const BAD = 'Can’t read that file. Use MIDI or MusicXML.';
/** A tune as a file gives it, in quarter notes. */
export interface Found { name?: string; bpm?: number; /** The time signature. */ time?: [number, number]; /** Sharps (+) or flats (-). */ fifths?: number; notes: { midi: number; start: number; len: number }[] }

/** One note at a time, on half beats, in an octave that can be sung. */
export function toSong(found: Found, id: string, fileName: string): Song {
  const [top, bottom] = found.time ?? [4, 4], beats = bottom === 2 ? top * 2 : top;
  if (bottom === 8 || bottom > 4 || ![2, 3, 4, 6].includes(beats)) throw new ImportProblem(`${top}/${bottom} time isn’t supported yet.`);
  const line: Found['notes'] = [];
  for (const n of [...found.notes].sort((a, b) => a.start - b.start || b.midi - a.midi)) {
    const last = line[line.length - 1];
    if (last && n.start < last.start + last.len - 1e-3) {
      // Under the tune: a chord note, or a lower part starting while the tune is held.
      if (n.start - last.start < 0.06 || (n.midi < last.midi && last.start + last.len - n.start > 0.25)) continue;
      last.len = n.start - last.start;
    }
    line.push({ ...n });
  }
  if (!line.length) throw new ImportProblem('No tune found in that file.');
  // Songs are written in half beats. One with many quicker notes is written twice as long and played twice as fast.
  const off = (x: number) => Math.abs(x * 2 - Math.round(x * 2)) > 0.2, twice = line.filter((n) => off(n.start) || n.len < 0.3).length > line.length * 0.1 ? 2 : 1;
  const bar = beats === 2 ? 4 : beats === 6 ? 3 : (beats as 3 | 4), half = (x: number) => Math.round(x * twice * 2) / 2, notes: Note[] = [];
  for (const n of line) {
    const start = half(n.start), last = notes[notes.length - 1];
    if (last && start <= last.start) continue;
    if (last && last.start + last.len > start) last.len = start - last.start;
    // A small gap before the next note is only how it was played.
    if (last && start - last.start - last.len === 0.5 && last.len >= 1) last.len += 0.5;
    notes.push({ id: `n${notes.length}`, midi: n.midi, start, len: Math.max(0.5, half(n.len)) });
  }
  const empty = Math.floor(notes[0].start / bar) * bar, middle = notes.map((n) => n.midi).sort((a, b) => a - b)[notes.length >> 1], shift = middle > 76 ? -12 * Math.ceil((middle - 76) / 12) : middle < 48 ? 12 * Math.ceil((48 - middle) / 12) : 0;
  for (const n of notes) { n.start -= empty; n.midi += shift; }
  return {
    id, name: (found.name?.trim() || fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Imported song').slice(0, 60), createdAt: Date.now(), bpm: Math.round(Math.max(40, Math.min(200, (found.bpm ?? 90) * twice))), beats: bar,
    key: found.fifths === undefined ? findKey(notes) : (((found.fifths * 7) % 12) + 12) % 12, tuning: 0, notes, imported: true,
  };
}

/** The tune of a MIDI file: the track that says so, or else the highest busy one. */
export function readMidi(data: ArrayBuffer): Found {
  const v = new DataView(data), word = (at: number) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
  if (data.byteLength < 14 || word(0) !== 'MThd') throw new ImportProblem(BAD);
  const ppq = v.getUint16(12); if (ppq & 0x8000 || !ppq) throw new ImportProblem(BAD);
  const out: Found = { notes: [] }, parts = new Map<string, { name: string; notes: Found['notes'] }>();
  let at = 8 + v.getUint32(4), title = '';
  for (let track = 0; at + 8 <= data.byteLength; track++) {
    const kind = word(at), end = Math.min(data.byteLength, at + 8 + v.getUint32(at + 4)); at += 8;
    if (kind !== 'MTrk') { at = end; continue; }
    let t = 0, status = 0, name = ''; const down = new Map<number, number>();
    const size = () => { let x = 0, b; do { b = v.getUint8(at++); x = x * 128 + (b & 127); } while (b & 128 && at < end); return x; };
    while (at < end) {
      t += size(); if (v.getUint8(at) & 128) status = v.getUint8(at++);
      if (status === 0xff) {
        const type = v.getUint8(at++), len = size(), next = at + len;
        if (type === 3 && !name) { name = new TextDecoder().decode(new Uint8Array(data, at, Math.min(len, end - at))).replace(/\0/g, '').trim(); if (!track) title = name; }
        else if (type === 0x51 && len === 3 && !out.bpm) out.bpm = 6e7 / ((v.getUint16(at) << 8) | v.getUint8(at + 2));
        else if (type === 0x58 && len >= 2 && !out.time) out.time = [v.getUint8(at), 2 ** v.getUint8(at + 1)];
        else if (type === 0x59 && len === 2 && out.fifths === undefined) out.fifths = v.getInt8(at);
        at = next; status = 0;
      } else if (status === 0xf0 || status === 0xf7) { at = size() + at; status = 0; }
      else {
        const what = status >> 4, channel = status & 15, a = v.getUint8(at++), b = what === 12 || what === 13 ? 0 : v.getUint8(at++), id = channel * 128 + a;
        if ((what === 8 || what === 9) && channel !== 9) {
          const began = down.get(id);
          if (began !== undefined) { const key = `${track}-${channel}`, part = parts.get(key) ?? { name, notes: [] }; part.name = name; part.notes.push({ midi: a, start: began / ppq, len: (t - began) / ppq }); parts.set(key, part); down.delete(id); }
          if (what === 9 && b) down.set(id, t);
        }
      }
    }
    at = end;
  }
  const all = [...parts.values()].filter((p) => p.notes.length), busiest = Math.max(0, ...all.map((p) => p.notes.length)), mean = (p: (typeof all)[0]) => p.notes.reduce((s, n) => s + n.midi, 0) / p.notes.length;
  const best = all.find((p) => /melod|vocal|voice|lead|soprano|sing/i.test(p.name)) ?? all.filter((p) => p.notes.length >= busiest * 0.4).sort((a, b) => mean(b) - mean(a))[0];
  out.name = title || undefined; out.notes = best?.notes ?? []; return out;
}

/** The first voice of the first part of a MusicXML score. */
export function readScore(text: string): Found {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror') || !doc.querySelector('score-partwise')) throw new ImportProblem(BAD);
  const say = (el: Element | Document, path: string) => el.querySelector(path)?.textContent?.trim(), num = (el: Element, path: string) => { const s = say(el, path); return s === undefined || s === '' ? undefined : Number(s); };
  const part = [...doc.querySelectorAll('part')].find((p) => p.querySelector('note > pitch')), out: Found = { name: say(doc, 'work > work-title') || say(doc, 'movement-title'), notes: [] };
  if (!part) return out;
  let divisions = 1, begin = 0, voice: string | undefined;
  for (const [i, bar] of [...part.querySelectorAll(':scope > measure')].entries()) {
    let at = begin, far = begin, last: Found['notes'][0] | undefined;
    for (const el of bar.children) {
      if (el.tagName === 'attributes') {
        divisions = num(el, 'divisions') ?? divisions; out.fifths ??= num(el, 'key > fifths');
        const top = num(el, 'time > beats'), bottom = num(el, 'time > beat-type'); if (top && bottom) out.time ??= [top, bottom];
      }
      const tempo = el.tagName === 'sound' ? el.getAttribute('tempo') : el.querySelector('sound[tempo]')?.getAttribute('tempo'); if (tempo) out.bpm ??= Number(tempo);
      const len = (num(el, 'duration') ?? 0) / divisions;
      if (el.tagName === 'backup') at -= len; else if (el.tagName === 'forward') at += len;
      else if (el.tagName === 'note' && !el.querySelector('grace')) {
        const chord = !!el.querySelector('chord'), start = chord ? at - len : at; if (!chord) at += len;
        if (el.querySelector('pitch')) {
          const own = say(el, 'voice') ?? '1'; voice ??= own; if (own !== voice) { far = Math.max(far, at); continue; }
          const midi = 12 * (num(el, 'pitch > octave')! + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[say(el, 'pitch > step')!]! + (num(el, 'pitch > alter') ?? 0);
          last = [...out.notes].reverse().find((n) => n.midi === midi && Math.abs(n.start + n.len - start) < 1e-3);
          if (last && el.querySelector('tie[type=stop]')) last.len += len; else out.notes.push({ midi, start, len });
        }
      }
      far = Math.max(far, at);
    }
    const [top, bottom] = out.time ?? [4, 4], full = (top * 4) / bottom;
    // An opening bar that isn't full leads into the next one.
    if (i === 0 && far - begin < full - 1e-3) { const wait = full - (far - begin); for (const n of out.notes) n.start += wait; begin = full; } else begin = far;
  }
  return out;
}

const MOST = 20e6;
/** The score inside a zipped MusicXML file. */
async function unzip(data: ArrayBuffer): Promise<string> {
  const v = new DataView(data), files = new Map<string, () => Promise<string>>();
  let end = data.byteLength - 22; while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new ImportProblem(BAD);
  for (let i = 0, at = v.getUint32(end + 16, true); i < v.getUint16(end + 10, true) && v.getUint32(at, true) === 0x02014b50; i++) {
    const packed = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), name = v.getUint16(at + 28, true), local = v.getUint32(at + 42, true);
    files.set(new TextDecoder().decode(new Uint8Array(data, at + 46, name)), async () => {
      const from = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), raw = new Blob([new Uint8Array(data, from, size)]);
      const reader = (packed ? raw.stream().pipeThrough(new DecompressionStream('deflate-raw')) : raw.stream()).getReader(), text = new TextDecoder(); let out = '', total = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) return out + text.decode(); total += value.length; if (total > MOST) { void reader.cancel(); throw new ImportProblem('That file is too big.'); } out += text.decode(value, { stream: true }); }
    });
    at += 46 + name + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  const list = await files.get('META-INF/container.xml')?.(), root = list && new DOMParser().parseFromString(list, 'application/xml').querySelector('rootfile')?.getAttribute('full-path');
  const score = files.get(root || '') ?? [...files].find(([n]) => /\.(musicxml|xml)$/i.test(n) && !n.startsWith('META-INF'))?.[1];
  if (!score) throw new ImportProblem(BAD);
  return score();
}

/** Reads a file by what is in it, not by its name. */
export async function importSong(file: File, id: string): Promise<Song> {
  if (file.size > 5e6) throw new ImportProblem('That file is too big.');
  try {
    const data = await file.arrayBuffer(), head = new TextDecoder().decode(data.slice(0, 4));
    const found = head === 'MThd' ? readMidi(data) : readScore(head.startsWith('PK') ? await unzip(data) : new TextDecoder(new Uint8Array(data)[1] === 0xfe || new Uint8Array(data)[0] === 0xff ? 'utf-16' : 'utf-8').decode(data));
    return toSong(found, id, file.name);
  } catch (e) { throw e instanceof ImportProblem ? e : new ImportProblem(BAD); }
}
