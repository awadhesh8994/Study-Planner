export type ExamKey = 'gate' | 'rrb';
export type TaskType = 'study' | 'revise' | 'practice' | 'pyq' | 'mock';
export type Priority = 'high' | 'med' | 'low';
export type ThemePref = 'dark' | 'light' | 'system';
export type ResStatus = 'todo' | 'doing' | 'done' | 'revise';
export type ResFormat = 'playlist' | 'live' | 'video' | 'other';

export interface Task {
  id: string;
  exam: ExamKey;
  subject: string;
  topic: string;
  type: TaskType;
  date: string; // YYYY-MM-DD, local
  time: string; // HH:MM, local, or ''
  dur: number; // planned minutes, 0 = not set
  prio: Priority;
  note: string;
  done: boolean;
  doneAt: number | null;
  resourceId?: string; // lecture or playlist linked to this session
  spent?: number; // minutes actually focused, from the focus timer
  questions?: number; // practice tasks: questions attempted
  accuracy?: number; // practice tasks: percent correct
}

export interface Resource {
  id: string;
  exam: ExamKey;
  group: string; // heading shown in the Resources tab
  subjects: string[]; // syllabus subjects this resource helps with
  title: string;
  format: ResFormat;
  provider: string;
  url: string;
  status: ResStatus;
}

export interface Settings {
  remind: boolean;
  leadMin: number;
  theme: ThemePref;
  goalMin: number;
}

export interface AppState {
  tasks: Task[];
  examDates: Record<ExamKey, string>;
  settings: Settings;
  resources: Resource[];
}

export interface FocusState {
  taskId: string;
  totalSec: number;
  endAt: number | null; // set while running
  remainingMs: number | null; // set while paused
}

export interface Subject {
  name: string;
  group: string;
  topics: string[];
  general?: boolean;
}

export interface ExamDef {
  name: string;
  short: string;
  sub: string;
  subjects: Subject[];
}
