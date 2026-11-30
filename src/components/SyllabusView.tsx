import { useState } from 'react';
import { EXAMS, EXAM_KEYS } from '../data/syllabus';
import { coverage, topicTotals } from '../lib/store';
import type { ExamKey, Task } from '../lib/types';

interface Props {
  tasks: Task[];
  filter: ExamKey | 'all';
  onPick: (exam: ExamKey, subject: string, topic: string) => void;
}

export function SyllabusView({ tasks, filter, onPick }: Props) {
  const [open, setOpen] = useState<Record<string, boolean>>({});

  return (
    <div>
      <div className="legend">
        <span className="c"><i />Studied</span>
        <span className="p"><i />Planned</span>
        <span><i />Not planned</span>
        <span>Tap a topic to schedule it.</span>
      </div>
      {EXAM_KEYS.filter((k) => filter === 'all' || filter === k).map((k) => {
        const ex = EXAMS[k];
        const cov = coverage(tasks, k);
        const tt = topicTotals(tasks, k);
        const groups = Array.from(new Set(ex.subjects.map((s) => s.group)));
        return (
          <div key={k}>
            <h3 className="sh">
              <span className={`tag ${k}`}><span className="dot" />{ex.short}</span>
              {ex.name}
              <small>{tt.done} of {tt.total} topics studied</small>
            </h3>
            {groups.map((g) => (
              <div className="sgroup" key={g}>
                <h4>{g}</h4>
                {ex.subjects.filter((s) => s.group === g).map((s) => {
                  const done = s.topics.filter((tp) => cov[`${s.name}|${tp}`]?.done).length;
                  const pct = s.topics.length ? Math.round((done / s.topics.length) * 100) : 0;
                  const key = k + s.name;
                  return (
                    <details key={key} className="subj" open={!!open[key]}
                      onToggle={(e) => setOpen((o) => ({ ...o, [key]: (e.currentTarget as HTMLDetailsElement).open }))}>
                      <summary>
                        <span className="nm">{s.name}</span>
                        <span className="cnt">{s.general ? `${s.topics.length} items` : `${done}/${s.topics.length}`}</span>
                        {!s.general && <div className="bar"><i style={{ width: `${pct}%` }} /></div>}
                      </summary>
                      <div className="chips">
                        {s.topics.map((tp) => {
                          const m = cov[`${s.name}|${tp}`];
                          const cls = `chip${m?.done ? ' covered' : m?.planned ? ' planned' : ''}`;
                          return <button key={tp} type="button" className={cls} onClick={() => onPick(k, s.name, tp)}>{tp}</button>;
                        })}
                      </div>
                    </details>
                  );
                })}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
