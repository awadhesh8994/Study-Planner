import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AutoPlan } from './components/AutoPlan';
import { Achievements } from './components/Achievements';
import { Cards } from './components/Cards';
import { Errors } from './components/Errors';
import { Focus } from './components/Focus';
import { Home } from './components/Home';
import { Icon, type IconName } from './components/icons';
import { Insights } from './components/Insights';
import { LogResult } from './components/LogResult';
import { Mocks } from './components/Mocks';
import { Notes } from './components/Notes';
import { Palette, ROUTES } from './components/Palette';
import { Plan, type Tab } from './components/Plan';
import { Resources } from './components/Resources';
import { Settings } from './components/Settings';
import { SyllabusView } from './components/SyllabusView';
import { blankDraft, TaskForm, type Draft } from './components/TaskForm';
import { Timetable } from './components/Timetable';
import { Tools } from './components/Tools';
import { Sheet } from './components/ui';
import { EXAMS } from './data/syllabus';
import { Ctx, type AppCtx, type Route, type ToastAction } from './lib/ctx';
import { addDays, dayFull, dayLabel, isOverdue, startMs, today, uid } from './lib/dates';
import { cancelFocusEnd, rescheduleReminders, scheduleFocusEnd } from './lib/notify';
import { isDue } from './lib/srs';
import { streaks } from './lib/stats';
import { useStore, type Coll, type CollItem } from './lib/store';
import { applyTheme, isDark } from './lib/theme';
import type { ExamKey, FocusState, ResStatus, Resource, Task } from './lib/types';
import './modules.css';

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

const ROUTE_NAMES = ROUTES.map((r) => r.r);
function readHash(): { route: Route; arg?: string } {
  const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  return { route: (ROUTE_NAMES as string[]).includes(name) ? (name as Route) : 'home', arg: arg || undefined };
}

const GROUPS: { label: string; items: Route[] }[] = [
  { label: 'Study', items: ['home', 'plan', 'autoplan', 'timetable', 'syllabus'] },
  { label: 'Practice', items: ['mocks', 'cards', 'errors', 'tools'] },
  { label: 'Library', items: ['notes', 'resources'] },
  { label: 'Progress', items: ['insights', 'achievements'] }
];
const META = Object.fromEntries(ROUTES.map((r) => [r.r, r])) as Record<Route, { r: Route; label: string; icon: IconName }>;

export default function App() {
  const [state, dispatch] = useStore();
  const [loc, setLoc] = useState(readHash);
  const [tab, setTab] = useState<Tab>('today');
  const [filter, setFilter] = useState<ExamKey | 'all'>('all');
  const [form, setForm] = useState<{ draft: Draft; key: number } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [toast, setToastState] = useState<{ msg: string; action?: ToastAction } | null>(null);
  const [focus, setFocus] = useState<FocusState | null>(loadFocus);
  const [logFor, setLogFor] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const toastTimer = useRef<number>(undefined);
  const formKey = useRef(0);

  const theme = state.settings.theme;
  const route = loc.route;

  /* routing: the hash keeps the Android back button useful */
  useEffect(() => {
    const on = () => setLoc(readHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  /* theme */
  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system' || typeof matchMedia !== 'function') return;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [theme]);

  /* "now" and "overdue" move on every minute */
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 60000);
    return () => window.clearInterval(id);
  }, []);

  /* Ctrl/Cmd+K opens search */
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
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

  const toastFn = useCallback((msg: string, action?: ToastAction) => {
    setToastState({ msg, action });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastState(null), action ? 6500 : 2800);
  }, []);

  const go = useCallback((r: Route, arg?: string) => {
    const next = `#/${r}${arg ? `/${arg}` : ''}`;
    if (location.hash !== next) location.hash = next;
    setMoreOpen(false);
  }, []);

  const t0 = today();
  const now = Date.now();

  /* ---------- tasks ---------- */
  function openForm(draft?: Partial<Draft>) {
    formKey.current += 1;
    const base = blankDraft(draft?.exam ?? (filter === 'rrb' ? 'rrb' : 'gate'));
    setForm({ draft: { ...base, ...draft }, key: formKey.current });
  }
  function closeForm() {
    setForm(null);
  }
  function edit(id: string) {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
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
      toastFn('Changes saved.');
      return;
    }
    const offsets = d.repeat === 'daily7' ? [0, 1, 2, 3, 4, 5, 6] : d.repeat === 'weekly4' ? [0, 7, 14, 21] : [0];
    const created: Task[] = offsets.map((o) => ({ id: uid(), ...base, date: addDays(d.date, o), done: false, doneAt: null }));
    dispatch({ type: 'add', tasks: created });
    setTab(d.date < t0 ? 'overdue' : d.date === t0 ? 'today' : 'upcoming');
    closeForm();
    toastFn(created.length > 1 ? `${created.length} tasks added.` : `Added for ${dayLabel(d.date).toLowerCase()}, ${dayFull(d.date)}.`);
  }
  function removeTask(id: string) {
    const index = state.tasks.findIndex((t) => t.id === id);
    const task = state.tasks[index];
    if (!task) return;
    dispatch({ type: 'remove', id });
    toastFn('Task deleted.', { label: 'Undo', run: () => dispatch({ type: 'restore', task, index }) });
  }
  function moveToday(id: string) {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    const time = t.time && startMs({ ...t, date: t0 }) < Date.now() ? '' : t.time;
    dispatch({ type: 'move', id, date: t0, time });
    toastFn('Moved to today.');
  }
  function planRevisions(exam: ExamKey, subject: string, topic: string, from: string) {
    const created: Task[] = [1, 7, 21].map((d) => ({
      id: uid(), exam, subject, topic, type: 'revise', date: addDays(from, d), time: '', dur: 30, prio: 'med', note: 'Spaced revision', done: false, doneAt: null
    }));
    dispatch({ type: 'add', tasks: created });
    toastFn('Added revision tasks for day 1, 7 and 21.');
  }
  function complete(id: string, spent?: number) {
    const t = state.tasks.find((x) => x.id === id);
    dispatch({ type: 'complete', id, spent });
    if (!t) return;
    if (t.type === 'practice' || t.type === 'pyq' || t.type === 'mock') setLogFor(id);
    else if (t.type === 'study' && t.topic && !t.free) {
      toastFn('Nice work. Lock it in with spaced revision?', { label: 'Plan revisions', run: () => planRevisions(t.exam, t.subject, t.topic, t0) });
    }
  }
  function toggleTask(t: Task) {
    if (t.done) dispatch({ type: 'reopen', id: t.id });
    else complete(t.id);
  }
  function drop(coll: Coll, id: string, label: string) {
    const list = state[coll] as CollItem[];
    const index = list.findIndex((x) => x.id === id);
    const item = list[index];
    if (!item) return;
    dispatch({ type: 'del', coll, id });
    toastFn(`${label} deleted.`, { label: 'Undo', run: () => dispatch({ type: 'undel', coll, item, index }) });
  }

  /* ---------- focus timer ---------- */
  function startFocus(id: string, given?: Task) {
    const t = given ?? state.tasks.find((x) => x.id === id);
    if (!t) return;
    const totalSec = (t.dur || 25) * 60;
    const endAt = Date.now() + totalSec * 1000;
    setFocus({ taskId: id, totalSec, endAt, remainingMs: null });
    void scheduleFocusEnd(endAt, t.topic || t.subject);
  }
  function quickFocus(exam: ExamKey, subject: string, topic: string, minutes: number) {
    const task: Task = { id: uid(), exam, subject, topic, type: 'study', date: t0, time: '', dur: minutes, prio: 'med', note: 'Quick focus', done: false, doneAt: null, free: true };
    dispatch({ type: 'add', tasks: [task] });
    startFocus(task.id, task);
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
    if (focusTask?.free && !focusTask.done) dispatch({ type: 'remove', id: focusTask.id });
    setFocus(null);
    void cancelFocusEnd();
  }

  /* ---------- resources ---------- */
  function planResource(r: Resource) {
    openForm({ exam: r.exam, subject: r.subjects[0] ?? EXAMS[r.exam].subjects[0].name, resourceId: r.id });
    toastFn('Pick a date and time, then add it.');
  }
  function saveResource(r: Resource, isNew: boolean) {
    dispatch({ type: isNew ? 'resAdd' : 'resUpdate', res: r });
    toastFn(isNew ? 'Resource added.' : 'Resource updated.');
  }
  function removeResource(id: string) {
    const index = state.resources.findIndex((r) => r.id === id);
    const res = state.resources[index];
    if (!res) return;
    dispatch({ type: 'resRemove', id });
    toastFn('Resource deleted.', { label: 'Undo', run: () => dispatch({ type: 'resRestore', res, index }) });
  }

  const ctx: AppCtx = {
    state, dispatch, filter, toast: toastFn, go, newTask: openForm, editTask: edit, toggleTask, removeTask, moveToday,
    startFocus: (id) => startFocus(id), quickFocus, planRevisions, drop, openSettings: () => { setSettingsOpen(true); setMoreOpen(false); }
  };

  /* ---------- navigation badges ---------- */
  const scoped = (e: ExamKey) => filter === 'all' || e === filter;
  const badge: Partial<Record<Route, number>> = {
    plan: state.tasks.filter((t) => scoped(t.exam) && ((t.date === t0 && !t.done) || isOverdue(t, now))).length,
    cards: state.cards.filter((c) => scoped(c.exam) && isDue(c, t0)).length,
    errors: state.errors.filter((e) => scoped(e.exam) && !e.resolved && e.revisit <= t0).length
  };
  const streak = useMemo(() => streaks(state.tasks).current, [state.tasks]);
  const dark = isDark(theme);
  const logTask = logFor ? state.tasks.find((t) => t.id === logFor) : undefined;

  const navBtn = (r: Route) => (
    <button key={r} type="button" className="navitem" aria-current={route === r ? 'page' : undefined} onClick={() => go(r)}>
      <Icon n={META[r].icon} size={20} />
      <span>{META[r].label}</span>
      {!!badge[r] && <em className={r === 'plan' ? '' : 'hot'}>{badge[r]}</em>}
    </button>
  );
  const tabBtn = (r: Route) => (
    <button key={r} type="button" className="tabitem" aria-current={route === r ? 'page' : undefined} onClick={() => go(r)}>
      <span className="ti"><Icon n={META[r].icon} size={22} />{!!badge[r] && <em>{badge[r]}</em>}</span>
      <span>{META[r].label}</span>
    </button>
  );
  const moreActive = !['home', 'plan', 'cards', 'insights'].includes(route);

  function page() {
    switch (route) {
      case 'home': return <Home />;
      case 'plan': return <Plan tab={tab} setTab={setTab} />;
      case 'autoplan': return <AutoPlan />;
      case 'timetable': return <Timetable />;
      case 'syllabus': return <SyllabusView tasks={state.tasks} filter={filter} onPick={(exam, subject, topic) => { openForm({ exam, subject, topic }); toastFn('Selected. Pick a date and time, then add it.'); }} />;
      case 'resources':
        return (
          <Resources
            resources={state.resources} filter={filter}
            onStatus={(id: string, status: ResStatus) => dispatch({ type: 'resStatus', id, status })}
            onPlan={planResource} onSave={saveResource} onRemove={removeResource}
          />
        );
      case 'cards': return <Cards />;
      case 'errors': return <Errors />;
      case 'mocks': return <Mocks />;
      case 'notes': return <Notes arg={loc.arg} />;
      case 'tools': return <Tools />;
      case 'insights': return <Insights tasks={state.tasks} filter={filter} goalMin={state.settings.goalMin} />;
      case 'achievements': return <Achievements />;
    }
  }

  return (
    <Ctx.Provider value={ctx}>
      <div className="shell">
        <aside className="side" aria-label="Main">
          <div className="brand">
            <span className="logo"><Icon n="target" size={20} /></span>
            <div><b>Study Planner</b><span>GATE 2027 · RRB SM</span></div>
          </div>
          <nav>
            {GROUPS.map((g) => (
              <div key={g.label} className="navgroup">
                <p>{g.label}</p>
                {g.items.map(navBtn)}
              </div>
            ))}
          </nav>
          <div className="sidefoot">
            <span className="streakchip" title="Consecutive days with at least one finished task"><Icon n="flame" size={16} /> <b>{streak}</b> day streak</span>
            <button type="button" className="navitem" onClick={() => setSettingsOpen(true)}><Icon n="settings" size={20} /><span>Settings</span></button>
          </div>
        </aside>

        <div className="main">
          <header className="topbar">
            <h1>{META[route].label}</h1>
            <div className="topacts">
              <button type="button" className="ghost icon searchbtn" aria-label="Search" onClick={() => setPaletteOpen(true)}>
                <Icon n="search" size={18} /><span className="hide-s">Search</span><kbd className="hide-s">Ctrl K</kbd>
              </button>
              <div className="seg" role="group" aria-label="Filter by exam">
                {(['all', 'gate', 'rrb'] as const).map((f) => (
                  <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === 'all' ? 'Both' : f === 'gate' ? 'GATE' : 'RRB'}</button>
                ))}
              </div>
              <button type="button" className="ghost icon hide-s" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => dispatch({ type: 'settings', patch: { theme: dark ? 'light' : 'dark' } })}>
                <Icon n={dark ? 'sun' : 'moon'} size={18} />
              </button>
              <button type="button" className="primary fit newbtn" onClick={() => openForm()} aria-label="New task"><Icon n="plus" size={18} /><span className="hide-s">New task</span></button>
            </div>
          </header>
          <main id="page" className="page">{page()}</main>
        </div>

        <nav className="tabbar" aria-label="Main">
          {(['home', 'plan', 'cards', 'insights'] as Route[]).map(tabBtn)}
          <button type="button" className="tabitem" aria-current={moreActive ? 'page' : undefined} onClick={() => setMoreOpen(true)}>
            <span className="ti"><Icon n="more" size={22} /></span><span>More</span>
          </button>
        </nav>
      </div>

      {form && (
        <Sheet title={form.draft.id ? 'Edit task' : 'Add a task'} onClose={closeForm}>
          <TaskForm key={form.key} initial={form.draft} editing={!!form.draft.id} resources={state.resources} onSubmit={save} onCancel={closeForm} />
        </Sheet>
      )}

      {moreOpen && (
        <Sheet title="All modules" onClose={() => setMoreOpen(false)}>
          <div className="moregrid">
            {ROUTES.map((r) => (
              <button key={r.r} type="button" className="morecell" aria-current={route === r.r ? 'page' : undefined} onClick={() => go(r.r)}>
                <Icon n={r.icon} size={22} /><span>{r.label}</span>
                {!!badge[r.r] && <em>{badge[r.r]}</em>}
              </button>
            ))}
            <button type="button" className="morecell" onClick={() => dispatch({ type: 'settings', patch: { theme: dark ? 'light' : 'dark' } })}>
              <Icon n={dark ? 'sun' : 'moon'} size={22} /><span>{dark ? 'Light theme' : 'Dark theme'}</span>
            </button>
            <button type="button" className="morecell" onClick={() => { setMoreOpen(false); setSettingsOpen(true); }}>
              <Icon n="settings" size={22} /><span>Settings</span>
            </button>
          </div>
        </Sheet>
      )}

      {paletteOpen && <Palette onClose={() => setPaletteOpen(false)} />}

      {settingsOpen && (
        <Settings
          state={state}
          onSettings={(patch) => dispatch({ type: 'settings', patch })}
          onRestore={(s) => dispatch({ type: 'replace', state: s })}
          onClose={() => setSettingsOpen(false)}
          toast={toastFn}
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
            toastFn('Result saved.');
          }}
          onSkip={() => setLogFor(null)}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span>{toast.msg}</span>
          {toast.action && <button type="button" onClick={() => { toast.action?.run(); setToastState(null); }}>{toast.action.label}</button>}
        </div>
      )}
    </Ctx.Provider>
  );
}
