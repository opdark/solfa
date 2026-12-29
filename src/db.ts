import Dexie, { type Table } from 'dexie';
import type { Recording, Song } from './music/types';
import type { Report } from './audio/assess';
import { dayOf, type Part, type Score } from './practice';
import { isSight } from './music/library';

/** One time through a song, sung from the staff. Only the newest take of a song keeps its sound. */
export interface Take { id: string; songId: string; createdAt: number; /** The song as it was written then. */ song: Song; report: Report; wav?: ArrayBuffer }

interface Setting { name: string; value: number | string | boolean }

/** How far someone has come with one concept. */
export interface Progress { id: string; /** The Learn page reached, and whether the last one was seen. */ page: number; learned: boolean; best: number; of: number; passed: boolean }

/** The bars of a song that have been learned, by what they say. */
export interface Learned { id: string; bars: string[]; at: number }
export interface Day { day: string; done: Part[] }

/** Everything lives in the browser on this device. Nothing is sent anywhere. */
class Store extends Dexie {
  songs!: Table<Song, string>;
  recordings!: Table<Recording, string>;
  settings!: Table<Setting, string>;
  takes!: Table<Take, string>;
  lessons!: Table<Progress, string>;
  learned!: Table<Learned, string>;
  days!: Table<Day, string>;
  scores!: Table<Score, string>;
  constructor() {
    super('solfa');
    this.version(1).stores({ songs: 'id, createdAt', recordings: 'id', settings: 'name' });
    this.version(2).stores({ takes: 'id, songId' });
    this.version(3).stores({ lessons: 'id' });
    // Takes sung before progress was followed still count towards it.
    this.version(4).stores({ learned: 'id', days: 'day', scores: 'id, createdAt' }).upgrade(async (t) => { await t.table('takes').each((k: Take) => { void t.table('scores').put(scoreOf(k)); }); });
  }
}
const scoreOf = (t: Take): Score => ({ id: t.id, songId: t.songId, createdAt: t.createdAt, skills: t.report.skills });
export const db = new Store();

export async function addSong(song: Song, recording: Recording) {
  await db.transaction('rw', db.songs, db.recordings, async () => { await db.recordings.put(recording); await db.songs.put(song); });
  // Ask the browser not to clear this when space runs low.
  void navigator.storage?.persist?.().catch(() => false);
}

export async function keepImported(song: Song) {
  await db.songs.put(song);
  void navigator.storage?.persist?.().catch(() => false);
}

export async function saveTake(take: Take) {
  await db.transaction('rw', db.takes, db.scores, async () => {
    // A sight-singing tune is only used for a day, so its sound goes when the next one is sung.
    await (isSight(take.songId) ? db.takes.where('songId').startsWith('read-') : db.takes.where('songId').equals(take.songId)).modify((t) => { delete t.wav; });
    await db.takes.put(take); await db.scores.put(scoreOf(take));
  });
  await practised(isSight(take.songId) ? 'read' : 'song');
}
/** Ticks off a part of today's practice, wherever in the app it was done. */
export async function practised(part: Part) {
  const day = dayOf();
  await db.transaction('rw', db.days, async () => { const done = (await db.days.get(day))?.done ?? []; if (!done.includes(part)) await db.days.put({ day, done: [...done, part] }); });
}
/** Counts singing at sight in a lesson towards progress. */
export const keepScore = (id: string, report: Report) => db.scores.put({ id, songId: 'lesson-sight', createdAt: Date.now(), skills: report.skills });
export async function learnBar(id: string, says: string) {
  await db.transaction('rw', db.learned, async () => { await db.learned.put({ id, bars: [...new Set([...((await db.learned.get(id))?.bars ?? []), says])], at: Date.now() }); });
  await practised('song');
}
export async function progress(id: string, change: (p: Progress) => Partial<Progress>) {
  await db.transaction('rw', db.lessons, async () => {
    const now = (await db.lessons.get(id)) ?? { id, page: 0, learned: false, best: 0, of: 0, passed: false };
    await db.lessons.put({ ...now, ...change(now) });
  });
}
export const latestTake = async (songId: string) => (await db.takes.where('songId').equals(songId).sortBy('createdAt')).pop();

export async function removeSong(song: Song) {
  await db.transaction('rw', db.songs, db.recordings, db.takes, db.learned, async () => {
    await db.learned.delete(song.id);
    await db.takes.where('songId').equals(song.id).delete();
    await db.songs.delete(song.id);
    if (song.recordingId) await db.recordings.delete(song.recordingId);
  });
}

const encode = (b: ArrayBuffer) => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const decode = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;

export async function makeBackup(): Promise<string> {
  const [songs, recordings, settings, takes, lessons, learned, days, scores] = await Promise.all([db.songs.toArray(), db.recordings.toArray(), db.settings.toArray(), db.takes.toArray(), db.lessons.toArray(), db.learned.toArray(), db.days.toArray(), db.scores.toArray()]);
  return JSON.stringify({ app: 'solfa', version: 1, songs, recordings: recordings.map((r) => ({ ...r, wav: encode(r.wav) })), settings, takes: takes.map((t) => ({ ...t, wav: t.wav && encode(t.wav) })), lessons, learned, days, scores });
}

/** Adds what is in the file. Songs already here with the same id are replaced by the file's copy. */
export async function restoreBackup(text: string): Promise<number> {
  const data = JSON.parse(text);
  if (data?.app !== 'solfa' || data.version !== 1 || !Array.isArray(data.songs) || !Array.isArray(data.recordings)) throw new Error('not a backup');
  const songs: Song[] = data.songs;
  if (!songs.every((s) => typeof s.id === 'string' && typeof s.name === 'string' && s.bpm > 0 && (s.beats === 3 || s.beats === 4) && s.key >= 0 && s.key < 12 && Array.isArray(s.notes) && s.notes.every((n) => Number.isFinite(n.midi) && n.start >= 0 && n.len > 0))) throw new Error('damaged backup');
  const recordings: Recording[] = data.recordings.map((r: { id: string; seconds: number; wav: string }) => ({ id: r.id, seconds: r.seconds, wav: decode(r.wav) }));
  // Backups made before singing from the staff have no takes.
  const takes: Take[] = (Array.isArray(data.takes) ? data.takes : []).filter((t: Take) => typeof t?.id === 'string' && typeof t.songId === 'string' && t.song?.notes?.length && Array.isArray(t.report?.skills) && Array.isArray(t.report.notes)).map((t: Omit<Take, 'wav'> & { wav?: string }) => ({ ...t, wav: t.wav ? decode(t.wav) : undefined }));
  await db.transaction('rw', [db.songs, db.recordings, db.settings, db.takes, db.lessons, db.learned, db.days, db.scores], async () => {
    await db.songs.bulkPut(songs); await db.recordings.bulkPut(recordings); await db.takes.bulkPut(takes);
    // Never lose ground: keep whichever is further along.
    for (const p of (Array.isArray(data.lessons) ? data.lessons : []) as Progress[]) if (typeof p?.id === 'string' && Number.isFinite(p.best)) {
      const now = await db.lessons.get(p.id);
      if (!now || p.best >= now.best) await db.lessons.put({ ...p, learned: !!p.learned || !!now?.learned, passed: !!p.passed || !!now?.passed });
    }
    const rows = <T,>(v: unknown, fine: (x: T) => boolean) => (Array.isArray(v) ? (v as T[]).filter((x) => x && fine(x)) : []);
    for (const l of rows<Learned>(data.learned, (x) => typeof x.id === 'string' && Array.isArray(x.bars))) { const now = await db.learned.get(l.id); await db.learned.put({ id: l.id, bars: [...new Set([...(now?.bars ?? []), ...l.bars])], at: Math.max(now?.at ?? 0, l.at || 0) }); }
    for (const d of rows<Day>(data.days, (x) => /^\d{4}-\d\d-\d\d$/.test(x.day) && Array.isArray(x.done))) { const now = await db.days.get(d.day); await db.days.put({ day: d.day, done: [...new Set([...(now?.done ?? []), ...d.done])] }); }
    await db.scores.bulkPut([...takes.map(scoreOf), ...rows<Score>(data.scores, (x) => typeof x.id === 'string' && typeof x.songId === 'string' && Number.isFinite(x.createdAt) && Array.isArray(x.skills))]);
    if (Array.isArray(data.settings)) await db.settings.bulkPut(data.settings);
  });
  return songs.length;
}
