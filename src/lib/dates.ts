import type { Task } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function parse(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, n: number): string {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
}

export const today = () => ymd(new Date());

export function startMs(t: Task): number {
  const d = parse(t.date);
  if (t.time) {
    const [h, m] = t.time.split(':').map(Number);
    d.setHours(h, m, 0, 0);
  }
  return d.getTime();
}

export function endMs(t: Task): number {
  if (!t.time) {
    const d = parse(t.date);
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  }
  return startMs(t) + t.dur * 60000;
}

export const isOverdue = (t: Task, now = Date.now()) => !t.done && endMs(t) < now;
export const isNow = (t: Task, now = Date.now()) =>
  !t.done && !!t.time && t.dur > 0 && startMs(t) <= now && now <= endMs(t);

export function fmtTime(s: string): string {
  if (!s) return '';
  const [h, m] = s.split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`;
}

export function fmtEnd(t: Task): string {
  if (!t.time || !t.dur) return '';
  const d = new Date(startMs(t) + t.dur * 60000);
  return fmtTime(`${pad(d.getHours())}:${pad(d.getMinutes())}`);
}

export function fmtDur(m: number): string {
  if (!m) return '';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return `${h} h${r ? ` ${r} min` : ''}`;
}

/** Compact hours for big numbers: 90 -> "1.5 h", 600 -> "10 h". */
export const fmtH = (m: number) => `${Math.round(m / 6) / 10} h`;

export function dayLabel(s: string): string {
  const t = today();
  if (s === t) return 'Today';
  if (s === addDays(t, 1)) return 'Tomorrow';
  if (s === addDays(t, -1)) return 'Yesterday';
  return parse(s).toLocaleDateString('en-IN', { weekday: 'long' });
}

export const dayFull = (s: string) =>
  parse(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function nextHour(): string {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return `${pad(d.getHours())}:00`;
}

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
