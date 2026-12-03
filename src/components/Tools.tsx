import { useMemo, useState } from 'react';
import { EXAMS, findSubject } from '../data/syllabus';
import { useApp } from '../lib/ctx';
import { addDays, dayFull, fmtDur, parse, today } from '../lib/dates';
import { topicTotals } from '../lib/store';
import { pace } from '../lib/stats';
import type { ExamKey } from '../lib/types';
import { Icon, type IconName } from './icons';
import { PageHead } from './ui';

type Tool = 'focus' | 'score' | 'pace' | 'revise' | 'time';
const TOOLS: { k: Tool; label: string; icon: IconName; blurb: string }[] = [
  { k: 'focus', label: 'Quick focus', icon: 'timer', blurb: 'Start a timed session right now' },
  { k: 'score', label: 'Score calculator', icon: 'calc', blurb: 'Marks with negative marking' },
  { k: 'pace', label: 'Pace planner', icon: 'target', blurb: 'Can you finish the syllabus in time?' },
  { k: 'revise', label: 'Revision planner', icon: 'repeat', blurb: 'Schedule day 1, 7 and 21 reviews' },
  { k: 'time', label: 'Time per question', icon: 'clock', blurb: 'Pace a test section' }
];

const n = (s: string) => (s.trim() === '' || Number.isNaN(Number(s)) ? 0 : Number(s));
const r2 = (x: number) => Math.round(x * 100) / 100;

function ExamSubject({ exam, subject, onExam, onSubject, topic, onTopic }: { exam: ExamKey; subject: string; onExam: (e: ExamKey) => void; onSubject: (s: string) => void; topic?: string; onTopic?: (t: string) => void }) {
  const topics = findSubject(exam, subject)?.topics ?? [];
  return (
    <>
      <div className="seg wide" role="group" aria-label="Exam">
        {(['gate', 'rrb'] as const).map((k) => (
          <button key={k} type="button" aria-pressed={exam === k} onClick={() => { onExam(k); onSubject(EXAMS[k].subjects[0].name); onTopic?.(''); }}>{EXAMS[k].short}</button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="tl-sub">Subject</label>
        <select id="tl-sub" value={subject} onChange={(e) => { onSubject(e.target.value); onTopic?.(''); }}>
          {EXAMS[exam].subjects.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
        </select>
      </div>
      {onTopic && (
        <div className="field">
          <label htmlFor="tl-top">Topic</label>
          <select id="tl-top" value={topic} onChange={(e) => onTopic(e.target.value)}>
            <option value="">Whole subject</option>
            {topics.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      )}
    </>
  );
}

function QuickFocus() {
  const { quickFocus, filter } = useApp();
  const [exam, setExam] = useState<ExamKey>(filter === 'rrb' ? 'rrb' : 'gate');
  const [subject, setSubject] = useState(EXAMS[exam].subjects[0].name);
  const [topic, setTopic] = useState('');
  const [min, setMin] = useState(25);
  return (
    <div className="toolbody">
      <ExamSubject exam={exam} subject={subject} onExam={setExam} onSubject={setSubject} topic={topic} onTopic={setTopic} />
      <div className="field">
        <label>Length</label>
        <div className="quick big">
          {[15, 25, 45, 60, 90, 120].map((m) => (
            <button key={m} type="button" className={min === m ? 'on' : ''} aria-pressed={min === m} onClick={() => setMin(m)}>{m} min</button>
          ))}
        </div>
      </div>
      <p className="hint">It is saved as a finished study session when the timer completes, so it counts towards your goal, streak and charts.</p>
      <button type="button" className="primary" onClick={() => quickFocus(exam, subject, topic, min)}><Icon n="bolt" size={18} /> Start {min} minute session</button>
    </div>
  );
}

interface Group { label: string; marks: string; neg: string; ok: string; bad: string }
const PRESETS: Record<string, Group[]> = {
  GATE: [
    { label: '1-mark MCQ', marks: '1', neg: '0.33', ok: '', bad: '' },
    { label: '2-mark MCQ', marks: '2', neg: '0.67', ok: '', bad: '' },
    { label: 'NAT (no negative)', marks: '1', neg: '0', ok: '', bad: '' }
  ],
  'RRB 100 Q': [{ label: 'All questions', marks: '1', neg: '0.33', ok: '', bad: '' }]
};

function Score() {
  const [groups, setGroups] = useState<Group[]>(PRESETS.GATE);
  const set = (i: number, k: keyof Group, v: string) => setGroups((g) => g.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const score = groups.reduce((s, g) => s + n(g.ok) * n(g.marks) - n(g.bad) * n(g.neg), 0);
  const right = groups.reduce((s, g) => s + n(g.ok), 0);
  const wrong = groups.reduce((s, g) => s + n(g.bad), 0);
  const lost = groups.reduce((s, g) => s + n(g.bad) * n(g.neg), 0);
  return (
    <div className="toolbody">
      <div className="quick">
        {Object.keys(PRESETS).map((p) => <button key={p} type="button" onClick={() => setGroups(PRESETS[p])}>{p}</button>)}
      </div>
      <div className="calc">
        <div className="calchead"><span>Group</span><span>Marks</span><span>Penalty</span><span>Right</span><span>Wrong</span></div>
        {groups.map((g, i) => (
          <div key={i} className="calcrow">
            <input aria-label="Group name" value={g.label} onChange={(e) => set(i, 'label', e.target.value)} />
            <input aria-label={`${g.label} marks each`} inputMode="decimal" value={g.marks} onChange={(e) => set(i, 'marks', e.target.value)} />
            <input aria-label={`${g.label} penalty per wrong`} inputMode="decimal" value={g.neg} onChange={(e) => set(i, 'neg', e.target.value)} />
            <input aria-label={`${g.label} right`} inputMode="numeric" value={g.ok} onChange={(e) => set(i, 'ok', e.target.value)} placeholder="0" />
            <input aria-label={`${g.label} wrong`} inputMode="numeric" value={g.bad} onChange={(e) => set(i, 'bad', e.target.value)} placeholder="0" />
          </div>
        ))}
      </div>
      <button type="button" className="ghost small" onClick={() => setGroups((g) => [...g, { label: `Group ${g.length + 1}`, marks: '1', neg: '0', ok: '', bad: '' }])}><Icon n="plus" size={16} /> Add group</button>
      <div className="result">
        <div><span>Net score</span><b>{r2(score)}</b></div>
        <div><span>Lost to negatives</span><b>{r2(lost)}</b></div>
        <div><span>Accuracy</span><b>{right + wrong ? `${Math.round((right / (right + wrong)) * 100)}%` : 'n/a'}</b></div>
      </div>
      <p className="hint">Penalty is the marks lost per wrong answer. GATE takes one third of the marks on 1-mark MCQs and two thirds on 2-mark MCQs. RRB takes one third of a mark. Check your notification for the exact scheme.</p>
    </div>
  );
}

function Pace() {
  const { state, dispatch } = useApp();
  const [exam, setExam] = useState<ExamKey>('gate');
  const [daysPerWeek, setDays] = useState('6');
  const [hours, setHours] = useState(String(Math.max(1, Math.round(state.settings.goalMin / 60))));
  const [perTopic, setPerTopic] = useState('3');
  const date = state.examDates[exam];
  const totals = topicTotals(state.tasks, exam);
  const p = pace(state.tasks, exam, date, totals);
  const need = totals.total - totals.done;
  const days = date ? Math.max(0, Math.round((parse(date).getTime() - parse(today()).getTime()) / 86400000)) : 0;
  const avail = days * (Math.min(7, n(daysPerWeek)) / 7) * n(hours);
  const required = need * n(perTopic);
  const ratio = required > 0 ? avail / required : 1;
  const finish = p.perWeekNow > 0 ? addDays(today(), Math.ceil((need / p.perWeekNow) * 7)) : '';
  return (
    <div className="toolbody">
      <div className="seg wide" role="group" aria-label="Exam">
        {(['gate', 'rrb'] as const).map((k) => <button key={k} type="button" aria-pressed={exam === k} onClick={() => setExam(k)}>{EXAMS[k].short}</button>)}
      </div>
      <div className="field">
        <label htmlFor="pc-date">Exam date</label>
        <input id="pc-date" type="date" value={date} onChange={(e) => dispatch({ type: 'examDate', exam, date: e.target.value })} />
      </div>
      <div className="row3">
        <div className="field"><label htmlFor="pc-d">Study days / week</label><input id="pc-d" inputMode="numeric" value={daysPerWeek} onChange={(e) => setDays(e.target.value)} /></div>
        <div className="field"><label htmlFor="pc-h">Hours / day</label><input id="pc-h" inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} /></div>
        <div className="field"><label htmlFor="pc-t">Hours / topic</label><input id="pc-t" inputMode="decimal" value={perTopic} onChange={(e) => setPerTopic(e.target.value)} /></div>
      </div>
      {!date ? <p className="hint">Set the exam date to see whether your plan fits.</p> : days === 0 ? <p className="hint">The exam date has passed or is today.</p> : (
        <>
          <div className="result">
            <div><span>Topics left</span><b>{need}</b></div>
            <div><span>Days left</span><b>{days}</b></div>
            <div><span>Need per week</span><b>{p.perWeekNeeded ?? 'n/a'}</b></div>
            <div><span>Your pace now</span><b>{p.perWeekNow}</b></div>
          </div>
          <div className={`verdict ${ratio >= 1 ? 'ok' : 'bad'}`}>
            <div className="meter thin" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(ratio * 100))}><i style={{ width: `${Math.min(100, ratio * 100)}%` }} /></div>
            <p>
              {ratio >= 1
                ? `On this plan you have ${fmtDur(Math.round(avail * 60))} available for ${fmtDur(Math.round(required * 60))} of first-pass study. There is room for revision.`
                : `You have ${fmtDur(Math.round(avail * 60))} available but need ${fmtDur(Math.round(required * 60))}. Add study days or hours, or trim hours per topic.`}
            </p>
            {finish && <p className="hint">At your pace of the last 2 weeks you would finish the syllabus around {dayFull(finish)}{finish > date ? ', which is after your exam' : ''}.</p>}
          </div>
        </>
      )}
    </div>
  );
}

function Revise() {
  const { planRevisions, filter } = useApp();
  const [exam, setExam] = useState<ExamKey>(filter === 'rrb' ? 'rrb' : 'gate');
  const [subject, setSubject] = useState(EXAMS[exam].subjects[0].name);
  const [topic, setTopic] = useState('');
  const [from, setFrom] = useState(today());
  const dates = useMemo(() => [1, 7, 21].map((d) => addDays(from, d)), [from]);
  return (
    <div className="toolbody">
      <ExamSubject exam={exam} subject={subject} onExam={setExam} onSubject={setSubject} topic={topic} onTopic={setTopic} />
      <div className="field"><label htmlFor="rv-date">Studied on</label><input id="rv-date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
      <ul className="plain">{dates.map((d, i) => <li key={d}><b>Day {[1, 7, 21][i]}</b> {dayFull(d)}, 30 minute revision</li>)}</ul>
      <p className="hint">Reviewing a topic a day, a week and three weeks after you learn it is what moves it into long-term memory.</p>
      <button type="button" className="primary" onClick={() => planRevisions(exam, subject, topic, from)}><Icon n="repeat" size={18} /> Add 3 revision tasks</button>
    </div>
  );
}

function TimePerQ() {
  const [q, setQ] = useState('65');
  const [m, setM] = useState('180');
  const [reserve, setReserve] = useState('15');
  const usable = Math.max(0, n(m) - n(reserve));
  const per = n(q) > 0 ? (usable * 60) / n(q) : 0;
  return (
    <div className="toolbody">
      <div className="row3">
        <div className="field"><label htmlFor="tq-q">Questions</label><input id="tq-q" inputMode="numeric" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="field"><label htmlFor="tq-m">Minutes</label><input id="tq-m" inputMode="numeric" value={m} onChange={(e) => setM(e.target.value)} /></div>
        <div className="field"><label htmlFor="tq-r">Review buffer</label><input id="tq-r" inputMode="numeric" value={reserve} onChange={(e) => setReserve(e.target.value)} /></div>
      </div>
      <div className="quick">
        <button type="button" onClick={() => { setQ('65'); setM('180'); setReserve('15'); }}>GATE paper</button>
        <button type="button" onClick={() => { setQ('100'); setM('90'); setReserve('10'); }}>RRB CBT</button>
      </div>
      <div className="result">
        <div><span>Per question</span><b>{per ? `${Math.floor(per / 60)}:${String(Math.round(per % 60)).padStart(2, '0')}` : 'n/a'}</b></div>
        <div><span>Seconds</span><b>{Math.round(per)}</b></div>
        <div><span>Questions / hour</span><b>{usable ? Math.round((n(q) / usable) * 60) : 'n/a'}</b></div>
      </div>
      <p className="hint">If a question has taken more than twice this, mark it and move on. Come back in the review buffer.</p>
    </div>
  );
}

export function Tools() {
  const [tool, setTool] = useState<Tool | null>(null);
  const cur = TOOLS.find((t) => t.k === tool);
  return (
    <div>
      <PageHead title="Tools" sub="Small helpers you will use every day." />
      <div className="toolgrid" role="tablist" aria-label="Tools">
        {TOOLS.map((t) => (
          <button key={t.k} type="button" role="tab" aria-selected={tool === t.k} className="toolcard" onClick={() => setTool(tool === t.k ? null : t.k)}>
            <span className="revico"><Icon n={t.icon} size={20} /></span>
            <b>{t.label}</b>
            <span>{t.blurb}</span>
          </button>
        ))}
      </div>
      {cur && (
        <section className="card toolpanel" role="tabpanel" aria-label={cur.label}>
          <header><h3>{cur.label}</h3></header>
          {tool === 'focus' && <QuickFocus />}
          {tool === 'score' && <Score />}
          {tool === 'pace' && <Pace />}
          {tool === 'revise' && <Revise />}
          {tool === 'time' && <TimePerQ />}
        </section>
      )}
    </div>
  );
}
