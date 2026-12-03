import { streaks, summary } from './stats';
import { topicTotals } from './store';
import type { AppState } from './types';

export interface Badge {
  id: string;
  title: string;
  desc: string;
  have: number;
  need: number;
  unit: string;
  icon: 'flame' | 'clock' | 'target' | 'cards' | 'mock' | 'bug' | 'check' | 'syllabus' | 'star';
}

export const earned = (b: Badge) => b.have >= b.need;

export function badges(s: AppState): Badge[] {
  const sum = summary(s.tasks);
  const st = streaks(s.tasks);
  const hours = Math.floor(sum.totalMin / 60);
  const g = topicTotals(s.tasks, 'gate');
  const r = topicTotals(s.tasks, 'rrb');
  const gp = g.total ? Math.round((g.done / g.total) * 100) : 0;
  const rp = r.total ? Math.round((r.done / r.total) * 100) : 0;
  const done = s.tasks.filter((t) => t.done).length;
  const solved = s.errors.filter((e) => e.resolved).length;
  const b = (id: string, title: string, desc: string, have: number, need: number, unit: string, icon: Badge['icon']): Badge => ({ id, title, desc, have: Math.min(have, need), need, unit, icon });
  return [
    b('first', 'First step', 'Finish your first task', done, 1, 'task', 'check'),
    b('ten', 'Getting going', 'Finish 25 tasks', done, 25, 'tasks', 'check'),
    b('streak3', 'Three in a row', 'Study 3 days in a row', st.best, 3, 'days', 'flame'),
    b('streak7', 'Full week', 'Study 7 days in a row', st.best, 7, 'days', 'flame'),
    b('streak30', 'Unbroken month', 'Study 30 days in a row', st.best, 30, 'days', 'flame'),
    b('h10', '10 hours in', 'Study for 10 hours in total', hours, 10, 'hours', 'clock'),
    b('h50', '50 hours in', 'Study for 50 hours in total', hours, 50, 'hours', 'clock'),
    b('h100', 'Century', 'Study for 100 hours in total', hours, 100, 'hours', 'clock'),
    b('q100', '100 questions', 'Log 100 practice questions', sum.questions, 100, 'questions', 'target'),
    b('q500', '500 questions', 'Log 500 practice questions', sum.questions, 500, 'questions', 'target'),
    b('mock1', 'Test taker', 'Log your first mock test', s.mocks.length, 1, 'mock', 'mock'),
    b('mock5', 'Mock regular', 'Log 5 mock tests', s.mocks.length, 5, 'mocks', 'mock'),
    b('cards25', 'Card collector', 'Create 25 flashcards', s.cards.length, 25, 'cards', 'cards'),
    b('mature', 'Locked in', 'Get 10 cards to a 3 week interval', s.cards.filter((c) => c.interval >= 21).length, 10, 'cards', 'cards'),
    b('fix10', 'Mistake fixer', 'Resolve 10 logged mistakes', solved, 10, 'mistakes', 'bug'),
    b('gate25', 'GATE 25%', 'Study a quarter of the GATE syllabus', gp, 25, '%', 'syllabus'),
    b('gate50', 'GATE halfway', 'Study half of the GATE syllabus', gp, 50, '%', 'syllabus'),
    b('rrb25', 'RRB 25%', 'Study a quarter of the RRB syllabus', rp, 25, '%', 'syllabus'),
    b('rrb50', 'RRB halfway', 'Study half of the RRB syllabus', rp, 50, '%', 'syllabus')
  ];
}
