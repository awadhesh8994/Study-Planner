import { isYouTube } from '../data/resources';
import { EXAMS, TYPES, findSubject } from '../data/syllabus';
import { dayLabel, fmtDur, fmtEnd, fmtTime, isNow, isOverdue, parse } from '../lib/dates';
import type { Resource, Task } from '../lib/types';

interface Props {
  task: Task;
  resource?: Resource;
  showDate?: boolean;
  reschedule?: boolean;
  onToggle: (task: Task) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onFocus: (id: string) => void;
  onMoveToday?: (id: string) => void;
}

export function TaskRow({ task: t, resource, showDate, reschedule, onToggle, onEdit, onDelete, onFocus, onMoveToday }: Props) {
  const overdue = isOverdue(t);
  const now = isNow(t);
  const general = !!findSubject(t.exam, t.subject)?.general;
  const title = t.topic ? (general ? t.topic : t.subject) : t.subject;
  const sub = t.topic && !general ? t.topic : '';
  const when = t.time ? `${fmtTime(t.time)}${t.dur ? ` – ${fmtEnd(t)}` : ''}` : 'Anytime';

  return (
    <li className={`task${t.done ? ' done' : ''}${now ? ' now' : ''}`}>
      <input type="checkbox" checked={t.done} onChange={() => onToggle(t)} aria-label={`Mark ${title} finished`} />
      <div className="body">
        <div className="when">
          {when}
          {showDate && (
            <span>{dayLabel(t.date)}, {parse(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
          )}
        </div>
        <div className="what">
          {title}
          {sub && <small> › {sub}</small>}
        </div>
        <div className="meta">
          <span className={`tag ${t.exam}`}><span className="dot" />{EXAMS[t.exam].short}</span>
          <span className="tag">{TYPES[t.type]}</span>
          {t.dur > 0 && <span className="tag">{fmtDur(t.dur)}</span>}
          {t.prio === 'high' && <span className="tag high">High priority</span>}
          {now && <span className="tag nowtag">Now</span>}
          {overdue && <span className="tag bad">Overdue</span>}
          {t.done && t.spent ? <span className="tag">Focused {fmtDur(t.spent)}</span> : null}
          {t.accuracy != null && <span className="tag">{t.accuracy}%{t.questions ? ` · ${t.questions} Q` : ''}</span>}
          {resource && (
            <a className="tag link" href={resource.url} target="_blank" rel="noopener noreferrer">
              ▶ {isYouTube(resource.url) ? 'Watch' : 'Open'}: {resource.title}
            </a>
          )}
        </div>
        {t.note && <p className="note">{t.note}</p>}
      </div>
      <div className="acts">
        {!t.done && <button type="button" className="focusbtn" onClick={() => onFocus(t.id)}>Focus</button>}
        {reschedule && !t.done && onMoveToday && (
          <button type="button" onClick={() => onMoveToday(t.id)}>Move to today</button>
        )}
        <button type="button" onClick={() => onEdit(t.id)}>Edit</button>
        <button type="button" className="del" onClick={() => onDelete(t.id)}>Delete</button>
      </div>
    </li>
  );
}
