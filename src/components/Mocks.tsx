import { useMemo, useState } from 'react';
import { EXAMS } from '../data/syllabus';
import { useApp } from '../lib/ctx';
import { dayFull, fmtDur, today, uid } from '../lib/dates';
import type { AccPoint } from '../lib/stats';
import type { ExamKey, Mock, MockSection } from '../lib/types';
import { AccuracyChart, Bars } from './charts';
import { ErrorForm } from './Errors';
import { Icon } from './icons';
import { Empty, ExamPills, PageHead, Sheet, Stat } from './ui';

const pct = (m: Pick<Mock, 'score' | 'max'>) => (m.max > 0 ? Math.max(0, Math.min(100, Math.round((m.score / m.max) * 1000) / 10)) : 0);
const num = (s: string) => (s.trim() === '' || Number.isNaN(Number(s)) ? undefined : Number(s));
const PRESET: Record<ExamKey, { max: number; sections: string[] }> = {
  gate: { max: 100, sections: ['General Aptitude', 'Engineering Mathematics', 'Core CS'] },
  rrb: { max: 100, sections: ['Maths and Reasoning', 'General Awareness', 'Station Master subjects'] }
};

interface Form {
  id?: string;
  exam: ExamKey;
  name: string;
  date: string;
  score: string;
  max: string;
  attempted: string;
  correct: string;
  wrong: string;
  minutes: string;
  rank: string;
  note: string;
  sections: { name: string; score: string; max: string }[];
}

const blank = (exam: ExamKey): Form => ({
  exam, name: '', date: today(), score: '', max: String(PRESET[exam].max), attempted: '', correct: '', wrong: '', minutes: '', rank: '', note: '', sections: []
});

function MockForm({ initial, onSave, onClose }: { initial: Form; onSave: (m: Mock) => void; onClose: () => void }) {
  const [f, setF] = useState(initial);
  const [err, setErr] = useState('');
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const score = num(f.score);
    const max = num(f.max);
    if (!f.name.trim()) return setErr('Give the test a name, like "Testbook full mock 4".');
    if (score === undefined) return setErr('Enter your score.');
    if (max === undefined || max <= 0) return setErr('Enter the maximum marks.');
    if (score > max) return setErr('Score cannot be higher than the maximum marks.');
    const sections: MockSection[] = f.sections
      .filter((s) => s.name.trim() && num(s.score) !== undefined && (num(s.max) ?? 0) > 0)
      .map((s) => ({ name: s.name.trim(), score: num(s.score) as number, max: num(s.max) as number }));
    onSave({
      id: f.id ?? uid(), exam: f.exam, name: f.name.trim(), date: f.date, score, max, sections, note: f.note.trim(),
      attempted: num(f.attempted), correct: num(f.correct), wrong: num(f.wrong), minutes: num(f.minutes), rank: f.rank.trim() || undefined
    });
  }

  return (
    <Sheet title={f.id ? 'Edit mock test' : 'Log a mock test'} onClose={onClose}>
      <form className="form flush" onSubmit={submit}>
        <ExamPills value={f.exam} onChange={(v) => setF((p) => ({ ...p, exam: v, max: p.id ? p.max : String(PRESET[v].max) }))} />
        <div className="field"><label htmlFor="mk-name">Test name</label><input id="mk-name" value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Full mock 4, Testbook" /></div>
        <div className="row2">
          <div className="field"><label htmlFor="mk-date">Date</label><input id="mk-date" type="date" value={f.date} onChange={(e) => set('date', e.target.value)} /></div>
          <div className="field"><label htmlFor="mk-min">Time taken (min)</label><input id="mk-min" inputMode="numeric" value={f.minutes} onChange={(e) => set('minutes', e.target.value)} /></div>
        </div>
        <div className="row2">
          <div className="field"><label htmlFor="mk-score">Score</label><input id="mk-score" inputMode="decimal" value={f.score} onChange={(e) => set('score', e.target.value)} /></div>
          <div className="field"><label htmlFor="mk-max">Out of</label><input id="mk-max" inputMode="decimal" value={f.max} onChange={(e) => set('max', e.target.value)} /></div>
        </div>
        <div className="row3">
          <div className="field"><label htmlFor="mk-att">Attempted</label><input id="mk-att" inputMode="numeric" value={f.attempted} onChange={(e) => set('attempted', e.target.value)} /></div>
          <div className="field"><label htmlFor="mk-cor">Correct</label><input id="mk-cor" inputMode="numeric" value={f.correct} onChange={(e) => set('correct', e.target.value)} /></div>
          <div className="field"><label htmlFor="mk-wr">Wrong</label><input id="mk-wr" inputMode="numeric" value={f.wrong} onChange={(e) => set('wrong', e.target.value)} /></div>
        </div>
        <div className="field"><label htmlFor="mk-rank">Rank or percentile (optional)</label><input id="mk-rank" value={f.rank} onChange={(e) => set('rank', e.target.value)} placeholder="e.g. 412 / 9,800" /></div>

        <div className="secs">
          <div className="sechead">
            <span>Sections (optional)</span>
            <button type="button" className="linkbtn" onClick={() => set('sections', PRESET[f.exam].sections.map((name) => ({ name, score: '', max: '' })))}>Use {EXAMS[f.exam].short} sections</button>
          </div>
          {f.sections.map((s, i) => (
            <div key={i} className="secrow">
              <input aria-label="Section name" value={s.name} placeholder="Section" onChange={(e) => set('sections', f.sections.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <input aria-label="Section score" inputMode="decimal" value={s.score} placeholder="Score" onChange={(e) => set('sections', f.sections.map((x, j) => (j === i ? { ...x, score: e.target.value } : x)))} />
              <input aria-label="Section maximum" inputMode="decimal" value={s.max} placeholder="Max" onChange={(e) => set('sections', f.sections.map((x, j) => (j === i ? { ...x, max: e.target.value } : x)))} />
              <button type="button" className="ghost icon" aria-label="Remove section" onClick={() => set('sections', f.sections.filter((_, j) => j !== i))}><Icon n="x" size={16} /></button>
            </div>
          ))}
          <button type="button" className="ghost small" onClick={() => set('sections', [...f.sections, { name: '', score: '', max: '' }])}><Icon n="plus" size={16} /> Add section</button>
        </div>

        <div className="field"><label htmlFor="mk-note">What went well, what did not</label><textarea id="mk-note" rows={2} value={f.note} onChange={(e) => set('note', e.target.value)} /></div>
        {err && <p className="formerr" role="alert">{err}</p>}
        <div className="actions"><button type="submit" className="primary">Save test</button><button type="button" className="ghost" onClick={onClose}>Cancel</button></div>
      </form>
    </Sheet>
  );
}

export function Mocks() {
  const { state, dispatch, filter, toast, drop } = useApp();
  const [form, setForm] = useState<Form | null>(null);
  const [errFor, setErrFor] = useState<Mock | null>(null);
  const list = useMemo(() => state.mocks.filter((m) => filter === 'all' || m.exam === filter).sort((a, b) => b.date.localeCompare(a.date)), [state.mocks, filter]);
  const asc = [...list].reverse();

  const points: AccPoint[] = asc.map((m) => ({ id: m.id, date: m.date, exam: m.exam, acc: Math.round(pct(m)), questions: m.attempted ?? 0, subject: m.name, topic: m.name, type: 'mock' }));
  const avg = list.length ? Math.round((list.reduce((n, m) => n + pct(m), 0) / list.length) * 10) / 10 : null;
  const best = list.length ? Math.max(...list.map(pct)) : null;
  const delta = list.length >= 2 ? Math.round((pct(list[0]) - pct(list[1])) * 10) / 10 : null;

  const sec = new Map<string, { s: number; m: number; n: number }>();
  for (const m of list) for (const s of m.sections) {
    const o = sec.get(s.name) ?? { s: 0, m: 0, n: 0 };
    sec.set(s.name, { s: o.s + s.score, m: o.m + s.max, n: o.n + 1 });
  }
  const secRows = [...sec.entries()].map(([label, o]) => ({ label, value: o.m ? Math.max(0, (o.s / o.m) * 100) : 0, text: `${Math.round(Math.max(0, (o.s / o.m) * 100))}% · ${o.n} ${o.n === 1 ? 'test' : 'tests'}`, cls: 's1' as const })).sort((a, b) => a.value - b.value);

  function save(m: Mock) {
    dispatch({ type: 'put', coll: 'mocks', item: m });
    setForm(null);
    toast('Mock test saved.');
  }
  function edit(m: Mock) {
    setForm({
      id: m.id, exam: m.exam, name: m.name, date: m.date, score: String(m.score), max: String(m.max), attempted: m.attempted?.toString() ?? '', correct: m.correct?.toString() ?? '',
      wrong: m.wrong?.toString() ?? '', minutes: m.minutes?.toString() ?? '', rank: m.rank ?? '', note: m.note,
      sections: m.sections.map((s) => ({ name: s.name, score: String(s.score), max: String(s.max) }))
    });
  }

  return (
    <div>
      <PageHead title="Mock tests" sub="Log every test. The trend shows whether you are actually improving.">
        <button type="button" className="primary fit" onClick={() => setForm(blank(filter === 'rrb' ? 'rrb' : 'gate'))}><Icon n="plus" size={18} /> Log a test</button>
      </PageHead>

      {list.length === 0 ? (
        <Empty icon="mock" title="No mock tests yet" text="After your next test, log the score here. You will get a trend line, section strengths and a place to note your mistakes." action="Log your first test" onAction={() => setForm(blank(filter === 'rrb' ? 'rrb' : 'gate'))} />
      ) : (
        <div className="stack">
          <div className="tiles">
            <Stat label="Tests logged" value={list.length} />
            <Stat label="Average score" value={`${avg}%`} />
            <Stat label="Best score" value={`${best}%`} />
            <Stat label="Last vs previous" value={delta === null ? 'n/a' : `${delta > 0 ? '+' : ''}${delta} pts`} sub={delta === null ? 'Log another test' : delta >= 0 ? 'Moving up' : 'Dipped'} tone={delta === null ? undefined : delta >= 0 ? 'ok' : 'bad'} />
          </div>
          <div className="charts">
            <section className="card wide">
              <header><h3>Score trend</h3><p>Each dot is a test, as a percentage of its maximum marks</p></header>
              <AccuracyChart points={points} />
            </section>
            {secRows.length > 0 && (
              <section className="card wide">
                <header><h3>Section strength</h3><p>Weakest first. Spend your next revision block on the top one.</p></header>
                <Bars rows={secRows} max={100} />
              </section>
            )}
          </div>
          <ul className="cardlist">
            {list.map((m) => {
              const acc = m.correct !== undefined && m.wrong !== undefined && m.correct + m.wrong > 0 ? Math.round((m.correct / (m.correct + m.wrong)) * 100) : null;
              return (
                <li key={m.id} className="card mockcard">
                  <div className="mockscore" data-exam={m.exam}><b>{pct(m)}%</b><span>{m.score} / {m.max}</span></div>
                  <div className="mockbody">
                    <h3>{m.name}</h3>
                    <div className="meta">
                      <span className={`tag ${m.exam}`}><i className="dot" />{EXAMS[m.exam].short}</span>
                      <span className="tag">{dayFull(m.date)}</span>
                      {m.minutes ? <span className="tag">{fmtDur(m.minutes)}</span> : null}
                      {m.attempted !== undefined && <span className="tag">{m.attempted} attempted</span>}
                      {acc !== null && <span className="tag">{acc}% accurate</span>}
                      {m.rank && <span className="tag">Rank {m.rank}</span>}
                    </div>
                    {m.sections.length > 0 && <p className="note">{m.sections.map((s) => `${s.name} ${s.score}/${s.max}`).join(' · ')}</p>}
                    {m.note && <p className="note">{m.note}</p>}
                    <div className="acts left">
                      <button type="button" onClick={() => setErrFor(m)}><Icon n="bug" size={16} /> Log mistakes</button>
                      <button type="button" onClick={() => edit(m)}>Edit</button>
                      <button type="button" className="del" onClick={() => drop('mocks', m.id, 'Mock test')}>Delete</button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {form && <MockForm initial={form} onSave={save} onClose={() => setForm(null)} />}
      {errFor && <ErrorForm initial={{ exam: errFor.exam, source: errFor.name }} onClose={() => setErrFor(null)} />}
    </div>
  );
}
