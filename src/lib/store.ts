import { useEffect, useReducer } from 'react';
import { EXAMS } from '../data/syllabus';
import { seedResources } from '../data/resources';
import type { AppState, Card, ErrorEntry, ExamKey, Mock, Note, Resource, ResStatus, Settings, ThemePref, Task } from './types';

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
  const list = <T extends { id: string }>(v: unknown): T[] =>
    Array.isArray(v) ? (v.filter((x) => !!x && typeof (x as T).id === 'string') as T[]) : [];
  return {
    tasks,
    resources,
    notes: list<Note>(d.notes),
    cards: list<Card>(d.cards).filter((c) => c.exam in EXAMS && typeof c.due === 'string'),
    mocks: list<Mock>(d.mocks).filter((m) => m.exam in EXAMS && typeof m.score === 'number').map((m) => ({ ...m, sections: Array.isArray(m.sections) ? m.sections : [] })),
    errors: list<ErrorEntry>(d.errors).filter((e) => e.exam in EXAMS),
    examDates: { gate: d.examDates?.gate ?? '', rrb: d.examDates?.rrb ?? '' },
    settings: {
      remind: s.remind ?? true,
      leadMin: typeof s.leadMin === 'number' ? s.leadMin : 10,
      theme: THEMES.includes(s.theme as ThemePref) ? (s.theme as ThemePref) : 'dark',
      goalMin: typeof s.goalMin === 'number' && s.goalMin > 0 ? s.goalMin : 180,
      name: typeof s.name === 'string' ? s.name : ''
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
  | { type: 'put'; coll: Coll; item: CollItem }
  | { type: 'putMany'; coll: Coll; items: CollItem[] }
  | { type: 'del'; coll: Coll; id: string }
  | { type: 'undel'; coll: Coll; item: CollItem; index: number }
  | { type: 'replace'; state: AppState };

export type Coll = 'notes' | 'cards' | 'mocks' | 'errors';
export type CollItem = Note | Card | Mock | ErrorEntry;
const listOf = (s: AppState, c: Coll) => s[c] as CollItem[];
const withList = (s: AppState, c: Coll, next: CollItem[]): AppState => ({ ...s, [c]: next } as AppState);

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
    case 'put':
    case 'putMany': {
      const incoming = a.type === 'put' ? [a.item] : a.items;
      let list = listOf(s, a.coll);
      for (const it of incoming) {
        list = list.some((x) => x.id === it.id) ? list.map((x) => (x.id === it.id ? it : x)) : [...list, it];
      }
      return withList(s, a.coll, list);
    }
    case 'del':
      return withList(s, a.coll, listOf(s, a.coll).filter((x) => x.id !== a.id));
    case 'undel': {
      const list = [...listOf(s, a.coll)];
      list.splice(Math.min(a.index, list.length), 0, a.item);
      return withList(s, a.coll, list);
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
