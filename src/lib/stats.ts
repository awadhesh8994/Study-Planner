import { EXAMS } from '../data/syllabus';
import { addDays, parse, today, ymd } from './dates';
import type { ExamKey, Task, TaskType } from './types';

/** Minutes a finished task counts for: the timed session if there was one, else the planned length. */
export const minutesOf = (t: Task) => t.spent ?? t.dur;
export const studiedDay = (t: Task) => (t.doneAt ? ymd(new Date(t.doneAt)) : t.date);
const finished = (tasks: Task[]) => tasks.filter((t) => t.done);

/* ---------- last 7 days ---------- */

export interface DayBar {
  date: string;
  label: string;
  gate: number;
  rrb: number;
  isToday: boolean;
}

export function lastDays(tasks: Task[], n = 7): DayBar[] {
  const end = today();
  const days: DayBar[] = [];
  const byDate = new Map<string, DayBar>();
  for (let i = n - 1; i >= 0; i--) {
    const date = addDays(end, -i);
    const bar: DayBar = { date, label: parse(date).toLocaleDateString('en-IN', { weekday: 'short' }), gate: 0, rrb: 0, isToday: i === 0 };
    days.push(bar);
    byDate.set(date, bar);
  }
  for (const t of finished(tasks)) {
    const bar = byDate.get(studiedDay(t));
    if (bar) bar[t.exam] += minutesOf(t);
  }
  return days;
}

/* ---------- activity heatmap ---------- */

export interface HeatCell {
  date: string;
  min: number;
  future: boolean;
}

/** Columns are weeks (oldest first), rows are Monday to Sunday. */
export function heatWeeks(tasks: Task[], weeks = 16): HeatCell[][] {
  const t0 = today();
  const dow = (parse(t0).getDay() + 6) % 7;
  const start = addDays(t0, -dow - (weeks - 1) * 7);
  const mins = new Map<string, number>();
  for (const t of finished(tasks)) {
    const d = studiedDay(t);
    mins.set(d, (mins.get(d) ?? 0) + minutesOf(t));
  }
  const cols: HeatCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: HeatCell[] = [];
    for (let r = 0; r < 7; r++) {
      const date = addDays(start, w * 7 + r);
      col.push({ date, min: mins.get(date) ?? 0, future: date > t0 });
    }
    cols.push(col);
  }
  return cols;
}

export const heatLevel = (m: number) => (m <= 0 ? 0 : m <= 45 ? 1 : m <= 90 ? 2 : m <= 180 ? 3 : 4);

/* ---------- breakdowns ---------- */

export interface SubjectRow {
  key: string;
  label: string;
  exam: ExamKey;
  min: number;
}

export function subjectMinutes(tasks: Task[], limit = 8): SubjectRow[] {
  const map = new Map<string, SubjectRow>();
  for (const t of finished(tasks)) {
    const key = `${t.exam}|${t.subject}`;
    const row = map.get(key) ?? { key, label: t.subject, exam: t.exam, min: 0 };
    row.min += minutesOf(t);
    map.set(key, row);
  }
  return [...map.values()].filter((r) => r.min > 0).sort((a, b) => b.min - a.min).slice(0, limit);
}

export function activityMinutes(tasks: Task[]): Record<TaskType, number> {
  const out: Record<TaskType, number> = { study: 0, revise: 0, practice: 0, pyq: 0, mock: 0 };
  for (const t of finished(tasks)) out[t.type] += minutesOf(t);
  return out;
}

export interface AccPoint {
  id: string;
  date: string;
  exam: ExamKey;
  acc: number;
  questions: number;
  subject: string;
  topic: string;
  type: TaskType;
}

export function accuracyPoints(tasks: Task[]): AccPoint[] {
  return finished(tasks)
    .filter((t) => typeof t.accuracy === 'number')
    .map((t) => ({
      id: t.id,
      date: studiedDay(t),
      exam: t.exam,
      acc: Math.max(0, Math.min(100, Math.round(t.accuracy as number))),
      questions: t.questions ?? 0,
      subject: t.subject,
      topic: t.topic,
      type: t.type
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

/* ---------- headline numbers ---------- */

export interface Summary {
  totalMin: number;
  sessions: number;
  weekDone: number;
  weekDue: number;
  streak: number;
  bestStreak: number;
  avgAccuracy: number | null;
  questions: number;
}

export function streaks(tasks: Task[]): { current: number; best: number } {
  const days = [...new Set(finished(tasks).filter((t) => t.doneAt).map((t) => ymd(new Date(t.doneAt as number))))].sort();
  const set = new Set(days);
  let d = today();
  if (!set.has(d)) d = addDays(d, -1);
  let current = 0;
  while (set.has(d)) {
    current++;
    d = addDays(d, -1);
  }
  let best = 0;
  let run = 0;
  let prev = '';
  for (const day of days) {
    run = prev && addDays(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return { current, best };
}

export function summary(tasks: Task[]): Summary {
  const done = finished(tasks);
  const t0 = today();
  const from = addDays(t0, -6);
  const week = tasks.filter((t) => t.date >= from && t.date <= t0);
  const pts = accuracyPoints(tasks);
  const s = streaks(tasks);
  return {
    totalMin: done.reduce((n, t) => n + minutesOf(t), 0),
    sessions: done.length,
    weekDone: week.filter((t) => t.done).length,
    weekDue: week.length,
    streak: s.current,
    bestStreak: s.best,
    avgAccuracy: pts.length ? Math.round(pts.reduce((n, p) => n + p.acc, 0) / pts.length) : null,
    questions: pts.reduce((n, p) => n + p.questions, 0)
  };
}

export function minutesToday(tasks: Task[]): number {
  const t0 = today();
  return finished(tasks)
    .filter((t) => studiedDay(t) === t0)
    .reduce((n, t) => n + minutesOf(t), 0);
}

/* ---------- sample data for the Insights preview ---------- */

export function demoTasks(): Task[] {
  const t0 = today();
  const out: Task[] = [];
  let seed = 11;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  for (let back = 0; back < 84; back++) {
    if (rnd() < 0.2) continue;
    const date = addDays(t0, -back);
    const n = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) {
      const exam: ExamKey = rnd() < 0.55 ? 'gate' : 'rrb';
      const subs = EXAMS[exam].subjects.filter((s) => !s.general);
      const subject = subs[Math.floor(rnd() * subs.length)];
      const topic = subject.topics[Math.floor(rnd() * subject.topics.length)];
      const r = rnd();
      const type: TaskType = r < 0.42 ? 'study' : r < 0.62 ? 'revise' : r < 0.84 ? 'practice' : r < 0.93 ? 'pyq' : 'mock';
      const dur = [30, 45, 60, 90, 120][Math.floor(rnd() * 5)];
      const done = !(back < 7 && rnd() < 0.15);
      const scored = type === 'practice' || type === 'pyq' || type === 'mock';
      const hour = 6 + Math.floor(rnd() * 12) + k;
      out.push({
        id: `demo-${back}-${k}`,
        exam,
        subject: subject.name,
        topic,
        type,
        date,
        time: '',
        dur,
        prio: 'med',
        note: '',
        done,
        doneAt: done ? parse(date).getTime() + hour * 3600000 : null,
        questions: done && scored ? [20, 30, 40, 50][Math.floor(rnd() * 4)] : undefined,
        accuracy: done && scored ? Math.min(97, Math.round(46 + (84 - back) * 0.5 + rnd() * 12)) : undefined
      });
    }
  }
  return out;
}

/* ---------- pace towards an exam date ---------- */

export interface Pace {
  remaining: number;
  daysLeft: number | null;
  perWeekNeeded: number | null;
  perWeekNow: number; // topics first covered in the last 14 days, per week
}

export function pace(tasks: Task[], exam: ExamKey, examDate: string, totals: { total: number; done: number }): Pace {
  const t0 = today();
  const remaining = Math.max(0, totals.total - totals.done);
  const daysLeft = examDate ? Math.round((parse(examDate).getTime() - parse(t0).getTime()) / 86400000) : null;
  const from = addDays(t0, -13);
  const recent = new Set(
    tasks.filter((t) => t.exam === exam && t.done && t.type === 'study' && t.topic && studiedDay(t) >= from).map((t) => `${t.subject}|${t.topic}`)
  );
  return {
    remaining,
    daysLeft,
    perWeekNeeded: daysLeft !== null && daysLeft > 0 ? Math.ceil((remaining / daysLeft) * 7 * 10) / 10 : null,
    perWeekNow: Math.round((recent.size / 2) * 10) / 10
  };
}
