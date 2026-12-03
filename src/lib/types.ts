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
  free?: boolean; // started from Tools > Quick focus, not planned ahead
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
  name: string;
}

export interface AppState {
  tasks: Task[];
  examDates: Record<ExamKey, string>;
  settings: Settings;
  resources: Resource[];
  notes: Note[];
  cards: Card[];
  mocks: Mock[];
  errors: ErrorEntry[];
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

export type Reason = 'concept' | 'silly' | 'time' | 'guess' | 'forgot';

export interface Note {
  id: string;
  exam: ExamKey | 'both';
  subject: string; // '' = general
  title: string;
  body: string;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Card {
  id: string;
  exam: ExamKey;
  subject: string;
  front: string;
  back: string;
  createdAt: number;
  due: string; // YYYY-MM-DD
  interval: number; // days
  ease: number;
  reps: number;
  lapses: number;
}

export interface MockSection {
  name: string;
  score: number;
  max: number;
}

export interface Mock {
  id: string;
  exam: ExamKey;
  name: string;
  date: string;
  score: number;
  max: number;
  attempted?: number;
  correct?: number;
  wrong?: number;
  minutes?: number;
  rank?: string;
  sections: MockSection[];
  note: string;
}

export interface ErrorEntry {
  id: string;
  exam: ExamKey;
  subject: string;
  topic: string;
  question: string;
  reason: Reason;
  fix: string;
  source: string;
  createdAt: number;
  revisit: string; // YYYY-MM-DD
  resolved: boolean;
}
