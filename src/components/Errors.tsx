import { useMemo, useState } from 'react';
import { EXAMS, findSubject } from '../data/syllabus';
import { useApp } from '../lib/ctx';
import { addDays, dayFull, today, uid } from '../lib/dates';
import type { ErrorEntry, ExamKey, Reason } from '../lib/types';
import { Bars } from './charts';
import { Icon } from './icons';
import { Empty, ExamPills, PageHead, Sheet, Stat } from './ui';

export const REASONS: Record<Reason, { label: string; hint: string }> = {
  concept: { label: 'Concept gap', hint: 'I did not understand it' },
  silly: { label: 'Silly mistake', hint: 'I knew it, slipped' },
  time: { label: 'Ran out of time', hint: 'Too slow' },
  guess: { label: 'Guessed', hint: 'Lucky or unlucky' },
  forgot: { label: 'Forgot', hint: 'Formula or fact' }
};
const REASON_CLS: Record<Reason, 's1' | 's2' | 's3' | 's4' | 's5'> = { concept: 's1', silly: 's2', time: 's3', guess: 's4', forgot: 's5' };

export function ErrorForm({ initial, onClose }: { initial: Partial<ErrorEntry>; onClose: () => void }) {
  const { dispatch, toast } = useApp();
  const [e, setE] = useState<ErrorEntry>(() => {
    const exam = initial.exam ?? 'gate';
    return {
      id: uid(), exam, subject: EXAMS[exam].subjects[0].name, topic: '', question: '', reason: 'concept', fix: '', source: '',
      createdAt: Date.now(), revisit: addDays(today(), 3), resolved: false, ...initial
    };
  });
  const [err, setErr] = useState('');
  const set = <K extends keyof ErrorEntry>(k: K, v: ErrorEntry[K]) => setE((p) => ({ ...p, [k]: v }));
  const topics = findSubject(e.exam, e.subject)?.topics ?? [];

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!e.question.trim()) return setErr('Describe the question or what went wrong.');
    dispatch({ type: 'put', coll: 'errors', item: { ...e, question: e.question.trim(), fix: e.fix.trim(), source: e.source.trim() } });
    toast(initial.id ? 'Changes saved.' : `Logged. You will be reminded on ${dayFull(e.revisit)}.`);
    onClose();
  }

  return (
    <Sheet title={initial.id ? 'Edit mistake' : 'Log a mistake'} onClose={onClose}>
      <form className="form flush" onSubmit={submit}>
        <ExamPills value={e.exam} onChange={(v: ExamKey) => setE((p) => ({ ...p, exam: v, subject: EXAMS[v].subjects[0].name, topic: '' }))} />
        <div className="row2">
          <div className="field">
            <label htmlFor="er-sub">Subject</label>
            <select id="er-sub" value={e.subject} onChange={(ev) => setE((p) => ({ ...p, subject: ev.target.value, topic: '' }))}>
              {EXAMS[e.exam].subjects.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="er-top">Topic</label>
            <select id="er-top" value={e.topic} onChange={(ev) => set('topic', ev.target.value)}>
              <option value="">Not specific</option>
              {topics.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>
        <div className="field"><label htmlFor="er-q">The question or what went wrong</label><textarea id="er-q" rows={3} value={e.question} onChange={(ev) => set('question', ev.target.value)} placeholder="e.g. Trains crossing problem, I used relative speed in the wrong direction" /></div>
        <fieldset className="reasons">
          <legend>Why it happened</legend>
          {(Object.keys(REASONS) as Reason[]).map((r) => (
            <label key={r} className="pill">
              <input type="radio" name="reason" checked={e.reason === r} onChange={() => set('reason', r)} />
              <span>{REASONS[r].label}</span>
            </label>
          ))}
        </fieldset>
        <div className="field"><label htmlFor="er-fix">Correct approach or answer</label><textarea id="er-fix" rows={2} value={e.fix} onChange={(ev) => set('fix', ev.target.value)} /></div>
        <div className="row2">
          <div className="field"><label htmlFor="er-src">Source</label><input id="er-src" value={e.source} onChange={(ev) => set('source', ev.target.value)} placeholder="Mock name, book, PYQ year" /></div>
          <div className="field"><label htmlFor="er-rev">Revisit on</label><input id="er-rev" type="date" value={e.revisit} onChange={(ev) => set('revisit', ev.target.value)} /></div>
        </div>
        {err && <p className="formerr" role="alert">{err}</p>}
        <div className="actions"><button type="submit" className="primary">Save</button><button type="button" className="ghost" onClick={onClose}>Cancel</button></div>
      </form>
    </Sheet>
  );
}

type Show = 'open' | 'due' | 'resolved';

export function Errors() {
  const { state, dispatch, filter, toast, drop } = useApp();
  const t0 = today();
  const [show, setShow] = useState<Show>('open');
  const [reason, setReason] = useState<Reason | 'all'>('all');
  const [form, setForm] = useState<Partial<ErrorEntry> | null>(null);

  const base = useMemo(() => state.errors.filter((x) => filter === 'all' || x.exam === filter), [state.errors, filter]);
  const open = base.filter((x) => !x.resolved);
  const due = open.filter((x) => x.revisit <= t0);
  const solved = base.filter((x) => x.resolved);
  const shown = (show === 'open' ? open : show === 'due' ? due : solved)
    .filter((x) => reason === 'all' || x.reason === reason)
    .sort((a, b) => (show === 'resolved' ? b.createdAt - a.createdAt : a.revisit.localeCompare(b.revisit)));

  const byReason = (Object.keys(REASONS) as Reason[])
    .map((r) => ({ r, n: open.filter((x) => x.reason === r).length }))
    .filter((o) => o.n > 0)
    .sort((a, b) => b.n - a.n);
  const bySubject = new Map<string, number>();
  for (const x of open) bySubject.set(x.subject, (bySubject.get(x.subject) ?? 0) + 1);
  const subjRows = [...bySubject.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);

  function resolve(x: ErrorEntry) {
    dispatch({ type: 'put', coll: 'errors', item: { ...x, resolved: true } });
    toast('Marked as solved.', { label: 'Undo', run: () => dispatch({ type: 'put', coll: 'errors', item: x }) });
  }
  function again(x: ErrorEntry) {
    const days = x.revisit < t0 ? 2 : 3;
    dispatch({ type: 'put', coll: 'errors', item: { ...x, revisit: addDays(t0, days) } });
    toast(`Still tricky. Back in ${days} days.`);
  }

  return (
    <div>
      <PageHead title="Error log" sub="Every mistake is a free lesson, once you write it down and come back to it.">
        <button type="button" className="primary fit" onClick={() => setForm({ exam: filter === 'rrb' ? 'rrb' : 'gate' })}><Icon n="plus" size={18} /> Log a mistake</button>
      </PageHead>

      {base.length === 0 ? (
        <Empty icon="bug" title="Your error log is empty" text="Log questions you got wrong in practice or mocks, say why, and write the right approach. They come back here when it is time to revisit." action="Log a mistake" onAction={() => setForm({ exam: filter === 'rrb' ? 'rrb' : 'gate' })} />
      ) : (
        <div className="stack">
          <div className="tiles">
            <Stat label="Open" value={open.length} />
            <Stat label="Due to revisit" value={due.length} tone={due.length ? 'bad' : undefined} sub={due.length ? 'Today or earlier' : 'Nothing due'} />
            <Stat label="Solved" value={solved.length} tone="ok" />
            <Stat label="Top reason" value={byReason[0] ? REASONS[byReason[0].r].label : 'n/a'} sub={byReason[0] ? `${byReason[0].n} open` : ''} />
          </div>

          {open.length > 0 && (
            <div className="charts">
              <section className="card">
                <header><h3>Why you lose marks</h3><p>Open mistakes by reason</p></header>
                <Bars rows={byReason.map((o) => ({ label: REASONS[o.r].label, value: o.n, text: String(o.n), cls: REASON_CLS[o.r] }))} />
              </section>
              <section className="card">
                <header><h3>Where it happens</h3><p>Open mistakes by subject</p></header>
                <Bars rows={subjRows.map(([label, n]) => ({ label, value: n, text: String(n), cls: 's1' }))} />
              </section>
            </div>
          )}

          <div className="toolbar">
            <div className="seg" role="group" aria-label="Show">
              {([['open', `Open ${open.length}`], ['due', `Due ${due.length}`], ['resolved', `Solved ${solved.length}`]] as [Show, string][]).map(([k, l]) => (
                <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)}>{l}</button>
              ))}
            </div>
            <select className="miniselect" aria-label="Filter by reason" value={reason} onChange={(e) => setReason(e.target.value as Reason | 'all')}>
              <option value="all">Any reason</option>
              {(Object.keys(REASONS) as Reason[]).map((r) => <option key={r} value={r}>{REASONS[r].label}</option>)}
            </select>
          </div>

          {shown.length === 0 ? <p className="chartempty">{show === 'due' ? 'Nothing to revisit today.' : 'No mistakes match.'}</p> : (
            <ul className="cardlist">
              {shown.map((x) => (
                <li key={x.id} className={`card errcard ${x.resolved ? 'solved' : ''}`}>
                  <div className="meta">
                    <span className={`tag ${x.exam}`}><i className="dot" />{EXAMS[x.exam].short}</span>
                    <span className="tag">{x.subject}{x.topic ? ` · ${x.topic}` : ''}</span>
                    <span className={`tag why ${REASON_CLS[x.reason]}`}>{REASONS[x.reason].label}</span>
                    {!x.resolved && <span className={`tag${x.revisit <= t0 ? ' bad' : ''}`}>Revisit {x.revisit <= t0 ? 'now' : dayFull(x.revisit)}</span>}
                  </div>
                  <p className="eq">{x.question}</p>
                  {x.fix && <p className="efix"><b>Right approach</b> {x.fix}</p>}
                  {x.source && <p className="note">From {x.source}</p>}
                  <div className="acts left">
                    {!x.resolved ? (
                      <>
                        <button type="button" className="ok" onClick={() => resolve(x)}><Icon n="check" size={16} /> I can solve it now</button>
                        <button type="button" onClick={() => again(x)}>Still tricky</button>
                      </>
                    ) : (
                      <button type="button" onClick={() => dispatch({ type: 'put', coll: 'errors', item: { ...x, resolved: false, revisit: addDays(t0, 3) } })}>Reopen</button>
                    )}
                    <button type="button" onClick={() => setForm(x)}>Edit</button>
                    <button type="button" className="del" onClick={() => drop('errors', x.id, 'Mistake')}>Delete</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {form && <ErrorForm key={form.id ?? 'new'} initial={form} onClose={() => setForm(null)} />}
    </div>
  );
}
