import { useState } from 'react';
import { EXAMS, TYPES } from '../data/syllabus';
import { dayFull, fmtDur, parse } from '../lib/dates';
import { heatLevel, type AccPoint, type DayBar, type HeatCell, type SubjectRow } from '../lib/stats';
import type { ExamKey, TaskType } from '../lib/types';

export const mm = (m: number) => (m <= 0 ? '0 min' : fmtDur(m));

const longDay = (date: string) =>
  parse(date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });

/* ---------- shared pieces ---------- */

export function TableView({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="tview">
      <summary>View as table</summary>
      <div className="tscroll">
        <table>
          <thead>
            <tr>{head.map((h) => <th key={h}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function Legend({ items }: { items: { label: string; cls: string }[] }) {
  return (
    <ul className="legend2">
      {items.map((i) => (
        <li key={i.label}><i className={`sw ${i.cls}`} />{i.label}</li>
      ))}
    </ul>
  );
}

/* ---------- last 7 days: stacked columns ---------- */

function niceMax(m: number): number {
  const steps = [60, 120, 180, 240, 300, 360, 480, 600, 720, 960];
  return steps.find((s) => s >= m) ?? Math.ceil(m / 240) * 240;
}
const axis = (m: number) => (m === 0 ? '0' : m % 60 === 0 ? `${m / 60} h` : `${Math.round(m / 6) / 10} h`);

export function WeekColumns({ days, filter }: { days: DayBar[]; filter: ExamKey | 'all' }) {
  const [sel, setSel] = useState(days.length - 1);
  const g = (d: DayBar) => (filter === 'rrb' ? 0 : d.gate);
  const r = (d: DayBar) => (filter === 'gate' ? 0 : d.rrb);
  const totals = days.map((d) => g(d) + r(d));
  const max = Math.max(...totals);
  const top = niceMax(max);
  const peak = max > 0 ? totals.indexOf(max) : -1;
  const cur = days[Math.min(sel, days.length - 1)];

  return (
    <div>
      {filter === 'all' && <Legend items={[{ label: 'GATE', cls: 's1' }, { label: 'RRB', cls: 's2' }]} />}
      <div className="plot">
        <div className="inner">
          {[top, top / 2, 0].map((v) => (
            <span key={v} className="gl" style={{ bottom: `${(v / top) * 100}%` }}>
              <em>{axis(v)}</em>
            </span>
          ))}
        </div>
        <div className="cols">
          {days.map((day, i) => {
            const gm = g(day);
            const rm = r(day);
            const tot = gm + rm;
            return (
              <button
                key={day.date}
                type="button"
                className="col"
                aria-pressed={i === sel}
                aria-label={`${dayFull(day.date)}: ${mm(tot)}`}
                onClick={() => setSel(i)}
                onMouseEnter={() => setSel(i)}
                onFocus={() => setSel(i)}
              >
                <span className="area">
                  {gm > 0 && <i className={`bseg s1${rm === 0 ? ' cap' : ''}`} style={{ height: `${(gm / top) * 100}%` }} />}
                  {rm > 0 && <i className="bseg s2 cap" style={{ height: `${(rm / top) * 100}%` }} />}
                  {i === peak && <b className="peak">{(tot / 60).toFixed(1)} h</b>}
                </span>
                <span className="xl">{day.isToday ? 'Today' : day.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="readout" aria-live="polite">
        <strong>{longDay(cur.date)}</strong>
        {filter !== 'rrb' && <> · GATE {mm(g(cur))}</>}
        {filter !== 'gate' && <> · RRB {mm(r(cur))}</>}
        {filter === 'all' && <> · Total {mm(g(cur) + r(cur))}</>}
      </p>
      <TableView
        head={['Day', ...(filter !== 'rrb' ? ['GATE'] : []), ...(filter !== 'gate' ? ['RRB'] : [])]}
        rows={days.map((d) => [
          dayFull(d.date),
          ...(filter !== 'rrb' ? [mm(g(d))] : []),
          ...(filter !== 'gate' ? [mm(r(d))] : [])
        ])}
      />
    </div>
  );
}

/* ---------- 16-week heatmap ---------- */

export function Heatmap({ weeks }: { weeks: HeatCell[][] }) {
  const flat = weeks.flat();
  const lastPast = [...flat].reverse().find((c) => !c.future) ?? null;
  const [active, setActive] = useState<HeatCell | null>(null);
  const shown = active ?? lastPast;

  return (
    <div>
      <div className="heatwrap">
        <div className="dow" aria-hidden="true">
          {['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((d, i) => <span key={i}>{d}</span>)}
        </div>
        <div className="heat" role="group" aria-label="Study minutes per day, last 16 weeks">
          {flat.map((c) =>
            c.future ? (
              <span key={c.date} className="hc fut" />
            ) : (
              <button
                key={c.date}
                type="button"
                tabIndex={-1}
                className={`hc l${heatLevel(c.min)}`}
                aria-label={`${dayFull(c.date)}: ${mm(c.min)}`}
                onClick={() => setActive(c)}
                onMouseEnter={() => setActive(c)}
              />
            )
          )}
        </div>
      </div>
      <div className="heatfoot">
        <p className="readout" aria-live="polite">
          {shown && (
            <>
              <strong>{longDay(shown.date)}</strong> · {shown.min > 0 ? mm(shown.min) : 'No study logged'}
            </>
          )}
        </p>
        <div className="scale" aria-hidden="true">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((l) => <i key={l} className={`hc l${l}`} />)}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}

/* ---------- time by subject ---------- */

export function RankedBars({ rows }: { rows: SubjectRow[] }) {
  const max = Math.max(...rows.map((r) => r.min), 1);
  return (
    <>
      <ul className="rank">
        {rows.map((r) => (
          <li key={r.key}>
            <div className="rname">
              <span className="xtag">{EXAMS[r.exam].short}</span>
              {r.label}
            </div>
            <span className="rval">{mm(r.min)}</span>
            <div className="rtrack">
              <i className={`rbar ${r.exam === 'gate' ? 's1' : 's2'}`} style={{ width: `${(r.min / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <Legend items={[{ label: 'GATE', cls: 's1' }, { label: 'RRB', cls: 's2' }]} />
      <TableView head={['Exam', 'Subject', 'Time']} rows={rows.map((r) => [EXAMS[r.exam].short, r.label, mm(r.min)])} />
    </>
  );
}

/* ---------- activity mix ---------- */

const ACT_CLASS: Record<TaskType, string> = { study: 's3', revise: 's4', practice: 's5', pyq: 's6', mock: 's7' };

export function ActivityMix({ mins }: { mins: Record<TaskType, number> }) {
  const types = Object.keys(TYPES) as TaskType[];
  const total = types.reduce((n, t) => n + mins[t], 0);
  return (
    <div>
      <div className="segbar" role="img" aria-label={types.map((t) => `${TYPES[t]} ${mm(mins[t])}`).join(', ')}>
        {types.filter((t) => mins[t] > 0).map((t) => (
          <i key={t} className={ACT_CLASS[t]} style={{ flexGrow: mins[t] }} title={`${TYPES[t]}: ${mm(mins[t])}`} />
        ))}
      </div>
      <ul className="alegend">
        {types.map((t) => (
          <li key={t}>
            <i className={`sw ${ACT_CLASS[t]}`} />
            <span className="an">{TYPES[t]}</span>
            <span className="av">{mm(mins[t])}{total ? ` · ${Math.round((mins[t] / total) * 100)}%` : ''}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- accuracy over time ---------- */

export function AccuracyChart({ points }: { points: AccPoint[] }) {
  const [sel, setSel] = useState<string | null>(null);
  const active = points.find((p) => p.id === sel) ?? points[points.length - 1];

  const days = points.map((p) => parse(p.date).getTime() / 86400000);
  const lo = Math.min(...days);
  const span = Math.max(...days) - lo;
  const X0 = 6;
  const X1 = 86;
  const xs = days.map((d) => (span === 0 ? (X0 + X1) / 2 : X0 + ((d - lo) / span) * (X1 - X0)));

  const series = (['gate', 'rrb'] as const)
    .map((k) => ({ k, pts: points.map((p, i) => ({ p, x: xs[i] })).filter((o) => o.p.exam === k) }))
    .filter((s) => s.pts.length > 0);
  const cls = (k: ExamKey) => (k === 'gate' ? 's1' : 's2');
  const lastY = series.map((s) => s.pts[s.pts.length - 1].p.acc);
  const showEnds = series.length === 1 || Math.abs(lastY[0] - lastY[1]) > 12;

  return (
    <div>
      {series.length > 1 && <Legend items={[{ label: 'GATE', cls: 's1' }, { label: 'RRB', cls: 's2' }]} />}
      <div className="plot2">
        <div className="yl" aria-hidden="true">
          {[100, 50, 0].map((v) => <span key={v} style={{ bottom: `${v}%` }}>{v}%</span>)}
        </div>
        <div className="area2">
          {[0, 50, 100].map((v) => <i key={v} className="gl2" style={{ bottom: `${v}%` }} />)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="lines" aria-hidden="true">
            {series.map((s) =>
              s.pts.length > 1 ? (
                <polyline
                  key={s.k}
                  className={`ln ${cls(s.k)}`}
                  points={s.pts.map((o) => `${o.x},${100 - o.p.acc}`).join(' ')}
                  fill="none"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null
            )}
          </svg>
          {series.flatMap((s) =>
            s.pts.map((o) => (
              <button
                key={o.p.id}
                type="button"
                className={`pt ${cls(s.k)}${active.id === o.p.id ? ' on' : ''}`}
                style={{ left: `${o.x}%`, bottom: `${o.p.acc}%` }}
                aria-label={`${EXAMS[o.p.exam].short} ${o.p.acc}% on ${dayFull(o.p.date)}`}
                onClick={() => setSel(o.p.id)}
                onMouseEnter={() => setSel(o.p.id)}
                onFocus={() => setSel(o.p.id)}
              />
            ))
          )}
          {showEnds &&
            series.map((s) => {
              const o = s.pts[s.pts.length - 1];
              return (
                <span key={s.k} className="endl" style={{ left: `${o.x}%`, bottom: `${o.p.acc}%` }}>
                  {o.p.acc}%
                </span>
              );
            })}
        </div>
      </div>
      <div className="xl2" aria-hidden="true">
        <span>{dayFull(points[0].date)}</span>
        {points.length > 1 && <span>{dayFull(points[points.length - 1].date)}</span>}
      </div>
      <p className="readout" aria-live="polite">
        <strong>{active.acc}%</strong> · {EXAMS[active.exam].short} · {active.topic || active.subject} · {TYPES[active.type]}
        {active.questions > 0 && <> · {active.questions} questions</>} · {dayFull(active.date)}
      </p>
      <TableView
        head={['Date', 'Exam', 'Topic', 'Activity', 'Questions', 'Accuracy']}
        rows={points.map((p) => [dayFull(p.date), EXAMS[p.exam].short, p.topic || p.subject, TYPES[p.type], p.questions || '-', `${p.acc}%`])}
      />
    </div>
  );
}

/* ---------- plain horizontal bars (value shown as text beside the label) ---------- */

export interface BarRow {
  label: string;
  value: number; // bar length, 0..max
  text: string;
  cls?: 's1' | 's2' | 's3' | 's4' | 's5' | 's6' | 's7';
  tag?: string;
}

export function Bars({ rows, max }: { rows: BarRow[]; max?: number }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="rank">
      {rows.map((r) => (
        <li key={r.label}>
          <span className="rname">{r.label}{r.tag && <em className="xtag">{r.tag}</em>}</span>
          <span className="rval">{r.text}</span>
          <span className="rtrack"><i className={`rbar ${r.cls ?? 's1'}`} style={{ width: `${Math.max(1, (r.value / top) * 100)}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}
