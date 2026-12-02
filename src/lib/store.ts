import { useEffect, useReducer } from 'react';
import { EXAMS } from '../data/syllabus';
import { seedResources } from '../data/resources';
import type { AppState, ExamKey, Resource, ResStatus, Settings, ThemePref, Task } from './types';

const KEY = 'gate-rrb-study-planner-v1';

const THEMES: ThemePref[] = ['dark', 'light', 'system'];

export function normalize(raw: unknown): AppState {
  const d = (raw ?? {}) as Partial<AppState>;
  const s = (d.settings ?? {}) as Partial<Settings>;
  const tasks = Array.isArray(d.tasks)
    ? d.tasks.filter((t): t is Task => !!t && typeof t.id === 'string' && typeof t.date === 'string' && t.exam in EXAMS)
    : [];
  const resources = Array.isArray(d.resources)
    ? d.resources.filter(
        (r): r is Resource => !!r && typeof r.id === 'string' && typeof r.url === 'string' && r.exam in EXAMS && Array.isArray(r.subjects)
      )
    : seedResources();
  return {
    tasks,
    resources,
    examDates: { gate: d.examDates?.gate ?? '', rrb: d.examDates?.rrb ?? '' },
    settings: {
      remind: s.remind ?? true,
      leadMin: typeof s.leadMin === 'number' ? s.leadMin : 10,
      theme: THEMES.includes(s.theme as ThemePref) ? (s.theme as ThemePref) : 'dark',
      goalMin: typeof s.goalMin === 'number' && s.goalMin > 0 ? s.goalMin : 180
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
  return normalize(null);
}

export type Action =
  | { type: 'add'; tasks: Task[] }
  | { type: 'update'; task: Task }
  | { type: 'complete'; id: string; spent?: number }
  | { type: 'reopen'; id: string }
  | { type: 'log'; id: string; questions?: number; accuracy?: number }
  | { type: 'remove'; id: string }
  | { type: 'restore'; task: Task; index: number }
  | { type: 'move'; id: string; date: string; time: string }
  | { type: 'examDate'; exam: ExamKey; date: string }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'resAdd'; res: Resource }
  | { type: 'resUpdate'; res: Resource }
  | { type: 'resStatus'; id: string; status: ResStatus }
  | { type: 'resRemove'; id: string }
  | { type: 'resRestore'; res: Resource; index: number }
  | { type: 'replace'; state: AppState };

const mapTask = (s: AppState, id: string, f: (t: Task) => Task): AppState => ({
  ...s,
  tasks: s.tasks.map((t) => (t.id === id ? f(t) : t))
});

function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case 'add':
      return { ...s, tasks: [...s.tasks, ...a.tasks] };
    case 'update':
      return mapTask(s, a.task.id, () => a.task);
    case 'complete':
      return mapTask(s, a.id, (t) => ({ ...t, done: true, doneAt: Date.now(), spent: a.spent ?? t.spent }));
    case 'reopen':
      return mapTask(s, a.id, (t) => ({ ...t, done: false, doneAt: null }));
    case 'log':
      return mapTask(s, a.id, (t) => ({ ...t, questions: a.questions, accuracy: a.accuracy }));
    case 'remove':
      return { ...s, tasks: s.tasks.filter((t) => t.id !== a.id) };
    case 'restore': {
      const tasks = [...s.tasks];
      tasks.splice(Math.min(a.index, tasks.length), 0, a.task);
      return { ...s, tasks };
    }
    case 'move':
      return mapTask(s, a.id, (t) => ({ ...t, date: a.date, time: a.time }));
    case 'examDate':
      return { ...s, examDates: { ...s.examDates, [a.exam]: a.date } };
    case 'settings':
      return { ...s, settings: { ...s.settings, ...a.patch } };
    case 'resAdd':
      return { ...s, resources: [...s.resources, a.res] };
    case 'resUpdate':
      return { ...s, resources: s.resources.map((r) => (r.id === a.res.id ? a.res : r)) };
    case 'resStatus':
      return { ...s, resources: s.resources.map((r) => (r.id === a.id ? { ...r, status: a.status } : r)) };
    case 'resRemove':
      return { ...s, resources: s.resources.filter((r) => r.id !== a.id) };
    case 'resRestore': {
      const resources = [...s.resources];
      resources.splice(Math.min(a.index, resources.length), 0, a.res);
      return { ...s, resources };
    }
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
