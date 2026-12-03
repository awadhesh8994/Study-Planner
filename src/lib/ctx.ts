import { createContext, useContext, type Dispatch } from 'react';
import type { Draft } from '../components/TaskForm';
import type { Action, Coll } from './store';
import type { AppState, ExamKey, Task } from './types';

export type Route =
  | 'home' | 'plan' | 'autoplan' | 'timetable' | 'syllabus' | 'resources'
  | 'cards' | 'errors' | 'mocks' | 'notes' | 'tools' | 'insights' | 'achievements';

export interface ToastAction {
  label: string;
  run: () => void;
}

export interface AppCtx {
  state: AppState;
  dispatch: Dispatch<Action>;
  filter: ExamKey | 'all';
  toast: (msg: string, action?: ToastAction) => void;
  go: (route: Route, arg?: string) => void;
  newTask: (draft?: Partial<Draft>) => void;
  editTask: (id: string) => void;
  toggleTask: (t: Task) => void;
  removeTask: (id: string) => void;
  moveToday: (id: string) => void;
  startFocus: (id: string) => void;
  quickFocus: (exam: ExamKey, subject: string, topic: string, minutes: number) => void;
  planRevisions: (exam: ExamKey, subject: string, topic: string, from: string) => void;
  drop: (coll: Coll, id: string, label: string) => void;
  openSettings: () => void;
}

export const Ctx = createContext<AppCtx | null>(null);

export function useApp(): AppCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp outside provider');
  return c;
}
