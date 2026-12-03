import { useMemo } from 'react';
import { EXAMS } from '../data/syllabus';
import { badges, earned } from '../lib/achievements';
import { useApp } from '../lib/ctx';
import { fmtDur, fmtTime, isOverdue, today } from '../lib/dates';
import { isDue } from '../lib/srs';
import { lastDays, minutesToday, streaks } from '../lib/stats';
import { WeekColumns } from './charts';
import { ExamCards } from './ExamCards';
import { Icon, type IconName } from './icons';

const R = 44;
const C = 2 * Math.PI * R;

function greeting(h: number) {
  return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export function Home() {
  const { state, dispatch, filter, go, newTask, toggleTask, editTask, startFocus } = useApp();
  const t0 = today();
  const now = Date.now();
  const tasks = useMemo(() => state.tasks.filter((t) => filter === 'all' || t.exam === filter), [state.tasks, filter]);
  const goal = state.settings.goalMin;
  const studied = minutesToday(state.tasks);
  const pct = Math.min(1, studied / goal);
  const todays = tasks.filter((t) => t.date === t0);
  const left = todays.filter((t) => !t.done);
  const plannedLeft = left.reduce((n, t) => n + t.dur, 0);
  const streak = streaks(state.tasks).current;
  const overdue = tasks.filter((t) => isOverdue(t, now)).length;
  const cardsDue = state.cards.filter((c) => (filter === 'all' || c.exam === filter) && isDue(c, t0)).length;
  const errDue = state.errors.filter((e) => (filter === 'all' || e.exam === filter) && !e.resolved && e.revisit <= t0).length;
  const upNext = (left.length ? left : tasks.filter((t) => t.date > t0 && !t.done).sort((a, b) => a.date.localeCompare(b.date))).slice(0, 4);
  const bs = useMemo(() => badges(state), [state]);
  const nextBadges = bs.filter((b) => !earned(b)).sort((a, b) => b.have / b.need - a.have / a.need).slice(0, 3);
  const won = bs.filter(earned).length;
  const name = state.settings.name.trim();

  const review: { icon: IconName; label: string; n: number; sub: string; to: () => void }[] = [
    { icon: 'cards', label: 'Flashcards due', n: cardsDue, sub: cardsDue ? 'Review now' : 'All caught up', to: () => go('cards') },
    { icon: 'bug', label: 'Mistakes to revisit', n: errDue, sub: errDue ? 'Open error log' : 'Nothing due', to: () => go('errors') },
    { icon: 'clock', label: 'Overdue tasks', n: overdue, sub: overdue ? 'Reschedule them' : 'On schedule', to: () => go('plan') }
  ];

  return (
    <div className="home">
      <section className="hero">
        <div className="herotxt">
          <p className="eyebrow">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h2>{greeting(new Date().getHours())}{name ? `, ${name}` : ''}</h2>
          <p className="herosub">
            {todays.length === 0
              ? 'Nothing planned for today yet.'
              : left.length === 0
                ? `${todays.length === 1 ? 'Today\'s task is' : `All ${todays.length} tasks for today are`} done. Well done.`
                : `${left.length} of ${todays.length} ${todays.length === 1 ? 'task' : 'tasks'} left today${plannedLeft ? ` · about ${fmtDur(plannedLeft)}` : ''}.`}
          </p>
          <div className="heroacts">
            <button type="button" className="primary fit" onClick={() => newTask()}><Icon n="plus" size={18} /> New task</button>
            <button type="button" className="ghost" onClick={() => go('autoplan')}><Icon n="bolt" size={18} /> Auto-plan my week</button>
            {left[0] && <button type="button" className="ghost" onClick={() => startFocus(left[0].id)}><Icon n="timer" size={18} /> Focus on next</button>}
          </div>
        </div>
        <div className="goalring" role="img" aria-label={`${fmtDur(studied) || '0 min'} studied of a ${fmtDur(goal)} goal`}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r={R} className="gtr" />
            <circle cx="50" cy="50" r={R} className="gfl" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} transform="rotate(-90 50 50)" />
          </svg>
          <div><b>{fmtDur(studied) || '0 min'}</b><span>of {fmtDur(goal)}</span></div>
        </div>
        <div className="herochips">
          <span className="chip2"><Icon n="flame" size={16} /> <b>{streak}</b> day streak</span>
          <span className="chip2"><Icon n="trophy" size={16} /> <b>{won}</b>/{bs.length} badges</span>
        </div>
      </section>

      <section className="reviewrow" aria-label="Review queue">
        {review.map((r) => (
          <button key={r.label} type="button" className={`revcard${r.n ? ' hot' : ''}`} onClick={r.to}>
            <span className="revico"><Icon n={r.icon} size={20} /></span>
            <span className="revn">{r.n}</span>
            <span className="revl">{r.label}</span>
            <span className="revs">{r.sub}</span>
          </button>
        ))}
      </section>

      <div className="homegrid">
        <section className="card">
          <header className="cardhead">
            <div><h3>{left.length ? 'Up next' : 'Coming up'}</h3><p>{left.length ? 'Still open today' : 'Your next planned sessions'}</p></div>
            <button type="button" className="linkbtn" onClick={() => go('plan')}>Open plan <Icon n="chevron" size={14} /></button>
          </header>
          {upNext.length === 0 ? (
            <p className="chartempty">Nothing planned. Add a task or pick a topic from the syllabus.</p>
          ) : (
            <ul className="mini">
              {upNext.map((t) => (
                <li key={t.id} className={t.exam}>
                  <button type="button" className="tick" aria-label={`Mark ${t.topic || t.subject} done`} onClick={() => toggleTask(t)} />
                  <button type="button" className="minibody" onClick={() => editTask(t.id)}>
                    <span className="mt">{t.topic || t.subject}</span>
                    <span className="ms">{EXAMS[t.exam].short} · {t.topic ? `${t.subject} · ` : ''}{t.date === t0 ? 'Today' : t.date}{t.time ? ` · ${fmtTime(t.time)}` : ''}{t.dur ? ` · ${fmtDur(t.dur)}` : ''}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <header className="cardhead">
            <div><h3>This week</h3><p>Minutes studied per day</p></div>
            <button type="button" className="linkbtn" onClick={() => go('insights')}>Insights <Icon n="chevron" size={14} /></button>
          </header>
          <WeekColumns days={lastDays(tasks, 7)} filter={filter} />
        </section>
      </div>

      <ExamCards tasks={state.tasks} examDates={state.examDates} onExamDate={(exam, date) => dispatch({ type: 'examDate', exam, date })} />

      <section className="card">
        <header className="cardhead">
          <div><h3>Next badges</h3><p>{won} of {bs.length} earned</p></div>
          <button type="button" className="linkbtn" onClick={() => go('achievements')}>All badges <Icon n="chevron" size={14} /></button>
        </header>
        <div className="badgerow">
          {nextBadges.map((b) => (
            <div key={b.id} className="badgemini">
              <span className="bico"><Icon n={b.icon} size={20} /></span>
              <div>
                <b>{b.title}</b>
                <span>{b.have} / {b.need} {b.unit}</span>
                <div className="meter thin"><i style={{ width: `${(b.have / b.need) * 100}%` }} /></div>
              </div>
            </div>
          ))}
          {nextBadges.length === 0 && <p className="chartempty">Every badge earned. Impressive.</p>}
        </div>
      </section>
    </div>
  );
}
