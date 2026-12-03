import { useEffect, useMemo, useRef, useState } from 'react';
import { EXAMS, EXAM_KEYS } from '../data/syllabus';
import { useApp, type Route } from '../lib/ctx';
import { Icon, type IconName } from './icons';

interface Item {
  id: string;
  group: string;
  title: string;
  sub: string;
  icon: IconName;
  run: () => void;
}

export const ROUTES: { r: Route; label: string; icon: IconName }[] = [
  { r: 'home', label: 'Home', icon: 'home' },
  { r: 'plan', label: 'Plan', icon: 'plan' },
  { r: 'autoplan', label: 'Auto planner', icon: 'bolt' },
  { r: 'timetable', label: 'Timetable', icon: 'calendar' },
  { r: 'syllabus', label: 'Syllabus', icon: 'syllabus' },
  { r: 'mocks', label: 'Mock tests', icon: 'mock' },
  { r: 'cards', label: 'Flashcards', icon: 'cards' },
  { r: 'errors', label: 'Error log', icon: 'bug' },
  { r: 'tools', label: 'Tools', icon: 'tools' },
  { r: 'notes', label: 'Notes', icon: 'note' },
  { r: 'resources', label: 'Resources', icon: 'play' },
  { r: 'insights', label: 'Insights', icon: 'chart' },
  { r: 'achievements', label: 'Achievements', icon: 'trophy' }
];

export function Palette({ onClose }: { onClose: () => void }) {
  const { state, go, newTask, editTask, openSettings, dispatch } = useApp();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const all = useMemo<Item[]>(() => {
    const out: Item[] = [];
    const nav = (r: Route, arg?: string) => () => { onClose(); go(r, arg); };
    for (const r of ROUTES) out.push({ id: `r-${r.r}`, group: 'Go to', title: r.label, sub: 'Open', icon: r.icon, run: nav(r.r) });
    out.push({ id: 'a-new', group: 'Actions', title: 'New task', sub: 'Plan a study session', icon: 'plus', run: () => { onClose(); newTask(); } });
    out.push({ id: 'a-set', group: 'Actions', title: 'Settings', sub: 'Theme, goal, reminders, backup', icon: 'settings', run: () => { onClose(); openSettings(); } });
    out.push({ id: 'a-theme', group: 'Actions', title: 'Toggle light and dark theme', sub: 'Appearance', icon: 'moon', run: () => { onClose(); dispatch({ type: 'settings', patch: { theme: document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light' } }); } });
    for (const t of state.tasks) out.push({ id: `t-${t.id}`, group: 'Tasks', title: t.topic || t.subject, sub: `${EXAMS[t.exam].short} · ${t.subject} · ${t.date}${t.done ? ' · done' : ''}`, icon: 'plan', run: () => { onClose(); editTask(t.id); } });
    for (const n of state.notes) out.push({ id: `n-${n.id}`, group: 'Notes', title: n.title || 'Untitled', sub: n.body.slice(0, 70).replace(/\n/g, ' '), icon: 'note', run: nav('notes', n.id) });
    for (const c of state.cards) out.push({ id: `c-${c.id}`, group: 'Flashcards', title: c.front, sub: c.back, icon: 'cards', run: nav('cards') });
    for (const e of state.errors) out.push({ id: `e-${e.id}`, group: 'Mistakes', title: e.question, sub: `${e.subject}${e.topic ? ` · ${e.topic}` : ''}`, icon: 'bug', run: nav('errors') });
    for (const m of state.mocks) out.push({ id: `m-${m.id}`, group: 'Mock tests', title: m.name, sub: `${m.score}/${m.max} · ${m.date}`, icon: 'mock', run: nav('mocks') });
    for (const r of state.resources) out.push({ id: `res-${r.id}`, group: 'Resources', title: r.title, sub: r.provider, icon: 'play', run: nav('resources') });
    for (const k of EXAM_KEYS) for (const s of EXAMS[k].subjects) {
      for (const tp of s.topics) {
        out.push({ id: `s-${k}-${s.name}-${tp}`, group: 'Syllabus', title: tp, sub: `${EXAMS[k].short} · ${s.name} · tap to plan`, icon: 'syllabus', run: () => { onClose(); newTask({ exam: k, subject: s.name, topic: tp }); } });
      }
    }
    return out;
  }, [state, go, newTask, editTask, openSettings, dispatch, onClose]);

  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return all.filter((i) => i.group === 'Go to' || i.group === 'Actions');
    const hay = (i: Item) => `${i.title} ${i.sub} ${i.group}`.toLowerCase();
    return all.filter((i) => words.every((w) => hay(i).includes(w))).slice(0, 40);
  }, [all, q]);

  useEffect(() => {
    setSel(0);
  }, [q]);
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  function key(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); results[sel]?.run(); }
    else if (e.key === 'Escape') onClose();
  }

  let lastGroup = '';
  return (
    <div className="modal palette" role="dialog" aria-modal="true" aria-label="Search" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pal">
        <div className="palin">
          <Icon n="search" size={18} />
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={key} placeholder="Search tasks, notes, cards, topics, or jump to a page" aria-label="Search" role="combobox" aria-expanded="true" aria-controls="pal-list" />
          <kbd>Esc</kbd>
        </div>
        <ul id="pal-list" ref={listRef} role="listbox" className="pallist">
          {results.length === 0 && <li className="palempty">Nothing found for "{q}".</li>}
          {results.map((i, idx) => {
            const head = i.group !== lastGroup;
            lastGroup = i.group;
            return (
              <li key={i.id} role="presentation">
                {head && <p className="palgroup">{i.group}</p>}
                <button type="button" role="option" aria-selected={idx === sel} className="palitem" onMouseEnter={() => setSel(idx)} onClick={i.run}>
                  <Icon n={i.icon} size={18} />
                  <span><b>{i.title}</b><i>{i.sub}</i></span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
