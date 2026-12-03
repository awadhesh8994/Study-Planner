import { useMemo, useState } from 'react';
import { EXAMS } from '../data/syllabus';
import { useApp } from '../lib/ctx';
import { addDays, dayFull, fmtDur, fmtTime, parse, today, ymd } from '../lib/dates';
import type { Task } from '../lib/types';
import { Icon } from './icons';
import { PageHead } from './ui';

const PPM = 1.15; // pixels per minute

const mins = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

interface Block {
  t: Task;
  start: number;
  end: number;
  lane: number;
  lanes: number;
}

/** Lay out overlapping tasks side by side. */
function layout(list: Task[]): Block[] {
  const items = list
    .filter((t) => t.time)
    .map((t) => ({ t, start: mins(t.time), end: mins(t.time) + Math.max(t.dur || 30, 30), lane: 0, lanes: 1 }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  let cluster: Block[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const n = cluster.reduce((m, b) => Math.max(m, b.lane + 1), 1);
    cluster.forEach((b) => (b.lanes = n));
    cluster = [];
  };
  for (const b of items) {
    if (cluster.length && b.start >= clusterEnd) flush();
    const used = new Set(cluster.filter((c) => c.end > b.start).map((c) => c.lane));
    let lane = 0;
    while (used.has(lane)) lane++;
    b.lane = lane;
    cluster.push(b);
    clusterEnd = Math.max(clusterEnd, b.end);
  }
  flush();
  return items;
}

export function Timetable() {
  const { state, filter, newTask, editTask, toggleTask } = useApp();
  const t0 = today();
  const [day, setDay] = useState(t0);
  const weekStart = addDays(day, -((parse(day).getDay() + 6) % 7)); // Monday
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const all = useMemo(() => state.tasks.filter((t) => filter === 'all' || t.exam === filter), [state.tasks, filter]);
  const list = all.filter((t) => t.date === day);
  const blocks = layout(list);
  const anytime = list.filter((t) => !t.time);

  const firstH = Math.min(6, ...blocks.map((b) => Math.floor(b.start / 60)));
  const lastH = Math.max(22, ...blocks.map((b) => Math.ceil(b.end / 60)));
  const hours = Array.from({ length: lastH - firstH + 1 }, (_, i) => firstH + i);
  const height = (lastH - firstH) * 60 * PPM;
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const showNow = day === t0 && nowMin >= firstH * 60 && nowMin <= lastH * 60;
  const total = list.reduce((n, t) => n + t.dur, 0);

  return (
    <div className="timetable">
      <PageHead title="Timetable" sub={`${dayFull(day)} · ${list.length} ${list.length === 1 ? 'task' : 'tasks'}${total ? ` · ${fmtDur(total)} planned` : ''}`}>
        <button type="button" className="ghost small" onClick={() => setDay(t0)} disabled={day === t0}>Today</button>
        <button type="button" className="primary fit" onClick={() => newTask({ date: day })}><Icon n="plus" size={18} /> Add</button>
      </PageHead>

      <div className="weekstrip">
        <button type="button" className="ghost icon" aria-label="Previous week" onClick={() => setDay(addDays(day, -7))}><Icon n="back" size={18} /></button>
        <div className="days" role="tablist">
          {week.map((d) => {
            const n = all.filter((t) => t.date === d).length;
            const dn = all.filter((t) => t.date === d && t.done).length;
            return (
              <button key={d} type="button" role="tab" aria-selected={d === day} className={`dcell${d === t0 ? ' today' : ''}`} onClick={() => setDay(d)}>
                <span>{parse(d).toLocaleDateString('en-IN', { weekday: 'short' })}</span>
                <b>{parse(d).getDate()}</b>
                <i className="dots" aria-hidden="true">{n > 0 ? (dn === n ? 'done' : `${n}`) : ''}</i>
              </button>
            );
          })}
        </div>
        <button type="button" className="ghost icon" aria-label="Next week" onClick={() => setDay(addDays(day, 7))}><Icon n="chevron" size={18} /></button>
      </div>

      {anytime.length > 0 && (
        <section className="anytime">
          <h3>No time set</h3>
          <ul className="tasks">
            {anytime.map((t) => (
              <li key={t.id} className={`tt-any ${t.exam}${t.done ? ' done' : ''}`}>
                <button type="button" className="tick" aria-label={t.done ? 'Mark not done' : 'Mark done'} aria-pressed={t.done} onClick={() => toggleTask(t)} />
                <button type="button" className="minibody" onClick={() => editTask(t.id)}>
                  <span className="mt">{t.topic || t.subject}</span>
                  <span className="ms">{EXAMS[t.exam].short} · {t.subject}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid" style={{ height }}>
        {hours.slice(0, -1).map((h) => (
          <button
            key={h} type="button" className="slot" style={{ top: (h - firstH) * 60 * PPM, height: 60 * PPM }}
            aria-label={`Add a task at ${fmtTime(`${String(h).padStart(2, '0')}:00`)}`}
            onClick={() => newTask({ date: day, time: `${String(h).padStart(2, '0')}:00` })}
          >
            <span className="hl">{fmtTime(`${String(h).padStart(2, '0')}:00`)}</span>
          </button>
        ))}
        <span className="hl last" style={{ top: height }}>{fmtTime(`${String(lastH).padStart(2, '0')}:00`)}</span>
        {blocks.map((b) => (
          <button
            key={b.t.id} type="button"
            className={`blk ${b.t.exam}${b.t.done ? ' done' : ''}`}
            style={{
              top: (b.start - firstH * 60) * PPM,
              height: Math.max(24, (b.end - b.start) * PPM - 3),
              left: `calc(58px + (100% - 62px) * ${b.lane / b.lanes})`,
              width: `calc((100% - 62px) / ${b.lanes} - 4px)`
            }}
            onClick={() => editTask(b.t.id)}
          >
            <b>{b.t.topic || b.t.subject}</b>
            <span>{fmtTime(b.t.time)} · {EXAMS[b.t.exam].short}{b.t.dur ? ` · ${fmtDur(b.t.dur)}` : ''}</span>
          </button>
        ))}
        {showNow && <i className="nowline" style={{ top: (nowMin - firstH * 60) * PPM }} aria-label="Current time" />}
      </div>
      {list.length === 0 && <p className="hint pad">Nothing on {ymd(parse(day)) === t0 ? 'today' : 'this day'} yet. Tap any hour to add a session there.</p>}
    </div>
  );
}
