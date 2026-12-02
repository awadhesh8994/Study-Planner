import { useMemo, useState } from 'react';
import { fmtDur, fmtH } from '../lib/dates';
import {
  accuracyPoints, activityMinutes, demoTasks, heatWeeks, lastDays, minutesToday, subjectMinutes, summary
} from '../lib/stats';
import type { ExamKey, Task } from '../lib/types';
import { AccuracyChart, ActivityMix, Heatmap, RankedBars, WeekColumns, mm } from './charts';

interface Props {
  tasks: Task[];
  filter: ExamKey | 'all';
  goalMin: number;
}

function Card({ title, sub, wide, children }: { title: string; sub?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <section className={`card${wide ? ' wide' : ''}`}>
      <header>
        <h3>{title}</h3>
        {sub && <p>{sub}</p>}
      </header>
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="chartempty">{children}</p>;

export function Insights({ tasks, filter, goalMin }: Props) {
  const [demo, setDemo] = useState(false);
  const source = useMemo(() => (demo ? demoTasks() : tasks), [demo, tasks]);
  const scoped = useMemo(() => source.filter((t) => filter === 'all' || t.exam === filter), [source, filter]);

  const sum = useMemo(() => summary(scoped), [scoped]);
  const days = useMemo(() => lastDays(scoped), [scoped]);
  const weeks = useMemo(() => heatWeeks(scoped), [scoped]);
  const subjects = useMemo(() => subjectMinutes(scoped), [scoped]);
  const acts = useMemo(() => activityMinutes(scoped), [scoped]);
  const acc = useMemo(() => accuracyPoints(scoped), [scoped]);
  const todayMin = useMemo(() => minutesToday(source), [source]);

  const hasData = sum.sessions > 0;
  const goalPct = Math.min(100, (todayMin / goalMin) * 100);

  return (
    <div className="insights">
      <div className="inshead">
        {demo ? (
          <p className="demo">Showing sample data. Your own tasks are not affected.</p>
        ) : (
          <p className="hint">{hasData ? 'Built from the tasks you have finished.' : 'Finish a task and these charts fill in.'}</p>
        )}
        <button type="button" className="ghost small" onClick={() => setDemo((d) => !d)}>
          {demo ? 'Back to my data' : 'Preview with sample data'}
        </button>
      </div>

      <div className="tiles">
        <div className="tile"><span className="tl">Time studied</span><b>{fmtH(sum.totalMin)}</b><span className="ts">{sum.sessions} finished {sum.sessions === 1 ? 'task' : 'tasks'}</span></div>
        <div className="tile"><span className="tl">This week</span><b>{sum.weekDone} of {sum.weekDue}</b><span className="ts">tasks finished, last 7 days</span></div>
        <div className="tile"><span className="tl">Streak</span><b>{sum.streak} {sum.streak === 1 ? 'day' : 'days'}</b><span className="ts">Best {sum.bestStreak}</span></div>
        <div className="tile">
          <span className="tl">Practice accuracy</span>
          <b>{sum.avgAccuracy === null ? 'None yet' : `${sum.avgAccuracy}%`}</b>
          <span className="ts">{sum.avgAccuracy === null ? 'Log a result after practice' : `${sum.questions} questions logged`}</span>
        </div>
      </div>

      <div className="charts">
        <Card title="Today's goal" sub={`${fmtDur(goalMin)} a day. Change it in Settings.`} wide>
          <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={goalMin} aria-valuenow={Math.min(todayMin, goalMin)} aria-label="Today's study goal">
            <i style={{ width: `${goalPct}%` }} />
          </div>
          <p className="readout">
            <strong>{mm(todayMin)}</strong> of {fmtDur(goalMin)} ·{' '}
            {todayMin >= goalMin ? 'Goal reached' : `${fmtDur(goalMin - todayMin)} to go`}
          </p>
        </Card>

        <Card title="Study time, last 7 days" sub="Hours from finished tasks">
          {hasData ? <WeekColumns days={days} filter={filter} /> : <Empty>No finished tasks in the last 7 days.</Empty>}
        </Card>

        <Card title="Consistency, last 16 weeks" sub="Darker means more study that day">
          <Heatmap weeks={weeks} />
        </Card>

        <Card title="Time by subject" sub="Top subjects by time studied">
          {subjects.length ? <RankedBars rows={subjects} /> : <Empty>Subjects appear here once you finish tasks.</Empty>}
        </Card>

        <Card title="Practice accuracy" sub="Score after each practice, previous-year or mock task">
          {acc.length ? <AccuracyChart points={acc} /> : <Empty>Finish a practice, previous-year or mock task and log the result to see your trend.</Empty>}
        </Card>

        <Card title="How your time is spent" sub="Study, revision and practice mix" wide>
          {hasData ? <ActivityMix mins={acts} /> : <Empty>Nothing to show yet.</Empty>}
        </Card>
      </div>
    </div>
  );
}
