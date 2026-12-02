import { useState } from 'react';
import { FORMAT_LABELS, STATUS_LABELS, cleanUrl, isYouTube, looksIncomplete } from '../data/resources';
import { EXAMS, EXAM_KEYS } from '../data/syllabus';
import { uid } from '../lib/dates';
import type { ExamKey, ResFormat, ResStatus, Resource } from '../lib/types';

interface Props {
  resources: Resource[];
  filter: ExamKey | 'all';
  onStatus: (id: string, status: ResStatus) => void;
  onPlan: (r: Resource) => void;
  onSave: (r: Resource, isNew: boolean) => void;
  onRemove: (id: string) => void;
}

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
);
const ListIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d="M4 7h12M4 12h12M4 17h8M18 13.5v5l4-2.5z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function Resources({ resources, filter, onStatus, onPlan, onSave, onRemove }: Props) {
  const [form, setForm] = useState<{ res: Resource | null } | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  const list = resources.filter((r) => filter === 'all' || r.exam === filter);
  const done = list.filter((r) => r.status === 'done').length;

  const groups: { key: string; exam: ExamKey; group: string; items: Resource[] }[] = [];
  for (const r of list) {
    const key = `${r.exam}|${r.group}`;
    let g = groups.find((x) => x.key === key);
    if (!g) groups.push((g = { key, exam: r.exam, group: r.group, items: [] }));
    g.items.push(r);
  }

  return (
    <div className="resources">
      <div className="reshead">
        <div>
          <p className="summary">
            {list.length} {list.length === 1 ? 'resource' : 'resources'} · {done} completed
          </p>
          <div className="meter thin" role="progressbar" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={done} aria-label="Resources completed">
            <i style={{ width: `${list.length ? (done / list.length) * 100 : 0}%` }} />
          </div>
        </div>
        <button type="button" className="primary fit" onClick={() => setForm({ res: null })}>Add resource</button>
      </div>

      {!groups.length && (
        <div className="empty">
          <p>No resources saved yet. Add a YouTube lecture or playlist link for any subject.</p>
        </div>
      )}

      {groups.map((g) => (
        <section className="resgroup" key={g.key}>
          <h3>
            <span className={`tag ${g.exam}`}><span className="dot" />{EXAMS[g.exam].short}</span>
            {g.group}
          </h3>
          <ul className="reslist">
            {g.items.map((r) => {
              const incomplete = looksIncomplete(r.url);
              return (
                <li className="res" key={r.id}>
                  <div className="ricon">{r.format === 'playlist' ? <ListIcon /> : <PlayIcon />}</div>
                  <div className="rbody">
                    <div className="rtitle">{r.title}</div>
                    <div className="meta">
                      <span className="tag">{FORMAT_LABELS[r.format]}</span>
                      {r.provider && <span className="tag">{r.provider}</span>}
                      {incomplete && <span className="tag bad">Check link</span>}
                    </div>
                    {incomplete && (
                      <p className="note">
                        This playlist ID looks short. If the link does not open, tap Edit link and paste the full link from YouTube.
                      </p>
                    )}
                  </div>
                  <div className="racts">
                    <select
                      className={`status ${r.status}`}
                      value={r.status}
                      aria-label={`Status of ${r.title}`}
                      onChange={(e) => onStatus(r.id, e.target.value as ResStatus)}
                    >
                      {(Object.keys(STATUS_LABELS) as ResStatus[]).map((s) => (
                        <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                      ))}
                    </select>
                    <a className="openlink" href={r.url} target="_blank" rel="noopener noreferrer">
                      {isYouTube(r.url) ? 'Open on YouTube' : 'Open link'}
                    </a>
                    <div className="acts">
                      <button type="button" onClick={() => onPlan(r)}>Plan a session</button>
                      <button type="button" onClick={() => setForm({ res: r })}>Edit link</button>
                      {confirm === r.id ? (
                        <button type="button" className="del on" onClick={() => { setConfirm(null); onRemove(r.id); }}>Confirm delete</button>
                      ) : (
                        <button type="button" className="del" onClick={() => setConfirm(r.id)}>Delete</button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <p className="hint">Tracker labels follow your sheet: Not started, In progress, Completed, Revise.</p>

      {form && (
        <ResourceForm
          res={form.res}
          defaultExam={filter === 'all' ? 'rrb' : filter}
          onClose={() => setForm(null)}
          onSave={(r, isNew) => { onSave(r, isNew); setForm(null); }}
        />
      )}
    </div>
  );
}

function ResourceForm({ res, defaultExam, onClose, onSave }: {
  res: Resource | null;
  defaultExam: ExamKey;
  onClose: () => void;
  onSave: (r: Resource, isNew: boolean) => void;
}) {
  const isNew = !res;
  const [exam, setExam] = useState<ExamKey>(res?.exam ?? defaultExam);
  const [subject, setSubject] = useState(res?.subjects[0] ?? EXAMS[res?.exam ?? defaultExam].subjects[0].name);
  const [title, setTitle] = useState(res?.title ?? '');
  const [url, setUrl] = useState(res?.url ?? '');
  const [format, setFormat] = useState<ResFormat>(res?.format ?? 'playlist');
  const [provider, setProvider] = useState(res?.provider ?? '');
  const [err, setErr] = useState('');

  const subjects = EXAMS[exam].subjects.filter((s) => !s.general);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = cleanUrl(url);
    if (!clean) return setErr('Paste a full link that starts with https://');
    const name = title.trim() || `${subject} ${FORMAT_LABELS[format].toLowerCase()}`;
    if (res) {
      onSave({ ...res, title: name, url: clean, format, provider: provider.trim() }, false);
    } else {
      onSave({ id: uid(), exam, group: subject, subjects: [subject], title: name, url: clean, format, provider: provider.trim(), status: 'todo' }, true);
    }
  }

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={isNew ? 'Add resource' : 'Edit resource'}>
      <form className="sheet" onSubmit={submit} autoComplete="off">
        <div className="sheethead">
          <h2>{isNew ? 'Add resource' : 'Edit resource'}</h2>
          <button type="button" className="ghost" onClick={onClose}>Close</button>
        </div>

        {isNew && (
          <>
            <fieldset className="examsel">
              <legend>Exam</legend>
              {EXAM_KEYS.map((k) => (
                <label key={k} className={`pill ${k}`}>
                  <input type="radio" name="rexam" checked={exam === k} onChange={() => { setExam(k); setSubject(EXAMS[k].subjects[0].name); }} />
                  <span>{EXAMS[k].name}</span>
                </label>
              ))}
            </fieldset>
            <div className="field">
              <label htmlFor="rsubject">Subject</label>
              <select id="rsubject" value={subject} onChange={(e) => setSubject(e.target.value)}>
                {subjects.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
              </select>
            </div>
          </>
        )}

        <div className="field">
          <label htmlFor="rurl">YouTube or web link</label>
          <input id="rurl" type="url" inputMode="url" value={url} placeholder="https://youtube.com/playlist?list=..." onChange={(e) => setUrl(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="rtitle">Title</label>
          <input id="rtitle" type="text" maxLength={80} value={title} placeholder="e.g. Algebra full course" onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="row2">
          <div className="field">
            <label htmlFor="rformat">Format</label>
            <select id="rformat" value={format} onChange={(e) => setFormat(e.target.value as ResFormat)}>
              {(Object.keys(FORMAT_LABELS) as ResFormat[]).map((f) => <option key={f} value={f}>{FORMAT_LABELS[f]}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="rprov">Channel (optional)</label>
            <input id="rprov" type="text" maxLength={40} value={provider} onChange={(e) => setProvider(e.target.value)} />
          </div>
        </div>
        {err && <p className="formerr" role="alert">{err}</p>}
        <div className="actions">
          <button type="submit" className="primary">{isNew ? 'Add resource' : 'Save changes'}</button>
        </div>
      </form>
    </div>
  );
}
