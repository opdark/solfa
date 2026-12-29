import { useSyncExternalStore } from 'react';
import { db } from './db';

/** Everything the app remembers about how someone likes to work, with its starting value and what is allowed. */
const ONE_OF = <T,>(...allowed: T[]) => (v: unknown) => allowed.includes(v as T);
const BETWEEN = (low: number, high: number) => (v: unknown) => typeof v === 'number' && v >= low && v <= high;
interface Settings { bpm: number; beats: 3 | 4; look: 'color' | 'shape' | 'ink'; hear: 'voice' | 'solfa' | 'both'; sync: number; /** Where sung lessons are pitched. */ voice: 'low' | 'high'; /** The first screen to open. */ home: 'today' | 'songs' | 'lessons'; /** The lesson opened last. */ lesson: string; /** How Lessons is shown. */ lessons: 'map' | 'list'; /** Play round and round until paused. */ repeat: boolean; /** Which songs are listed. */ shelf: 'all' | 'default' | 'recorded' | 'imported'; /** How fast songs are played back. */ speed: 1 | 1.5 | 2; /** Which part of four someone sings. */ part: 0 | 1 | 2 | 3 }
const START: Settings = { bpm: 84, beats: 4, look: 'color', hear: 'both', sync: 0, voice: 'high', home: 'songs', lesson: '', lessons: 'map', repeat: false, shelf: 'all', speed: 1, part: 0 };
const VALID: Record<keyof Settings, (v: unknown) => boolean> = {
  bpm: BETWEEN(50, 140), beats: ONE_OF(3, 4), look: ONE_OF('color', 'shape', 'ink'), hear: ONE_OF('voice', 'solfa', 'both'), sync: BETWEEN(-200, 400), voice: ONE_OF('low', 'high'), home: ONE_OF('today', 'songs', 'lessons'), lesson: (v) => typeof v === 'string', lessons: ONE_OF('map', 'list'), repeat: ONE_OF(true, false), shelf: ONE_OF('all', 'default', 'recorded', 'imported'), speed: ONE_OF(1, 1.5, 2), part: ONE_OF(0, 1, 2, 3),
};

let current: Settings = START;
const listeners = new Set<() => void>();
const announce = () => listeners.forEach((f) => f());

/** Read once before the first screen, so no choice flickers from its starting value. */
export async function loadSettings() {
  const next: Record<string, unknown> = { ...START };
  try { for (const { name, value } of await db.settings.toArray()) if (name in VALID && VALID[name as keyof Settings](value)) next[name] = value; } catch { /* storage unavailable: use starting values */ }
  current = next as unknown as Settings;
  announce();
}
export const settings = () => current;
/** Takes effect at once and saves itself. */
export function remember<K extends keyof Settings>(name: K, value: Settings[K]) {
  current = { ...current, [name]: value };
  announce();
  db.settings.put({ name, value }).catch(() => {});
}
export const useSettings = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, settings);
