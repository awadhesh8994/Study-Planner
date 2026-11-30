import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExamCards } from './components/ExamCards';
import { Settings } from './components/Settings';
import { SyllabusView } from './components/SyllabusView';
import { TaskRow } from './components/TaskRow';
import { blankDraft, TaskForm, type Draft } from './components/TaskForm';
import { addDays, dayFull, dayLabel, fmtDur, isOverdue, startMs, today, uid, ymd } from './lib/dates';
import { rescheduleReminders } from './lib/notify';
import { useStore } from './lib/store';
import type { ExamKey, Task } from './lib/types';

type Tab = 'today' | 'upcoming' | 'overdue' | 'done' | 'syllabus';
const TABS: [Tab, string][] = [['today', 'Today'], ['upcoming', 'Upcoming'], ['overdue', 'Overdue'], ['done', 'Done'], ['syllabus', 'Syllabus']];

const byWhen = (a: Task, b: Task) =>
  a.date.localeCompare(b.date) || (a.time || '99:99').localeCompare(b.time || '99:99') || a.subject.localeCompare(b.subject);

function groupByDate(list: Task[], desc = false) {
  const map = new Map<string, Task[]>();
  for (const t of list) map.set(t.date, [...(map.get(t.date) ?? []), t]);
  const dates = [...map.keys()].sort();
  if (desc) dates.reverse();
  return dates.map((date) => ({ date, tasks: map.get(date)! }));
}

export default function App() {
  const [state, dispatch] = useStore();
  const [tab, setTab] = useState<Tab>('today');
  const [filter, setFilter] = useState<ExamKey | 'all'>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => blankDraft());
  const [formKey, setFormKey] = useState(0);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const [, setTick] = useState(0);
  const toastTimer = useRef<number>(undefined);

  /* re-evaluate "now" and "overdue" every minute */
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 60000);
    return () => window.clearInterval(id);
  }, []);

  /* keep Android reminders in step with the plan */
  useEffect(() => {
    void rescheduleReminders(state.tasks, state.settings.remind, state.settings.leadMin);
  }, [state.tasks, state.settings.remind, state.settings.leadMin]);

  const showToast = useCallback((msg: string, undo?: () => void) => {
    setToast({ msg, undo });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 6000 : 2800);
  }, []);

  const t0 = today();
  const now = Date.now();
  const tasks = useMemo(() => state.tasks.filter((t) => filter === 'all' || t.exam === filter), [state.tasks, filter]);

  const counts = {
    today: tasks.filter((t) => t.date === t0 && !t.done).length,
    upcoming: tasks.filter((t) => t.date > t0 && !t.done).length,
    overdue: tasks.filter((t) => isOverdue(t, now)).length,
    done: tasks.filter((t) => t.done).length,
    syllabus: 0
  };

  const streak = useMemo(() => {
    const days = new Set(state.tasks.filter((t) => t.done && t.doneAt).map((t) => ymd(new Date(t.doneAt!))));
    let d = today();
    if (!days.has(d)) d = addDays(d, -1);
    let n = 0;
    while (days.has(d)) { n++; d = addDays(d, -1); }
    return n;
  }, [state.tasks]);

  /* ---------- form actions ---------- */
  function openForm(next?: Draft) {
    setDraft(next ?? blankDraft(draft.exam));
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }
  function closeForm() {
    setFormOpen(false);
    setDraft(blankDraft(draft.exam));
    setFormKey((k) => k + 1);
  }
  function pick(exam: ExamKey, subject: string, topic: string) {
    openForm({ ...blankDraft(exam), subject, topic });
    showToast('Selected. Pick a date and time, then add it.');
  }
  function edit(id: string) {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    openForm({
      id: t.id, exam: t.exam, subject: t.subject, topic: t.topic, custom: '', type: t.type, date: t.date,
      time: t.time, dur: t.dur, prio: t.prio, note: t.note, repeat: 'once'
    });
  }
  function save(d: Draft) {
    const topic = d.topic === '__custom' ? d.custom.trim() : d.topic;
    const base = { exam: d.exam, subject: d.subject, topic, type: d.type, time: d.time, dur: d.dur, prio: d.prio, note: d.note.trim() };
    if (d.id) {
      const old = state.tasks.find((t) => t.id === d.id);
      if (old) dispatch({ type: 'update', task: { ...old, ...base, date: d.date } });
      setDraft(blankDraft(d.exam));
      setFormKey((k) => k + 1);
      setFormOpen(false);
      showToast('Changes saved.');
      return;
    }
    const offsets = d.repeat === 'daily7' ? [0, 1, 2, 3, 4, 5, 6] : d.repeat === 'weekly4' ? [0, 7, 14, 21] : [0];
    const created: Task[] = offsets.map((o) => ({ id: uid(), ...base, date: addDays(d.date, o), done: false, doneAt: null }));
    dispatch({ type: 'add', tasks: created });
    setTab(d.date < t0 ? 'overdue' : d.date === t0 ? 'today' : 'upcoming');
    setDraft((p) => ({ ...p, exam: d.exam, subject: d.subject, date: d.date, time: d.time, dur: d.dur, prio: d.prio, type: d.type }));
    if (window.matchMedia('(max-width: 899px)').matches) setFormOpen(false);
    showToast(created.length > 1 ? `${created.length} tasks added.` : `Added for ${dayLabel(d.date).toLowerCase()}, ${dayFull(d.date)}.`);
  }
  function remove(id: string) {
    const index = state.tasks.findIndex((t) => t.id === id);
    const task = state.tasks[index];
    if (!task) return;
    dispatch({ type: 'remove', id });
    if (draft.id === id) closeForm();
    showToast('Task deleted.', () => dispatch({ type: 'restore', task, index }));
  }
  function moveToday(id: string) {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    const time = t.time && startMs({ ...t, date: t0 }) < Date.now() ? '' : t.time;
    dispatch({ type: 'move', id, date: t0, time });
    showToast('Moved to today.');
  }

  const row = (t: Task, opts: { showDate?: boolean; reschedule?: boolean } = {}) => (
    <TaskRow key={t.id} task={t} {...opts} onToggle={(id) => dispatch({ type: 'toggle', id })} onEdit={edit} onDelete={remove} onMoveToday={moveToday} />
  );
  const dayBlocks = (list: Task[], opts: { reschedule?: boolean } = {}, desc = false) =>
    groupByDate(list, desc).map((g) => (
      <section className="daygroup" key={g.date}>
        <div className="dayhead"><h3>{dayLabel(g.date)}</h3><span>{dayFull(g.date)}</span></div>
        <ul className="tasks">{g.tasks.map((t) => row(t, opts))}</ul>
      </section>
    ));
  const empty = (msg: string, action?: string) => (
    <div className="empty"><p>{msg}</p>{action && <button type="button" onClick={() => openForm()}>{action}</button>}</div>
  );

  function renderView() {
    if (tab === 'today') {
      const list = tasks.filter((t) => t.date === t0).sort(byWhen);
      const od = tasks.filter((t) => isOverdue(t, now) && t.date < t0).length;
      const mins = list.reduce((s, t) => s + t.dur, 0);
      return (
        <>
          {od > 0 && (
            <div className="notice">
              <span>{od} {od === 1 ? 'task from an earlier day is' : 'tasks from earlier days are'} still open.</span>
              <button type="button" onClick={() => setTab('overdue')}>Review overdue</button>
            </div>
          )}
          {!list.length ? empty('Nothing planned for today. Add a task, or pick a topic from the Syllabus tab.', 'Add a task') : (
            <>
              <p className="summary">{list.filter((t) => t.done).length} of {list.length} finished{mins ? ` · ${fmtDur(mins)} planned` : ''}</p>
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
    if (tab === 'done') {
      const list = tasks.filter((t) => t.done).sort(byWhen);
      return list.length ? <>{dayBlocks(list, {}, true)}</> : empty('Finished tasks will show up here.');
    }
    return <SyllabusView tasks={state.tasks} filter={filter} onPick={pick} />;
  }

  return (
    <div className="app">
      <header className="top">
        <div>
          <p className="eyebrow">Daily study plan</p>
          <h1>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
        </div>
        <div className="topright">
          <div className="streak" title="Consecutive days with at least one finished task"><b>{streak}</b> day streak</div>
          <button type="button" className="ghost small" onClick={() => setSettingsOpen(true)}>Settings</button>
        </div>
      </header>

      <ExamCards tasks={state.tasks} examDates={state.examDates} onExamDate={(exam, date) => dispatch({ type: 'examDate', exam, date })} />

      <div className="layout">
        <aside className={`panel${formOpen ? ' open' : ''}`}>
          <h2 className="paneltitle">{draft.id ? 'Edit task' : 'Add a task'}</h2>
          <TaskForm key={formKey} initial={draft} editing={!!draft.id} onSubmit={save} onCancel={closeForm} />
        </aside>

        <main>
          <div className="toolbar">
            <div className="tabs" role="tablist">
              {TABS.map(([k, label]) => (
                <button key={k} type="button" role="tab" className="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                  {label}
                  {counts[k] > 0 && <span className={`badge${k === 'overdue' ? ' bad' : ''}`}>{counts[k]}</span>}
                </button>
              ))}
            </div>
            <div className="seg" role="group" aria-label="Filter by exam">
              {(['all', 'gate', 'rrb'] as const).map((f) => (
                <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  {f === 'all' ? 'Both' : f === 'gate' ? 'GATE' : 'RRB'}
                </button>
              ))}
            </div>
          </div>
          {renderView()}
        </main>
      </div>

      <button type="button" className="fab" onClick={() => openForm()} aria-label="Add a task">+</button>
      {formOpen && <div className="scrim" onClick={closeForm} />}

      {settingsOpen && (
        <Settings
          state={state}
          onRemind={(remind, leadMin) => dispatch({ type: 'settings', remind, leadMin })}
          onRestore={(s) => dispatch({ type: 'replace', state: s })}
          onClose={() => setSettingsOpen(false)}
          toast={showToast}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span>{toast.msg}</span>
          {toast.undo && <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>}
        </div>
      )}
    </div>
  );
}
