import type { Level, Skill, SkillResult } from './audio/assess';
import type { ConceptId } from './lessons/content';

export type Part = 'warmup' | 'lesson' | 'read' | 'song' | 'cooldown';
export const PARTS: Part[] = ['warmup', 'lesson', 'read', 'song', 'cooldown'];

/** The local date, so a day ends at midnight where the singer is. */
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shift = (day: string, by: number) => { const [y, m, d] = day.split('-').map(Number); return dayOf(new Date(y, m - 1, d + by, 12)); };

/** Days in a row, up to today, or up to yesterday while today is still open. */
export function streak(days: ReadonlySet<string>, today: string): number {
  let n = 0, day = days.has(today) ? today : shift(today, -1);
  while (days.has(day)) { n++; day = shift(day, -1); }
  return n;
}
/** Monday to Sunday of the week that holds this day. */
export function weekOf(today: string): string[] {
  const [y, m, d] = today.split('-').map(Number), back = (new Date(y, m - 1, d, 12).getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => shift(today, i - back));
}

/** What is kept of every take, for following progress. */
export interface Score { id: string; songId: string; createdAt: number; skills: SkillResult[] }
export interface Standing { skill: Skill; /** Oldest first, at most eight. */ recent: Level[]; level: Level | null }
const RANK: Level[] = ['practise', 'nearly', 'secure'];
export const SKILLS: Skill[] = ['reading', 'pitch', 'rhythm', 'length', 'pace', 'tone'];
/** Where each skill stands now: the middle of the last five takes that showed it, so one good or bad day doesn't decide. */
export function standings(scores: Score[]): Standing[] {
  const inOrder = [...scores].sort((a, b) => a.createdAt - b.createdAt);
  return SKILLS.map((skill) => {
    const all = inOrder.flatMap((s) => { const l = s.skills.find((x) => x.skill === skill)?.level; return l ? [l] : []; });
    const last = all.slice(-5).map((l) => RANK.indexOf(l)).sort((a, b) => a - b);
    return { skill, recent: all.slice(-8), level: last.length ? RANK[last[(last.length - 1) >> 1]] : null };
  });
}
const TRAINS: Record<Skill, ConceptId> = { reading: 'sight', pitch: 'scale', rhythm: 'eighths', length: 'beat', pace: 'eighths', tone: 'breath' };
/** The lesson for the weakest skill, or nothing when there is no weak one. */
export function weakest(scores: Score[]): ConceptId | undefined {
  const s = standings(scores).filter((x) => x.level && x.level !== 'secure').sort((a, b) => RANK.indexOf(a.level!) - RANK.indexOf(b.level!))[0];
  return s && TRAINS[s.skill];
}
/** Sight-singing gets harder once it has been read well on two earlier days, then on four. */
export function sightLevel(scores: Score[], today: string): 1 | 2 | 3 {
  const good = new Set(scores.filter((s) => s.songId.startsWith('read-') && !s.songId.startsWith(`read-${today}`) && ['reading', 'rhythm'].every((k) => s.skills.find((x) => x.skill === k)?.level === 'secure')).map((s) => s.songId.slice(5, 15))).size;
  return good >= 4 ? 3 : good >= 2 ? 2 : 1;
}
