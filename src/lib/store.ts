import { useEffect, useReducer } from 'react';
import { EXAMS } from '../data/syllabus';
import type { AppState, ExamKey, Task } from './types';

const KEY = 'gate-rrb-study-planner-v1';

export const initialState: AppState = {
  tasks: [],
  examDates: { gate: '', rrb: '' },
  settings: { remind: true, leadMin: 10 }
};

export function normalize(raw: unknown): AppState {
  const d = (raw ?? {}) as Partial<AppState>;
  const tasks = Array.isArray(d.tasks)
    ? d.tasks.filter((t): t is Task => !!t && typeof t.id === 'string' && typeof t.date === 'string' && t.exam in EXAMS)
    : [];
  return {
    tasks,
    examDates: { gate: d.examDates?.gate ?? '', rrb: d.examDates?.rrb ?? '' },
    settings: {
      remind: d.settings?.remind ?? true,
      leadMin: typeof d.settings?.leadMin === 'number' ? d.settings.leadMin : 10
    }
  };
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch {
    /* fall through to a fresh state */
  }
  return initialState;
}

export type Action =
  | { type: 'add'; tasks: Task[] }
  | { type: 'update'; task: Task }
  | { type: 'toggle'; id: string }
  | { type: 'remove'; id: string }
  | { type: 'restore'; task: Task; index: number }
  | { type: 'move'; id: string; date: string; time: string }
  | { type: 'examDate'; exam: ExamKey; date: string }
  | { type: 'settings'; remind?: boolean; leadMin?: number }
  | { type: 'replace'; state: AppState };

function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case 'add':
      return { ...s, tasks: [...s.tasks, ...a.tasks] };
    case 'update':
      return { ...s, tasks: s.tasks.map((t) => (t.id === a.task.id ? a.task : t)) };
    case 'toggle':
      return {
        ...s,
        tasks: s.tasks.map((t) =>
          t.id === a.id ? { ...t, done: !t.done, doneAt: t.done ? null : Date.now() } : t
        )
      };
    case 'remove':
      return { ...s, tasks: s.tasks.filter((t) => t.id !== a.id) };
    case 'restore': {
      const tasks = [...s.tasks];
      tasks.splice(Math.min(a.index, tasks.length), 0, a.task);
      return { ...s, tasks };
    }
    case 'move':
      return { ...s, tasks: s.tasks.map((t) => (t.id === a.id ? { ...t, date: a.date, time: a.time } : t)) };
    case 'examDate':
      return { ...s, examDates: { ...s.examDates, [a.exam]: a.date } };
    case 'settings':
      return {
        ...s,
        settings: {
          remind: a.remind ?? s.settings.remind,
          leadMin: a.leadMin ?? s.settings.leadMin
        }
      };
    case 'replace':
      return a.state;
  }
}

export function useStore() {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked */
    }
  }, [state]);
  return [state, dispatch] as const;
}

/* ---------- derived data ---------- */

export interface Coverage {
  done: boolean;
  planned: boolean;
}

export function coverage(tasks: Task[], exam: ExamKey): Record<string, Coverage> {
  const map: Record<string, Coverage> = {};
  for (const t of tasks) {
    if (t.exam !== exam || !t.topic) continue;
    const k = `${t.subject}|${t.topic}`;
    const m = (map[k] ??= { done: false, planned: false });
    if (t.done && t.type === 'study') m.done = true;
    else if (!t.done) m.planned = true;
  }
  return map;
}

export function topicTotals(tasks: Task[], exam: ExamKey) {
  const cov = coverage(tasks, exam);
  let total = 0;
  let done = 0;
  for (const s of EXAMS[exam].subjects) {
    if (s.general) continue;
    for (const tp of s.topics) {
      total++;
      if (cov[`${s.name}|${tp}`]?.done) done++;
    }
  }
  return { total, done };
}
