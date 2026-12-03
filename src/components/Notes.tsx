import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { EXAMS } from '../data/syllabus';
import { useApp } from '../lib/ctx';
import { uid } from '../lib/dates';
import type { Note } from '../lib/types';
import { Icon } from './icons';
import { Empty, PageHead } from './ui';

/* ---------- tiny markdown renderer: builds React elements, never raw HTML ---------- */

function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)/g).map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) return <code key={i}>{p.slice(1, -1)}</code>;
    if (p.startsWith('*') && p.endsWith('*') && p.length > 2) return <em key={i}>{p.slice(1, -1)}</em>;
    return <Fragment key={i}>{p}</Fragment>;
  });
}

export function Markdown({ text, onToggle }: { text: string; onToggle?: (line: number) => void }) {
  const lines = text.split('\n');
  const out: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    const h = /^(#{1,3})\s+(.*)$/.exec(l);
    const task = /^\s*[-*]\s+\[([ xX])\]\s+(.*)$/.exec(l);
    const bullet = /^\s*[-*]\s+(.*)$/.exec(l);
    const ord = /^\s*\d+[.)]\s+(.*)$/.exec(l);
    if (h) {
      const L = h[1].length;
      out.push(L === 1 ? <h3 key={i} className="md1">{inline(h[2])}</h3> : <h4 key={i} className="md2">{inline(h[2])}</h4>);
      i++;
    } else if (task || bullet) {
      const items: ReactNode[] = [];
      while (i < lines.length) {
        const tk = /^\s*[-*]\s+\[([ xX])\]\s+(.*)$/.exec(lines[i]);
        const bl = /^\s*[-*]\s+(.*)$/.exec(lines[i]);
        if (tk) {
          const n = i;
          const on = tk[1] !== ' ';
          items.push(
            <li key={i} className={`mdtask${on ? ' on' : ''}`}>
              <label><input type="checkbox" checked={on} disabled={!onToggle} onChange={() => onToggle?.(n)} /><span>{inline(tk[2])}</span></label>
            </li>
          );
        } else if (bl) items.push(<li key={i}>{inline(bl[1])}</li>);
        else break;
        i++;
      }
      out.push(<ul key={`u${i}`} className="mdlist">{items}</ul>);
    } else if (ord) {
      const items: ReactNode[] = [];
      while (i < lines.length) {
        const m = /^\s*\d+[.)]\s+(.*)$/.exec(lines[i]);
        if (!m) break;
        items.push(<li key={i}>{inline(m[1])}</li>);
        i++;
      }
      out.push(<ol key={`o${i}`} className="mdlist">{items}</ol>);
    } else if (l.startsWith('> ')) {
      out.push(<blockquote key={i}>{inline(l.slice(2))}</blockquote>);
      i++;
    } else if (/^---+$/.test(l.trim())) {
      out.push(<hr key={i} />);
      i++;
    } else if (!l.trim()) {
      i++;
    } else {
      out.push(<p key={i}>{inline(l)}</p>);
      i++;
    }
  }
  return <div className="md">{out}</div>;
}

const TEMPLATES: { label: string; title: string; body: string }[] = [
  { label: 'Blank note', title: '', body: '' },
  { label: 'Formula sheet', title: 'Formulas', body: '# Formulas\n\n- **Name:** `expression`\n- **Name:** `expression`\n\n## Remember\n\n- ' },
  { label: 'Revision checklist', title: 'Revision checklist', body: '# Revision checklist\n\n- [ ] Read my notes once\n- [ ] Redo the solved examples\n- [ ] Attempt 20 questions\n- [ ] Put weak points in the error log\n' },
  { label: 'Lecture notes', title: 'Lecture notes', body: '# Lecture\n\n**Source:** \n\n## Key ideas\n\n- \n\n## Questions to check later\n\n- ' }
];

function Editor({ note, onBack }: { note: Note; onBack: () => void }) {
  const { dispatch, drop, go } = useApp();
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [preview, setPreview] = useState(note.body.length > 0);
  const latest = useRef({ title, body });
  latest.current = { title, body };
  const saved = useRef({ title: note.title, body: note.body });

  const flush = () => {
    const { title: t, body: b } = latest.current;
    if (t === saved.current.title && b === saved.current.body) return;
    saved.current = { title: t, body: b };
    dispatch({ type: 'put', coll: 'notes', item: { ...note, title: t, body: b, updatedAt: Date.now() } });
  };
  useEffect(() => {
    const id = window.setTimeout(flush, 500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, body]);
  useEffect(() => flush, []); // eslint-disable-line react-hooks/exhaustive-deps

  function toggleLine(n: number) {
    const lines = body.split('\n');
    lines[n] = lines[n].replace(/\[( |x|X)\]/, (_m, c: string) => (c === ' ' ? '[x]' : '[ ]'));
    setBody(lines.join('\n'));
  }

  return (
    <article className="editor">
      <div className="edtop">
        <button type="button" className="ghost icon backbtn" aria-label="Back to notes" onClick={() => { flush(); onBack(); }}><Icon n="back" size={18} /></button>
        <div className="seg" role="group" aria-label="Mode">
          <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>Write</button>
          <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>Read</button>
        </div>
        <button type="button" className={`ghost icon${note.pinned ? ' on' : ''}`} aria-label={note.pinned ? 'Unpin' : 'Pin'} aria-pressed={note.pinned} onClick={() => dispatch({ type: 'put', coll: 'notes', item: { ...note, title, body, pinned: !note.pinned, updatedAt: Date.now() } })}><Icon n="pin" size={18} /></button>
        <button type="button" className="ghost icon" aria-label="Delete note" onClick={() => { drop('notes', note.id, 'Note'); go('notes'); }}><Icon n="trash" size={18} /></button>
      </div>
      <input className="edtitle" aria-label="Title" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <div className="field inline">
        <label htmlFor="nt-sub">Subject</label>
        <select
          id="nt-sub"
          value={note.exam === 'both' ? '' : `${note.exam}|${note.subject}`}
          onChange={(e) => {
            const v = e.target.value;
            const [exam, subject] = v ? (v.split('|') as ['gate' | 'rrb', string]) : (['both', ''] as const);
            dispatch({ type: 'put', coll: 'notes', item: { ...note, title, body, exam, subject, updatedAt: Date.now() } });
          }}
        >
          <option value="">General</option>
          {(['gate', 'rrb'] as const).map((k) => (
            <optgroup key={k} label={EXAMS[k].short}>
              {EXAMS[k].subjects.map((s) => <option key={s.name} value={`${k}|${s.name}`}>{s.name}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
      {preview ? (
        body.trim() ? <Markdown text={body} onToggle={toggleLine} /> : <p className="hint">Empty note. Switch to Write to start.</p>
      ) : (
        <>
          <textarea className="edbody" aria-label="Note text" value={body} onChange={(e) => setBody(e.target.value)} placeholder={'Write here.\n\n# Heading, - bullet, - [ ] checkbox, **bold**, `code`'} />
          <p className="hint">Supports # headings, - bullets, - [ ] checkboxes, 1. lists, **bold**, *italic* and `code`. Saves as you type.</p>
        </>
      )}
    </article>
  );
}

export function Notes({ arg }: { arg?: string }) {
  const { state, dispatch, filter, go } = useApp();
  const [q, setQ] = useState('');
  const [picker, setPicker] = useState(false);
  const note = arg ? state.notes.find((n) => n.id === arg) : undefined;

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return state.notes
      .filter((n) => filter === 'all' || n.exam === 'both' || n.exam === filter)
      .filter((n) => !s || `${n.title} ${n.body} ${n.subject}`.toLowerCase().includes(s))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }, [state.notes, filter, q]);

  function create(t: (typeof TEMPLATES)[number]) {
    const n: Note = { id: uid(), exam: filter === 'all' ? 'both' : filter, subject: '', title: t.title, body: t.body, pinned: false, createdAt: Date.now(), updatedAt: Date.now() };
    dispatch({ type: 'put', coll: 'notes', item: n });
    setPicker(false);
    go('notes', n.id);
  }

  const snippet = (b: string) => b.replace(/[#*`>\-\[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 110);

  return (
    <div className={`notes${note ? ' editing' : ''}`}>
      <div className="notelist">
        <PageHead title="Notes" sub="Formulas, lecture notes and checklists.">
          <button type="button" className="primary fit" onClick={() => setPicker((v) => !v)} aria-expanded={picker}><Icon n="plus" size={18} /> New</button>
        </PageHead>
        {picker && (
          <div className="tplrow" role="group" aria-label="Start from">
            {TEMPLATES.map((t) => <button key={t.label} type="button" className="chip" onClick={() => create(t)}>{t.label}</button>)}
          </div>
        )}
        {state.notes.length > 0 && <input className="search" type="search" placeholder="Search notes" aria-label="Search notes" value={q} onChange={(e) => setQ(e.target.value)} />}
        {state.notes.length === 0 ? (
          <Empty icon="note" title="No notes yet" text="Keep formulas, shortcuts and revision checklists next to your plan. Checklists are tickable when you read the note." action="Write a note" onAction={() => create(TEMPLATES[0])} />
        ) : (
          <ul className="nlist">
            {list.map((n) => (
              <li key={n.id}>
                <button type="button" className={`nitem${n.id === arg ? ' sel' : ''}`} onClick={() => go('notes', n.id)}>
                  <span className="nt">{n.pinned && <Icon n="pin" size={13} />} {n.title || 'Untitled'}</span>
                  <span className="ns">{snippet(n.body) || 'Empty note'}</span>
                  <span className="nm">{n.subject || 'General'} · {new Date(n.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="chartempty">No notes match.</li>}
          </ul>
        )}
      </div>
      <div className="notepane">
        {note ? <Editor key={note.id} note={note} onBack={() => go('notes')} /> : <p className="chartempty hideSmall">Pick a note, or start a new one.</p>}
      </div>
    </div>
  );
}
