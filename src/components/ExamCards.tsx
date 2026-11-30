import { EXAMS, EXAM_KEYS } from '../data/syllabus';
import { parse, today } from '../lib/dates';
import { topicTotals } from '../lib/store';
import type { ExamKey, Task } from '../lib/types';

interface Props {
  tasks: Task[];
  examDates: Record<ExamKey, string>;
  onExamDate: (exam: ExamKey, date: string) => void;
}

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
        const days = cd ? Math.round((parse(cd).getTime() - parse(t0).getTime()) / 86400000) : null;
        return (
          <article key={k} className="examcard" data-exam={k}>
            <header>
              <div>
                <h2><span className="dot" />{ex.name}</h2>
                <p className="sub">{ex.sub}</p>
              </div>
              {days !== null && (
                <div className="countdown">
                  <b>{days > 0 ? days : days === 0 ? 'Today' : 'Over'}</b>
                  <span>{days > 0 ? (days === 1 ? 'day to go' : 'days to go') : days === 0 ? 'exam day' : 'date has passed'}</span>
                </div>
              )}
            </header>
            <label className="examdate">
              <span>Exam date</span>
              <input type="date" value={cd} onChange={(e) => onExamDate(k, e.target.value)} aria-label={`${ex.name} exam date`} />
            </label>
            <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${ex.short} syllabus studied`}>
              <i style={{ width: `${pct}%` }} />
            </div>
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
