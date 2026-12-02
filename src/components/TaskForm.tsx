import { useState } from 'react';
import { EXAMS, EXAM_KEYS, TYPES, findSubject } from '../data/syllabus';
import { addDays, nextHour, today } from '../lib/dates';
import type { ExamKey, Priority, Resource, TaskType } from '../lib/types';

export interface Draft {
  id?: string;
  exam: ExamKey;
  subject: string;
  topic: string; // '' = whole subject, '__custom' = typed
  custom: string;
  type: TaskType;
  date: string;
  time: string;
  dur: number;
  prio: Priority;
  note: string;
  resourceId: string;
  repeat: 'once' | 'daily7' | 'weekly4';
}

export function blankDraft(exam: ExamKey = 'gate'): Draft {
  return {
    exam,
    subject: EXAMS[exam].subjects[0].name,
    topic: '',
    custom: '',
    type: 'study',
    date: today(),
    time: nextHour(),
    dur: 90,
    prio: 'med',
    note: '',
    resourceId: '',
    repeat: 'once'
  };
}

interface Props {
  initial: Draft;
  editing: boolean;
  resources: Resource[];
  onSubmit: (d: Draft) => void;
  onCancel: () => void;
}

export function TaskForm({ initial, editing, resources, onSubmit, onCancel }: Props) {
  const [d, setD] = useState<Draft>(initial);
  const [err, setErr] = useState('');
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));

  const exam = EXAMS[d.exam];
  const subject = findSubject(d.exam, d.subject) ?? exam.subjects[0];
  const groups = Array.from(new Set(exam.subjects.map((s) => s.group)));
  const lectures = resources.filter((r) => r.exam === d.exam && r.subjects.includes(d.subject));

  function changeExam(k: ExamKey) {
    setD((p) => ({ ...p, exam: k, subject: EXAMS[k].subjects[0].name, topic: '', custom: '', resourceId: '' }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (d.topic === '__custom' && !d.custom.trim()) return setErr('Type the topic name first.');
    if (!d.date) return setErr('Pick a date.');
    setErr('');
    onSubmit(d);
    if (!editing) setD((p) => ({ ...p, topic: '', custom: '', note: '', repeat: 'once' }));
  }

  return (
    <form className="form" onSubmit={submit} autoComplete="off">
      <fieldset className="examsel">
        <legend>Exam</legend>
        {EXAM_KEYS.map((k) => (
          <label key={k} className={`pill ${k}`}>
            <input type="radio" name="exam" value={k} checked={d.exam === k} onChange={() => changeExam(k)} />
            <span>{EXAMS[k].name}</span>
          </label>
        ))}
      </fieldset>

      <div className="field">
        <label htmlFor="subject">Subject</label>
        <select id="subject" value={d.subject} onChange={(e) => setD((p) => ({ ...p, subject: e.target.value, topic: '', custom: '', resourceId: '' }))}>
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {exam.subjects.filter((s) => s.group === g).map((s) => (
                <option key={s.name} value={s.name}>{s.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="topic">Topic</label>
        <select id="topic" value={d.topic} onChange={(e) => set('topic', e.target.value)}>
          <option value="">{subject.general ? 'Choose an item' : 'Whole subject'}</option>
          {subject.topics.map((t) => <option key={t} value={t}>{t}</option>)}
          <option value="__custom">Other topic (type it)</option>
        </select>
      </div>

      {d.topic === '__custom' && (
        <div className="field">
          <label htmlFor="custom">Your topic</label>
          <input id="custom" type="text" maxLength={80} value={d.custom} autoFocus
            placeholder="e.g. General Aptitude" onChange={(e) => set('custom', e.target.value)} />
        </div>
      )}

      <div className="field">
        <label htmlFor="lecture">Lecture or playlist</label>
        <select id="lecture" value={lectures.some((r) => r.id === d.resourceId) ? d.resourceId : ''} onChange={(e) => set('resourceId', e.target.value)}>
          <option value="">{lectures.length ? 'None' : 'None saved for this subject'}</option>
          {lectures.map((r) => (
            <option key={r.id} value={r.id}>{r.title}{r.provider ? ` · ${r.provider}` : ''}</option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="type">Activity</label>
        <select id="type" value={d.type} onChange={(e) => set('type', e.target.value as TaskType)}>
          {(Object.keys(TYPES) as TaskType[]).map((k) => (
            <option key={k} value={k}>{k === 'study' ? 'Study (first time)' : TYPES[k]}</option>
          ))}
        </select>
      </div>

      <div className="row2">
        <div className="field">
          <label htmlFor="date">Date</label>
          <input id="date" type="date" required value={d.date} onChange={(e) => set('date', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="time">Start time</label>
          <input id="time" type="time" value={d.time} onChange={(e) => set('time', e.target.value)} />
        </div>
      </div>
      <div className="quick">
        {[['Today', 0], ['Tomorrow', 1], ['Next week', 7]].map(([label, n]) => (
          <button key={label} type="button" onClick={() => set('date', addDays(today(), n as number))}>{label}</button>
        ))}
      </div>

      <div className="row2">
        <div className="field">
          <label htmlFor="dur">Duration</label>
          <select id="dur" value={d.dur} onChange={(e) => set('dur', Number(e.target.value))}>
            <option value={0}>Not set</option>
            <option value={30}>30 min</option>
            <option value={45}>45 min</option>
            <option value={60}>1 hour</option>
            <option value={90}>1 h 30 min</option>
            <option value={120}>2 hours</option>
            <option value={150}>2 h 30 min</option>
            <option value={180}>3 hours</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="prio">Priority</label>
          <select id="prio" value={d.prio} onChange={(e) => set('prio', e.target.value as Priority)}>
            <option value="high">High</option>
            <option value="med">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {!editing && (
        <div className="field">
          <label htmlFor="repeat">Repeat</label>
          <select id="repeat" value={d.repeat} onChange={(e) => set('repeat', e.target.value as Draft['repeat'])}>
            <option value="once">Does not repeat</option>
            <option value="daily7">Every day for 7 days</option>
            <option value="weekly4">Every week for 4 weeks</option>
          </select>
        </div>
      )}

      <div className="field">
        <label htmlFor="note">Note</label>
        <textarea id="note" rows={2} maxLength={300} value={d.note}
          placeholder="Book, chapter, or the goal for this session" onChange={(e) => set('note', e.target.value)} />
      </div>

      {err && <p className="formerr" role="alert">{err}</p>}
      <div className="actions">
        <button type="submit" className="primary">{editing ? 'Save changes' : 'Add task'}</button>
        <button type="button" className="ghost" onClick={onCancel}>{editing ? 'Cancel' : 'Close'}</button>
      </div>
    </form>
  );
}
