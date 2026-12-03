import { useMemo } from 'react';
import { useApp } from '../lib/ctx';
import { dayFull, dayLabel, fmtDur, isOverdue, today } from '../lib/dates';
import { minutesToday } from '../lib/stats';
import type { Task } from '../lib/types';
import { TaskRow } from './TaskRow';

export type Tab = 'today' | 'upcoming' | 'overdue' | 'done';
const TABS: [Tab, string][] = [['today', 'Today'], ['upcoming', 'Upcoming'], ['overdue', 'Overdue'], ['done', 'Done']];

const byWhen = (a: Task, b: Task) =>
  a.date.localeCompare(b.date) || (a.time || '99:99').localeCompare(b.time || '99:99') || a.subject.localeCompare(b.subject);

function groupByDate(list: Task[], desc = false) {
  const map = new Map<string, Task[]>();
  for (const t of list) map.set(t.date, [...(map.get(t.date) ?? []), t]);
  const dates = [...map.keys()].sort();
  if (desc) dates.reverse();
  return dates.map((date) => ({ date, tasks: map.get(date)! }));
}

export function Plan({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
  const { state, filter, go, newTask, editTask, toggleTask, removeTask, startFocus, moveToday } = useApp();
  const t0 = today();
  const now = Date.now();
  const tasks = useMemo(() => state.tasks.filter((t) => filter === 'all' || t.exam === filter), [state.tasks, filter]);
  const counts: Record<Tab, number> = {
    today: tasks.filter((t) => t.date === t0 && !t.done).length,
    upcoming: tasks.filter((t) => t.date > t0 && !t.done).length,
    overdue: tasks.filter((t) => isOverdue(t, now)).length,
    done: tasks.filter((t) => t.done).length
  };
  const resOf = (t: Task) => (t.resourceId ? state.resources.find((r) => r.id === t.resourceId) : undefined);
  const row = (t: Task, opts: { reschedule?: boolean } = {}) => (
    <TaskRow key={t.id} task={t} resource={resOf(t)} {...opts} onToggle={toggleTask} onEdit={editTask} onDelete={removeTask} onFocus={startFocus} onMoveToday={moveToday} />
  );
  const dayBlocks = (list: Task[], opts: { reschedule?: boolean } = {}, desc = false) =>
    groupByDate(list, desc).map((g) => (
      <section className="daygroup" key={g.date}>
        <div className="dayhead"><h3>{dayLabel(g.date)}</h3><span>{dayFull(g.date)}</span></div>
        <ul className="tasks">{g.tasks.map((t) => row(t, opts))}</ul>
      </section>
    ));
  const empty = (msg: string, action?: string) => (
    <div className="empty"><p>{msg}</p>{action && <button type="button" onClick={() => newTask()}>{action}</button>}</div>
  );

  function body() {
    if (tab === 'today') {
      const list = tasks.filter((t) => t.date === t0).sort(byWhen);
      const od = tasks.filter((t) => isOverdue(t, now) && t.date < t0).length;
      const planned = list.reduce((s, t) => s + t.dur, 0);
      const goal = state.settings.goalMin;
      const studied = minutesToday(state.tasks);
      return (
        <>
          {od > 0 && (
            <div className="notice">
              <span>{od} {od === 1 ? 'task from an earlier day is' : 'tasks from earlier days are'} still open.</span>
              <button type="button" onClick={() => setTab('overdue')}>Review overdue</button>
            </div>
          )}
          <div className="goalrow">
            <div className="meter thin" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(studied, goal)} aria-label="Today's study goal">
              <i style={{ width: `${Math.min(100, (studied / goal) * 100)}%` }} />
            </div>
            <span>{fmtDur(studied) || '0 min'} of {fmtDur(goal)} goal</span>
          </div>
          {!list.length ? empty('Nothing planned for today. Add a task, or pick a topic from the Syllabus.', 'Add a task') : (
            <>
              <p className="summary">{list.filter((t) => t.done).length} of {list.length} finished{planned ? ` · ${fmtDur(planned)} planned` : ''}</p>
              <ul className="tasks">{list.map((t) => row(t))}</ul>
            </>
          )}
        </>
      );
    }
    if (tab === 'upcoming') {
      const list = tasks.filter((t) => t.date > t0 && !t.done).sort(byWhen);
      return list.length ? <>{dayBlocks(list)}</> : empty('No upcoming tasks yet. Plan your next study sessions ahead of time.', 'Plan a session');
    }
    if (tab === 'overdue') {
      const list = tasks.filter((t) => isOverdue(t, now)).sort(byWhen);
      return list.length ? <>{dayBlocks(list, { reschedule: true })}</> : empty('Nothing overdue. You are on schedule.');
    }
    const list = tasks.filter((t) => t.done).sort(byWhen);
    return list.length ? <>{dayBlocks(list, {}, true)}</> : empty('Finished tasks will show up here.');
  }

  return (
    <div className="plan">
      <div className="toolbar">
        <div className="tabs" role="tablist">
          {TABS.map(([k, label]) => (
            <button key={k} type="button" role="tab" className="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              {label}
              {counts[k] > 0 && <span className={`badge${k === 'overdue' ? ' bad' : ''}`}>{counts[k]}</span>}
            </button>
          ))}
        </div>
        <div className="pageacts">
          <button type="button" className="ghost small" onClick={() => go('autoplan')}>Auto planner</button>
          <button type="button" className="primary fit" onClick={() => newTask()}>+ New task</button>
        </div>
      </div>
      {body()}
    </div>
  );
}
