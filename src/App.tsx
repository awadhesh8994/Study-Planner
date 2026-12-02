import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExamCards } from './components/ExamCards';
import { Focus } from './components/Focus';
import { Insights } from './components/Insights';
import { LogResult } from './components/LogResult';
import { Resources } from './components/Resources';
import { Settings } from './components/Settings';
import { SyllabusView } from './components/SyllabusView';
import { TaskRow } from './components/TaskRow';
import { blankDraft, TaskForm, type Draft } from './components/TaskForm';
import { EXAMS } from './data/syllabus';
import { addDays, dayFull, dayLabel, fmtDur, isOverdue, startMs, today, uid } from './lib/dates';
import { cancelFocusEnd, rescheduleReminders, scheduleFocusEnd } from './lib/notify';
import { minutesToday, streaks } from './lib/stats';
import { useStore } from './lib/store';
import { applyTheme, isDark } from './lib/theme';
import type { ExamKey, FocusState, ResStatus, Resource, Task } from './lib/types';

type View = 'plan' | 'insights' | 'syllabus' | 'resources';
type Tab = 'today' | 'upcoming' | 'overdue' | 'done';

const VIEWS: [View, string][] = [['plan', 'Plan'], ['insights', 'Insights'], ['syllabus', 'Syllabus'], ['resources', 'Resources']];
const TABS: [Tab, string][] = [['today', 'Today'], ['upcoming', 'Upcoming'], ['overdue', 'Overdue'], ['done', 'Done']];

const FOCUS_KEY = 'gate-rrb-study-planner-focus-v1';
function loadFocus(): FocusState | null {
  try {
    const raw = localStorage.getItem(FOCUS_KEY);
    if (!raw) return null;
    const f = JSON.parse(raw) as FocusState;
    if (f && typeof f.taskId === 'string' && typeof f.totalSec === 'number') return f;
  } catch {
    /* ignore a damaged value */
  }
  return null;
}

const byWhen = (a: Task, b: Task) =>
  a.date.localeCompare(b.date) || (a.time || '99:99').localeCompare(b.time || '99:99') || a.subject.localeCompare(b.subject);

function groupByDate(list: Task[], desc = false) {
  const map = new Map<string, Task[]>();
  for (const t of list) map.set(t.date, [...(map.get(t.date) ?? []), t]);
  const dates = [...map.keys()].sort();
  if (desc) dates.reverse();
  return dates.map((date) => ({ date, tasks: map.get(date)! }));
}

const Sun = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
const Moon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />
  </svg>
);

export default function App() {
  const [state, dispatch] = useStore();
  const [view, setView] = useState<View>('plan');
  const [tab, setTab] = useState<Tab>('today');
  const [filter, setFilter] = useState<ExamKey | 'all'>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => blankDraft());
  const [formKey, setFormKey] = useState(0);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const [focus, setFocus] = useState<FocusState | null>(loadFocus);
  const [logFor, setLogFor] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const toastTimer = useRef<number>(undefined);

  const theme = state.settings.theme;

  /* theme */
  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system' || typeof matchMedia !== 'function') return;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [theme]);

  /* re-evaluate "now" and "overdue" every minute */
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 60000);
    return () => window.clearInterval(id);
  }, []);

  /* keep Android reminders in step with the plan */
  useEffect(() => {
    void rescheduleReminders(state.tasks, state.settings.remind, state.settings.leadMin);
  }, [state.tasks, state.settings.remind, state.settings.leadMin]);

  /* a running focus timer survives a reload */
  useEffect(() => {
    try {
      if (focus) localStorage.setItem(FOCUS_KEY, JSON.stringify(focus));
      else localStorage.removeItem(FOCUS_KEY);
    } catch {
      /* storage blocked */
    }
  }, [focus]);

  const focusTask = focus ? state.tasks.find((t) => t.id === focus.taskId) : undefined;
  useEffect(() => {
    if (focus && !focusTask) {
      setFocus(null);
      void cancelFocusEnd();
    }
  }, [focus, focusTask]);

  const showToast = useCallback((msg: string, undo?: () => void) => {
    setToast({ msg, undo });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 6000 : 2800);
  }, []);

  const t0 = today();
  const now = Date.now();
  const tasks = useMemo(() => state.tasks.filter((t) => filter === 'all' || t.exam === filter), [state.tasks, filter]);
  const streak = useMemo(() => streaks(state.tasks).current, [state.tasks]);
  const docked = view === 'plan' || view === 'syllabus';

  const counts: Record<Tab, number> = {
    today: tasks.filter((t) => t.date === t0 && !t.done).length,
    upcoming: tasks.filter((t) => t.date > t0 && !t.done).length,
    overdue: tasks.filter((t) => isOverdue(t, now)).length,
    done: tasks.filter((t) => t.done).length
  };

  /* ---------- tasks ---------- */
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
    setView('plan');
    openForm({
      id: t.id, exam: t.exam, subject: t.subject, topic: t.topic, custom: '', type: t.type, date: t.date,
      time: t.time, dur: t.dur, prio: t.prio, note: t.note, resourceId: t.resourceId ?? '', repeat: 'once'
    });
  }
  function save(d: Draft) {
    const topic = d.topic === '__custom' ? d.custom.trim() : d.topic;
    const base = {
      exam: d.exam, subject: d.subject, topic, type: d.type, time: d.time, dur: d.dur, prio: d.prio,
      note: d.note.trim(), resourceId: d.resourceId || undefined
    };
    if (d.id) {
      const old = state.tasks.find((t) => t.id === d.id);
      if (old) dispatch({ type: 'update', task: { ...old, ...base, date: d.date } });
      closeForm();
      showToast('Changes saved.');
      return;
    }
    const offsets = d.repeat === 'daily7' ? [0, 1, 2, 3, 4, 5, 6] : d.repeat === 'weekly4' ? [0, 7, 14, 21] : [0];
    const created: Task[] = offsets.map((o) => ({ id: uid(), ...base, date: addDays(d.date, o), done: false, doneAt: null }));
    dispatch({ type: 'add', tasks: created });
    if (view === 'plan') setTab(d.date < t0 ? 'overdue' : d.date === t0 ? 'today' : 'upcoming');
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
  function complete(id: string, spent?: number) {
    const t = state.tasks.find((x) => x.id === id);
    dispatch({ type: 'complete', id, spent });
    if (t && (t.type === 'practice' || t.type === 'pyq' || t.type === 'mock')) setLogFor(id);
  }
  function toggle(t: Task) {
    if (t.done) dispatch({ type: 'reopen', id: t.id });
    else complete(t.id);
  }

  /* ---------- focus timer ---------- */
  function startFocus(id: string) {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    const totalSec = (t.dur || 25) * 60;
    const endAt = Date.now() + totalSec * 1000;
    setFocus({ taskId: id, totalSec, endAt, remainingMs: null });
    void scheduleFocusEnd(endAt, t.topic || t.subject);
  }
  function pauseFocus() {
    if (!focus || focus.endAt === null) return;
    setFocus({ ...focus, endAt: null, remainingMs: Math.max(0, focus.endAt - Date.now()) });
    void cancelFocusEnd();
  }
  function resumeFocus() {
    if (!focus || focus.remainingMs === null) return;
    const endAt = Date.now() + focus.remainingMs;
    setFocus({ ...focus, endAt, remainingMs: null });
    void scheduleFocusEnd(endAt, focusTask ? focusTask.topic || focusTask.subject : 'Study session');
  }
  function finishFocus(spentMin: number) {
    if (!focus) return;
    const id = focus.taskId;
    setFocus(null);
    void cancelFocusEnd();
    complete(id, spentMin);
  }
  function cancelFocus() {
    setFocus(null);
    void cancelFocusEnd();
  }

  /* ---------- resources ---------- */
  function planResource(r: Resource) {
    setView('plan');
    openForm({ ...blankDraft(r.exam), subject: r.subjects[0] ?? EXAMS[r.exam].subjects[0].name, resourceId: r.id });
    showToast('Pick a date and time, then add it.');
  }
  function saveResource(r: Resource, isNew: boolean) {
    dispatch({ type: isNew ? 'resAdd' : 'resUpdate', res: r });
    showToast(isNew ? 'Resource added.' : 'Resource updated.');
  }
  function removeResource(id: string) {
    const index = state.resources.findIndex((r) => r.id === id);
    const res = state.resources[index];
    if (!res) return;
    dispatch({ type: 'resRemove', id });
    showToast('Resource deleted.', () => dispatch({ type: 'resRestore', res, index }));
  }

  /* ---------- plan view ---------- */
  const resOf = (t: Task) => (t.resourceId ? state.resources.find((r) => r.id === t.resourceId) : undefined);
  const row = (t: Task, opts: { showDate?: boolean; reschedule?: boolean } = {}) => (
    <TaskRow
      key={t.id} task={t} resource={resOf(t)} {...opts}
      onToggle={toggle} onEdit={edit} onDelete={remove} onFocus={startFocus} onMoveToday={moveToday}
    />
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

  function renderPlan() {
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
          {!list.length ? empty('Nothing planned for today. Add a task, or pick a topic from the Syllabus tab.', 'Add a task') : (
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

  const logTask = logFor ? state.tasks.find((t) => t.id === logFor) : undefined;

  return (
    <div className={`app${docked ? ' docked' : ''}`}>
      <header className="top">
        <div>
          <p className="eyebrow">Daily study plan</p>
          <h1>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
        </div>
        <div className="topright">
          <div className="streak" title="Consecutive days with at least one finished task"><b>{streak}</b> day streak</div>
          <button type="button" className="ghost small icon" aria-label={isDark(theme) ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={() => dispatch({ type: 'settings', patch: { theme: isDark(theme) ? 'light' : 'dark' } })}>
            {isDark(theme) ? <Sun /> : <Moon />}
          </button>
          <button type="button" className="ghost small" onClick={() => setSettingsOpen(true)}>Settings</button>
        </div>
      </header>

      <nav className="mainnav" aria-label="Sections">
        <div className="navtabs" role="tablist">
          {VIEWS.map(([k, label]) => (
            <button key={k} type="button" role="tab" className="vtab" aria-selected={view === k} onClick={() => setView(k)}>{label}</button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Filter by exam">
          {(['all', 'gate', 'rrb'] as const).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f === 'all' ? 'Both' : f === 'gate' ? 'GATE' : 'RRB'}
            </button>
          ))}
        </div>
      </nav>

      {view === 'plan' && (
        <ExamCards tasks={state.tasks} examDates={state.examDates} onExamDate={(exam, date) => dispatch({ type: 'examDate', exam, date })} />
      )}

      <div className={`layout${docked ? ' docked' : ''}`}>
        <aside className={`panel${formOpen ? ' open' : ''}`}>
          <h2 className="paneltitle">{draft.id ? 'Edit task' : 'Add a task'}</h2>
          <TaskForm key={formKey} initial={draft} editing={!!draft.id} resources={state.resources} onSubmit={save} onCancel={closeForm} />
        </aside>

        <main>
          {view === 'plan' && (
            <>
              <div className="toolbar">
                <div className="tabs" role="tablist">
                  {TABS.map(([k, label]) => (
                    <button key={k} type="button" role="tab" className="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                      {label}
                      {counts[k] > 0 && <span className={`badge${k === 'overdue' ? ' bad' : ''}`}>{counts[k]}</span>}
                    </button>
                  ))}
                </div>
              </div>
              {renderPlan()}
            </>
          )}
          {view === 'insights' && <Insights tasks={state.tasks} filter={filter} goalMin={state.settings.goalMin} />}
          {view === 'syllabus' && <SyllabusView tasks={state.tasks} filter={filter} onPick={pick} />}
          {view === 'resources' && (
            <Resources
              resources={state.resources} filter={filter}
              onStatus={(id: string, status: ResStatus) => dispatch({ type: 'resStatus', id, status })}
              onPlan={planResource} onSave={saveResource} onRemove={removeResource}
            />
          )}
        </main>
      </div>

      <button type="button" className="fab" onClick={() => openForm()} aria-label="Add a task">+</button>
      {formOpen && <div className="scrim" onClick={closeForm} />}

      {settingsOpen && (
        <Settings
          state={state}
          onSettings={(patch) => dispatch({ type: 'settings', patch })}
          onRestore={(s) => dispatch({ type: 'replace', state: s })}
          onClose={() => setSettingsOpen(false)}
          toast={showToast}
        />
      )}

      {focus && focusTask && (
        <Focus
          title={focusTask.topic || focusTask.subject}
          sub={focusTask.topic ? focusTask.subject : ''}
          state={focus}
          onPause={pauseFocus} onResume={resumeFocus} onFinish={finishFocus} onCancel={cancelFocus}
        />
      )}

      {logTask && (
        <LogResult
          title={logTask.topic || logTask.subject}
          initialQuestions={logTask.questions}
          initialAccuracy={logTask.accuracy}
          onSave={(questions, accuracy) => {
            dispatch({ type: 'log', id: logTask.id, questions, accuracy });
            setLogFor(null);
            showToast('Result saved.');
          }}
          onSkip={() => setLogFor(null)}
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
