import { useMemo } from 'react';
import { badges, earned } from '../lib/achievements';
import { useApp } from '../lib/ctx';
import { Icon } from './icons';
import { PageHead } from './ui';

export function Achievements() {
  const { state } = useApp();
  const list = useMemo(() => badges(state), [state]);
  const won = list.filter(earned).length;
  return (
    <div>
      <PageHead title="Achievements" sub={`${won} of ${list.length} badges earned. They unlock from what you already do in the app.`} />
      <ul className="badgegrid">
        {list.map((b) => (
          <li key={b.id} className={`badge2${earned(b) ? ' got' : ''}`}>
            <span className="bico"><Icon n={earned(b) ? 'star' : b.icon} size={22} /></span>
            <div>
              <b>{b.title}</b>
              <p>{b.desc}</p>
              <div className="meter thin" role="progressbar" aria-valuemin={0} aria-valuemax={b.need} aria-valuenow={b.have} aria-label={b.title}>
                <i style={{ width: `${(b.have / b.need) * 100}%` }} />
              </div>
              <span className="bprog">{earned(b) ? 'Earned' : `${b.have} / ${b.need} ${b.unit}`}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
