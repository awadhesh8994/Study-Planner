import { useEffect, useMemo, useState } from 'react';
import { EXAMS } from '../data/syllabus';
import { useApp } from '../lib/ctx';
import { addDays, dayFull, fmtDur, fmtTime, parse, today, uid } from '../lib/dates';
import { coverage } from '../lib/store';
import type { ExamKey, Task } from '../lib/types';
import { Icon } from './icons';
import { PageHead } from './ui';

const KEY = 'gate-rrb-study-planner-autoplan-v1';
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface Cfg {
  exam: ExamKey;
  start: string; // slot start HH:MM
  end: string; // slot end HH:MM
  session: number;
  brk: number;
  longEvery: number; // long break after this many sessions, 0 = never
  longBrk: number;
  days: number; // horizon, 0 = until exam date
  dow: boolean[];
  from: string;
  mix: boolean;
  skipPlanned: boolean;
  off: string[]; // unchecked subjects, "exam|name"
}

const DEFAULT: Cfg = {
  exam: 'gate', start: '18:00', end: '22:00', session: 60, brk: 10, longEvery: 3, longBrk: 20, days: 14,
  dow: [true, true, true, true, true, true, true], from: '', mix: false, skipPlanned: true, off: []
};

function load(): Cfg {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULT, ...(JSON.parse(raw) as Partial<Cfg>) };
  } catch {
    /* ignore */
  }
  return DEFAULT;
}

const toMin = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};
const toHHMM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

interface Slot {
  date: string;
  time: string;
  subject: string;
  topic: string;
}

export function AutoPlan() {
  const { state, dispatch, toast, go } = useApp();
  const [c, setC] = useState<Cfg>(load);
  const t0 = today();
  const from = c.from || t0;
  const set = <K extends keyof Cfg>(k: K, v: Cfg[K]) => setC((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...c, from: '' }));
    } catch {
      /* ignore */
    }
  }, [c]);

  const subjects = EXAMS[c.exam].subjects.filter((s) => !s.general);
  const cov = useMemo(() => coverage(state.tasks, c.exam), [state.tasks, c.exam]);
  const examDate = state.examDates[c.exam];

  const left = (s: (typeof subjects)[number]) => s.topics.filter((t) => !cov[`${s.name}|${t}`]?.done).length;

  const plan = useMemo(() => {
    const on = subjects.filter((s) => !c.off.includes(`${c.exam}|${s.name}`));
    const queues = on.map((s) => ({
      name: s.name,
      topics: s.topics.filter((t) => {
        const m = cov[`${s.name}|${t}`];
        return !m?.done && !(c.skipPlanned && m?.planned);
      })
    }));
    let queue: { subject: string; topic: string }[] = [];
    if (c.mix) {
      const qs = queues.map((q) => [...q.topics]);
      while (qs.some((q) => q.length)) {
        queues.forEach((q, i) => {
          const t = qs[i].shift();
          if (t) queue.push({ subject: q.name, topic: t });
        });
      }
    } else {
      queue = queues.flatMap((q) => q.topics.map((topic) => ({ subject: q.name, topic })));
    }
    const total = queue.length;

    let last = addDays(from, Math.max(1, c.days) - 1);
    if (c.days === 0) last = examDate ? addDays(examDate, -1) : addDays(from, 59);
    if (last > addDays(from, 365)) last = addDays(from, 365);

    const slots: Slot[] = [];
    const winEnd = toMin(c.end);
    const winStart = toMin(c.start);
    if (c.session > 0 && winEnd - winStart >= c.session) {
      for (let d = from; d <= last && queue.length; d = addDays(d, 1)) {
        if (!c.dow[parse(d).getDay()]) continue;
        const busy = state.tasks
          .filter((t) => t.date === d && t.time && !t.done)
          .map((t) => [toMin(t.time), toMin(t.time) + Math.max(t.dur, 15)] as const);
        let cur = winStart;
        if (d === t0) {
          const nw = new Date();
          cur = Math.max(cur, Math.ceil((nw.getHours() * 60 + nw.getMinutes() + 5) / 5) * 5); // nothing in the past
        }
        let n = 0;
        while (queue.length && cur + c.session <= winEnd) {
          const hit = busy.find(([a, b]) => cur < b && cur + c.session > a);
          if (hit) {
            cur = hit[1];
            continue;
          }
          const q = queue.shift()!;
          slots.push({ date: d, time: toHHMM(cur), subject: q.subject, topic: q.topic });
          n++;
          cur += c.session + (c.longEvery > 0 && n % c.longEvery === 0 ? c.longBrk : c.brk);
        }
      }
    }
    return { slots, total, leftover: queue.length, last };
  }, [c, cov, from, examDate, state.tasks, subjects]);

  const byDay = useMemo(() => {
    const m = new Map<string, Slot[]>();
    for (const s of plan.slots) m.set(s.date, [...(m.get(s.date) ?? []), s]);
    return [...m.entries()];
  }, [plan.slots]);

  function apply() {
    const created: Task[] = plan.slots.map((s) => ({
      id: uid(), exam: c.exam, subject: s.subject, topic: s.topic, type: 'study', date: s.date, time: s.time, dur: c.session,
      prio: 'med', note: 'Auto-planned', done: false, doneAt: null
    }));
    if (!created.length) return;
    dispatch({ type: 'add', tasks: created });
    toast(`${created.length} study sessions scheduled.`, { label: 'View timetable', run: () => go('timetable') });
    go('plan');
  }

  const totalLeft = subjects.reduce((n, s) => n + left(s), 0);
  const badWindow = toMin(c.end) - toMin(c.start) < c.session;

  return (
    <div className="autoplan">
      <PageHead title="Auto planner" sub="Pick an exam and a daily time slot. Topics you have already studied are left out, and breaks are built in." />
      <div className="apgrid">
        <section className="card">
          <header><h3>Your slot</h3></header>
          <div className="seg wide" role="group" aria-label="Exam">
            {(['gate', 'rrb'] as const).map((k) => (
              <button key={k} type="button" aria-pressed={c.exam === k} onClick={() => set('exam', k)}>{EXAMS[k].name}</button>
            ))}
          </div>
          <div className="row2">
            <div className="field"><label htmlFor="ap-s">Daily slot starts</label><input id="ap-s" type="time" value={c.start} onChange={(e) => set('start', e.target.value || c.start)} /></div>
            <div className="field"><label htmlFor="ap-e">and ends</label><input id="ap-e" type="time" value={c.end} onChange={(e) => set('end', e.target.value || c.end)} /></div>
          </div>
          <div className="row2">
            <div className="field">
              <label htmlFor="ap-n">Session length</label>
              <select id="ap-n" value={c.session} onChange={(e) => set('session', Number(e.target.value))}>
                {[30, 45, 60, 75, 90, 120].map((m) => <option key={m} value={m}>{fmtDur(m)} per topic</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ap-b">Short break</label>
              <select id="ap-b" value={c.brk} onChange={(e) => set('brk', Number(e.target.value))}>
                {[0, 5, 10, 15].map((m) => <option key={m} value={m}>{m ? `${m} min` : 'None'}</option>)}
              </select>
            </div>
          </div>
          <div className="row2">
            <div className="field">
              <label htmlFor="ap-l">Long break after</label>
              <select id="ap-l" value={c.longEvery} onChange={(e) => set('longEvery', Number(e.target.value))}>
                <option value={0}>Never</option>
                {[2, 3, 4].map((n) => <option key={n} value={n}>{n} sessions</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ap-lb">Long break</label>
              <select id="ap-lb" value={c.longBrk} disabled={!c.longEvery} onChange={(e) => set('longBrk', Number(e.target.value))}>
                {[15, 20, 30, 45].map((m) => <option key={m} value={m}>{m} min</option>)}
              </select>
            </div>
          </div>
          <div className="field">
            <label>Study days</label>
            <div className="quick big">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <button key={d} type="button" className={c.dow[d] ? 'on' : ''} aria-pressed={c.dow[d]} onClick={() => set('dow', c.dow.map((v, i) => (i === d ? !v : v)))}>{DOW[d]}</button>
              ))}
            </div>
          </div>
          <div className="row2">
            <div className="field"><label htmlFor="ap-f">Start from</label><input id="ap-f" type="date" min={t0} value={from} onChange={(e) => set('from', e.target.value)} /></div>
            <div className="field">
              <label htmlFor="ap-d">Plan for</label>
              <select id="ap-d" value={c.days} onChange={(e) => set('days', Number(e.target.value))}>
                {[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} days</option>)}
                <option value={0}>{examDate ? 'Until the exam' : 'Next 60 days (set exam date)'}</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label>Order</label>
            <div className="seg wide" role="group" aria-label="Order">
              <button type="button" aria-pressed={!c.mix} onClick={() => set('mix', false)}>Subject by subject</button>
              <button type="button" aria-pressed={c.mix} onClick={() => set('mix', true)}>Mix subjects</button>
            </div>
          </div>
          <label className="check"><input type="checkbox" checked={c.skipPlanned} onChange={(e) => set('skipPlanned', e.target.checked)} /><span>Skip topics already on my plan</span></label>
        </section>

        <section className="card">
          <header><h3>Subjects to include</h3><p>{totalLeft} topics not yet studied</p></header>
          <ul className="subjpick">
            {subjects.map((s) => {
              const key = `${c.exam}|${s.name}`;
              const n = left(s);
              return (
                <li key={s.name}>
                  <label className="check">
                    <input type="checkbox" checked={!c.off.includes(key)} disabled={n === 0} onChange={(e) => set('off', e.target.checked ? c.off.filter((x) => x !== key) : [...c.off, key])} />
                    <span>{s.name}</span>
                    <em>{n === 0 ? 'all covered' : `${n} left`}</em>
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="quick">
            <button type="button" onClick={() => set('off', c.off.filter((x) => !x.startsWith(`${c.exam}|`)))}>Select all</button>
            <button type="button" onClick={() => set('off', [...c.off.filter((x) => !x.startsWith(`${c.exam}|`)), ...subjects.map((s) => `${c.exam}|${s.name}`)])}>Clear</button>
          </div>
        </section>
      </div>

      <section className="card preview">
        <header className="cardhead">
          <div>
            <h3>Preview</h3>
            <p>
              {plan.slots.length} sessions over {byDay.length} {byDay.length === 1 ? 'day' : 'days'}
              {plan.leftover > 0 ? ` · ${plan.leftover} topics do not fit before ${dayFull(plan.last)}` : plan.total > 0 ? ' · every chosen topic fits' : ''}
            </p>
          </div>
          <button type="button" className="primary fit" disabled={!plan.slots.length} onClick={apply}><Icon n="bolt" size={18} /> Add {plan.slots.length || ''} sessions</button>
        </header>
        {badWindow && <p className="formerr">The slot is shorter than one session. Widen it or shorten the session.</p>}
        {!badWindow && plan.total === 0 && <p className="chartempty">Nothing left to plan for these subjects. Everything is covered or already scheduled.</p>}
        {plan.leftover > 0 && <p className="hint">To fit them, widen the slot, add study days, or plan for more days.</p>}
        <div className="prevdays">
          {byDay.slice(0, 21).map(([d, list]) => (
            <div key={d} className="prevday">
              <h4>{dayFull(d)} <span>{fmtDur(list.length * c.session)}</span></h4>
              <ul>
                {list.map((s, i) => (
                  <li key={s.time}>
                    <span className="pt2">{fmtTime(s.time)}</span>
                    <span className="pn"><b>{s.topic}</b><i>{s.subject}</i></span>
                    {i < list.length - 1 && <span className="brk">break</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {byDay.length > 21 && <p className="hint">Showing the first 21 days. All {plan.slots.length} sessions will be added.</p>}
      </section>
    </div>
  );
}
