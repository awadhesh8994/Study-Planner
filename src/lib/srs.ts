import { addDays } from './dates';
import type { Card } from './types';

/* A small spaced-repetition scheduler in the spirit of SM-2.
   Again = forgot it, Hard = recalled with effort, Good = recalled, Easy = no effort. */

export type Grade = 0 | 1 | 2 | 3;
export const GRADES: { g: Grade; label: string; key: string }[] = [
  { g: 0, label: 'Again', key: '1' },
  { g: 1, label: 'Hard', key: '2' },
  { g: 2, label: 'Good', key: '3' },
  { g: 3, label: 'Easy', key: '4' }
];

/** Days until the next review if the card is graded g. 0 means "again in this session". */
export function nextInterval(c: Card, g: Grade): number {
  if (g === 0) return 0;
  if (c.reps === 0) return g === 1 ? 1 : g === 2 ? 2 : 4;
  const base = Math.max(1, c.interval);
  if (g === 1) return Math.max(1, Math.round(base * 1.2));
  if (g === 2) return Math.max(c.reps === 1 ? 3 : 2, Math.round(base * c.ease));
  return Math.max(4, Math.round(base * c.ease * 1.35));
}

export function grade(c: Card, g: Grade, t0: string): Card {
  const days = nextInterval(c, g);
  const ease = g === 0 ? c.ease - 0.2 : g === 1 ? c.ease - 0.15 : g === 3 ? c.ease + 0.1 : c.ease;
  return {
    ...c,
    ease: Math.max(1.3, Math.min(3, Math.round(ease * 100) / 100)),
    reps: g === 0 ? 0 : c.reps + 1,
    lapses: g === 0 ? c.lapses + 1 : c.lapses,
    interval: days,
    due: addDays(t0, days)
  };
}

export const fmtInterval = (d: number) =>
  d === 0 ? '<1 day' : d === 1 ? '1 day' : d < 30 ? `${d} days` : d < 365 ? `${Math.round(d / 30)} mo` : `${Math.round((d / 365) * 10) / 10} yr`;

export const isDue = (c: Card, t0: string) => c.due <= t0;
export const isMature = (c: Card) => c.interval >= 21;

export function newCard(partial: Pick<Card, 'id' | 'exam' | 'subject' | 'front' | 'back'>, t0: string): Card {
  return { ...partial, createdAt: Date.now(), due: t0, interval: 0, ease: 2.5, reps: 0, lapses: 0 };
}

/** Parse "front :: back" lines. Lines without the separator are skipped and counted. */
export function parseBulk(text: string): { pairs: [string, string][]; skipped: number } {
  const pairs: [string, string][] = [];
  let skipped = 0;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const i = line.indexOf('::');
    const f = i > 0 ? line.slice(0, i).trim() : '';
    const b = i > 0 ? line.slice(i + 2).trim() : '';
    if (f && b) pairs.push([f, b]);
    else skipped++;
  }
  return { pairs, skipped };
}
