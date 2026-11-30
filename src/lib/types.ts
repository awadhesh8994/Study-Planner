export type ExamKey = 'gate' | 'rrb';
export type TaskType = 'study' | 'revise' | 'practice' | 'pyq' | 'mock';
export type Priority = 'high' | 'med' | 'low';

export interface Task {
  id: string;
  exam: ExamKey;
  subject: string;
  topic: string;
  type: TaskType;
  date: string; // YYYY-MM-DD, local
  time: string; // HH:MM, local, or ''
  dur: number; // minutes, 0 = not set
  prio: Priority;
  note: string;
  done: boolean;
  doneAt: number | null;
}

export interface Settings {
  remind: boolean;
  leadMin: number;
}

export interface AppState {
  tasks: Task[];
  examDates: Record<ExamKey, string>;
  settings: Settings;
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
