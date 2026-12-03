import { EXAMS, EXAM_KEYS } from '../data/syllabus';
import { parse, today } from '../lib/dates';
import { pace } from '../lib/stats';
import { topicTotals } from '../lib/store';
import type { ExamKey, Task } from '../lib/types';

interface Props {
  tasks: Task[];
  examDates: Record<ExamKey, string>;
  onExamDate: (exam: ExamKey, date: string) => void;
}

const R = 34;
const C = 2 * Math.PI * R;

export function ExamCards({ tasks, examDates, onExamDate }: Props) {
  const t0 = today();
  return (
    <section className="exams" aria-label="Exam overview">
      {EXAM_KEYS.map((k) => {
        const ex = EXAMS[k];
        const tt = topicTotals(tasks, k);
        const pct = tt.total ? Math.round((tt.done / tt.total) * 100) : 0;
        const td = tasks.filter((t) => t.exam === k && t.date === t0);
        const dn = td.filter((t) => t.done).length;
        const cd = examDates[k];
        const pc = pace(tasks, k, cd, tt);
        const days = cd ? Math.round((parse(cd).getTime() - parse(t0).getTime()) / 86400000) : null;
        return (
          <article key={k} className="examcard" data-exam={k}>
            <header>
              <div className="ringbox" role="img" aria-label={`${pct}% of ${ex.short} topics studied`}>
                <svg viewBox="0 0 80 80" aria-hidden="true">
                  <circle cx="40" cy="40" r={R} className="rtr" />
                  <circle cx="40" cy="40" r={R} className="rfl" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} transform="rotate(-90 40 40)" />
                </svg>
                <span>{pct}%</span>
              </div>
              <div className="exinfo">
                <h2>{ex.name}</h2>
                <p className="sub">{ex.sub}</p>
              </div>
              {days !== null && (
                <div className="countdown">
                  <b>{days > 0 ? days : days === 0 ? 'Today' : 'Over'}</b>
                  <span>{days > 0 ? (days === 1 ? 'day to go' : 'days to go') : days === 0 ? 'exam day' : 'date passed'}</span>
                </div>
              )}
            </header>
            <label className="examdate">
              <span>Exam date</span>
              <input type="date" value={cd} onChange={(e) => onExamDate(k, e.target.value)} aria-label={`${ex.name} exam date`} />
            </label>
            {pc.perWeekNeeded !== null && (
              <p className={`pacebar ${pc.perWeekNow >= pc.perWeekNeeded ? 'ok' : 'warn'}`}>
                Need <b>{pc.perWeekNeeded}</b> new topics a week · you are at <b>{pc.perWeekNow}</b>
              </p>
            )}
            <div className="stats">
              <span><b>{tt.done} / {tt.total}</b> topics studied</span>
              <span>Today <b>{dn} of {td.length}</b> done</span>
            </div>
          </article>
        );
      })}
    </section>
  );
}
