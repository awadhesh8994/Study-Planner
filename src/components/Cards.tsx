import { useCallback, useEffect, useMemo, useState } from 'react';
import { EXAMS } from '../data/syllabus';
import { useApp } from '../lib/ctx';
import { today, uid } from '../lib/dates';
import { fmtInterval, GRADES, grade, isDue, isMature, newCard, nextInterval, parseBulk, type Grade } from '../lib/srs';
import type { Card, ExamKey } from '../lib/types';
import { Icon } from './icons';
import { Empty, ExamPills, PageHead, Sheet, Stat } from './ui';

function CardForm({ initial, onClose }: { initial: Card | null; onClose: () => void }) {
  const { state, dispatch, filter, toast } = useApp();
  const [exam, setExam] = useState<ExamKey>(initial?.exam ?? (filter === 'rrb' ? 'rrb' : 'gate'));
  const [subject, setSubject] = useState(initial?.subject ?? EXAMS[exam].subjects[0].name);
  const [front, setFront] = useState(initial?.front ?? '');
  const [back, setBack] = useState(initial?.back ?? '');
  const [bulk, setBulk] = useState(false);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const t0 = today();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (initial) {
      if (!front.trim() || !back.trim()) return setErr('Both sides need some text.');
      dispatch({ type: 'put', coll: 'cards', item: { ...initial, exam, subject, front: front.trim(), back: back.trim() } });
      toast('Card updated.');
      return onClose();
    }
    if (bulk) {
      const { pairs, skipped } = parseBulk(text);
      if (!pairs.length) return setErr('Write one card per line as: question :: answer');
      dispatch({ type: 'putMany', coll: 'cards', items: pairs.map(([f, b]) => newCard({ id: uid(), exam, subject, front: f, back: b }, t0)) });
      toast(`${pairs.length} cards added${skipped ? `, ${skipped} ${skipped === 1 ? "line" : "lines"} skipped` : ""}.`);
      return onClose();
    }
    if (!front.trim() || !back.trim()) return setErr('Both sides need some text.');
    dispatch({ type: 'put', coll: 'cards', item: newCard({ id: uid(), exam, subject, front: front.trim(), back: back.trim() }, t0) });
    toast('Card added.');
    setFront('');
    setBack('');
    setErr('');
  }
  const known = state.cards.length;

  return (
    <Sheet title={initial ? 'Edit card' : 'Add flashcards'} onClose={onClose}>
      <form className="form flush" onSubmit={submit}>
        <ExamPills value={exam} onChange={(v) => { setExam(v); setSubject(EXAMS[v].subjects[0].name); }} />
        <div className="field">
          <label htmlFor="cd-sub">Subject</label>
          <select id="cd-sub" value={subject} onChange={(e) => setSubject(e.target.value)}>
            {EXAMS[exam].subjects.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
          </select>
        </div>
        {!initial && (
          <div className="seg wide" role="group" aria-label="Mode">
            <button type="button" aria-pressed={!bulk} onClick={() => setBulk(false)}>One card</button>
            <button type="button" aria-pressed={bulk} onClick={() => setBulk(true)}>Many at once</button>
          </div>
        )}
        {bulk && !initial ? (
          <div className="field">
            <label htmlFor="cd-bulk">One card per line, question :: answer</label>
            <textarea id="cd-bulk" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Time complexity of binary search :: O(log n)\nPlatform gauge of Indian Railways broad gauge :: 1676 mm'} />
          </div>
        ) : (
          <>
            <div className="field"><label htmlFor="cd-f">Front (question)</label><textarea id="cd-f" rows={2} value={front} onChange={(e) => setFront(e.target.value)} /></div>
            <div className="field"><label htmlFor="cd-b">Back (answer)</label><textarea id="cd-b" rows={3} value={back} onChange={(e) => setBack(e.target.value)} /></div>
          </>
        )}
        {err && <p className="formerr" role="alert">{err}</p>}
        <div className="actions">
          <button type="submit" className="primary">{initial ? 'Save' : bulk ? 'Add all' : 'Add card'}</button>
          <button type="button" className="ghost" onClick={onClose}>{initial ? 'Cancel' : known ? 'Done' : 'Close'}</button>
        </div>
      </form>
    </Sheet>
  );
}

function Review({ queue, onClose }: { queue: Card[]; onClose: () => void }) {
  const { dispatch } = useApp();
  const t0 = today();
  const [line, setLine] = useState<Card[]>(queue);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(0);
  const [again, setAgain] = useState(0);
  const total = queue.length;
  const cur = line[0];

  const answer = useCallback(
    (g: Grade) => {
      if (!cur) return;
      const next = grade(cur, g, t0);
      dispatch({ type: 'put', coll: 'cards', item: next });
      setLine((l) => (g === 0 ? [...l.slice(1), next] : l.slice(1)));
      if (g === 0) setAgain((n) => n + 1);
      else setDone((n) => n + 1);
      setShown(false);
    },
    [cur, dispatch, t0]
  );

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose();
      if (!cur) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setShown(true);
      } else if (shown && ['1', '2', '3', '4'].includes(e.key)) answer((Number(e.key) - 1) as Grade);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [cur, shown, answer, onClose]);

  return (
    <div className="review" role="dialog" aria-modal="true" aria-label="Flashcard review">
      <div className="revtop">
        <button type="button" className="ghost icon" aria-label="End review" onClick={onClose}><Icon n="x" size={18} /></button>
        <div className="meter thin" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><i style={{ width: `${(done / Math.max(1, total)) * 100}%` }} /></div>
        <span className="revcount">{done} / {total}</span>
      </div>
      {cur ? (
        <div className="revbody">
          <p className="revsub"><span className={`tag ${cur.exam}`}><i className="dot" />{EXAMS[cur.exam].short}</span> {cur.subject}</p>
          <div className="flash" aria-live="polite">
            <p className="ff-q">{cur.front}</p>
            {shown && <p className="ff-a">{cur.back}</p>}
          </div>
          {!shown ? (
            <button type="button" className="primary big" onClick={() => setShown(true)}>Show answer <kbd>Space</kbd></button>
          ) : (
            <div className="grades">
              {GRADES.map((g) => (
                <button key={g.g} type="button" className={`grade g${g.g}`} onClick={() => answer(g.g)}>
                  <b>{g.label}</b>
                  <span>{fmtInterval(nextInterval(cur, g.g))}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="revbody">
          <span className="emptyico"><Icon n="check" size={28} /></span>
          <h2>Session complete</h2>
          <p className="hint">{done} cards reviewed{again ? `, ${again} sent back for another look` : ''}. They come back when the app thinks you are about to forget them.</p>
          <button type="button" className="primary big" onClick={onClose}>Done</button>
        </div>
      )}
    </div>
  );
}

export function Cards() {
  const { state, filter, drop } = useApp();
  const t0 = today();
  const [form, setForm] = useState<{ card: Card | null } | null>(null);
  const [queue, setQueue] = useState<Card[] | null>(null);
  const [subject, setSubject] = useState('all');
  const [q, setQ] = useState('');

  const base = useMemo(() => state.cards.filter((c) => filter === 'all' || c.exam === filter), [state.cards, filter]);
  const due = base.filter((c) => isDue(c, t0));
  const fresh = base.filter((c) => c.reps === 0).length;
  const mature = base.filter(isMature).length;

  const decks = useMemo(() => {
    const m = new Map<string, { exam: ExamKey; subject: string; n: number; due: number }>();
    for (const c of base) {
      const k = `${c.exam}|${c.subject}`;
      const o = m.get(k) ?? { exam: c.exam, subject: c.subject, n: 0, due: 0 };
      o.n++;
      if (isDue(c, t0)) o.due++;
      m.set(k, o);
    }
    return [...m.entries()].sort((a, b) => b[1].due - a[1].due || b[1].n - a[1].n);
  }, [base, t0]);

  const shown = base
    .filter((c) => subject === 'all' || `${c.exam}|${c.subject}` === subject)
    .filter((c) => !q.trim() || `${c.front} ${c.back}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.due.localeCompare(b.due));

  const start = (list: Card[]) => setQueue([...list].sort((a, b) => a.due.localeCompare(b.due)).slice(0, 40));

  return (
    <div>
      <PageHead title="Flashcards" sub="Spaced repetition: cards you know come back rarely, cards you miss come back soon.">
        <button type="button" className="ghost small" onClick={() => setForm({ card: null })}><Icon n="plus" size={16} /> Add cards</button>
        <button type="button" className="primary fit" disabled={due.length === 0} onClick={() => start(due)}>Review {due.length || ''} due</button>
      </PageHead>

      {base.length === 0 ? (
        <Empty icon="cards" title="No flashcards yet" text="Put formulas, definitions and facts on cards. You can paste many at once, one per line as question :: answer." action="Add your first cards" onAction={() => setForm({ card: null })} />
      ) : (
        <div className="stack">
          <div className="tiles">
            <Stat label="Due today" value={due.length} tone={due.length ? 'bad' : 'ok'} sub={due.length ? 'Ready to review' : 'All caught up'} />
            <Stat label="Total cards" value={base.length} />
            <Stat label="New" value={fresh} sub="Never reviewed" />
            <Stat label="Well known" value={mature} sub="3 week interval or more" />
          </div>

          <section className="decks" aria-label="Decks">
            {decks.map(([k, d]) => (
              <div key={k} className={`deck ${d.exam}`}>
                <div><b>{d.subject}</b><span>{EXAMS[d.exam].short} · {d.n} {d.n === 1 ? 'card' : 'cards'}</span></div>
                <button type="button" className="ghost small" disabled={!d.due} onClick={() => start(base.filter((c) => `${c.exam}|${c.subject}` === k && isDue(c, t0)))}>
                  {d.due ? `Review ${d.due}` : 'Up to date'}
                </button>
              </div>
            ))}
          </section>

          <div className="toolbar">
            <input className="search" type="search" placeholder="Search cards" aria-label="Search cards" value={q} onChange={(e) => setQ(e.target.value)} />
            <select className="miniselect" aria-label="Deck" value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="all">All decks</option>
              {decks.map(([k, d]) => <option key={k} value={k}>{EXAMS[d.exam].short} · {d.subject}</option>)}
            </select>
          </div>
          <ul className="cardlist tight">
            {shown.slice(0, 80).map((c) => (
              <li key={c.id} className="card minicard">
                <div className="mcbody">
                  <p className="mcf">{c.front}</p>
                  <p className="mca">{c.back}</p>
                  <div className="meta">
                    <span className={`tag ${c.exam}`}><i className="dot" />{c.subject}</span>
                    <span className={`tag${isDue(c, t0) ? ' bad' : ''}`}>{isDue(c, t0) ? 'Due' : `Next ${c.due}`}</span>
                    {c.lapses > 0 && <span className="tag">{c.lapses} {c.lapses === 1 ? 'lapse' : 'lapses'}</span>}
                  </div>
                </div>
                <div className="acts">
                  <button type="button" onClick={() => setForm({ card: c })}>Edit</button>
                  <button type="button" className="del" onClick={() => drop('cards', c.id, 'Card')}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
          {shown.length > 80 && <p className="hint">Showing 80 of {shown.length}. Use search to narrow down.</p>}
          {shown.length === 0 && <p className="chartempty">No cards match.</p>}
        </div>
      )}

      {form && <CardForm key={form.card?.id ?? 'new'} initial={form.card} onClose={() => setForm(null)} />}
      {queue && <Review queue={queue} onClose={() => setQueue(null)} />}
    </div>
  );
}
