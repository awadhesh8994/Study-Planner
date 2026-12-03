import { useEffect, type ReactNode } from 'react';
import { Icon } from './icons';

export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [onClose]);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`sheet${wide ? ' wide' : ''}`}>
        <div className="sheethead">
          <h2>{title}</h2>
          <button type="button" className="ghost icon" aria-label="Close" onClick={onClose}><Icon n="x" size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="pagehead">
      <div>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="pageacts">{children}</div>}
    </div>
  );
}

export function Empty({ icon, title, text, action, onAction }: { icon: Parameters<typeof Icon>[0]['n']; title: string; text: string; action?: string; onAction?: () => void }) {
  return (
    <div className="emptyx">
      <span className="emptyico"><Icon n={icon} size={26} /></span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action && onAction && <button type="button" className="primary fit" onClick={onAction}>{action}</button>}
    </div>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: string; tone?: 's1' | 's2' | 'bad' | 'ok' }) {
  return (
    <div className={`tile${tone ? ` t-${tone}` : ''}`}>
      <span className="tl">{label}</span>
      <b>{value}</b>
      {sub && <span className="ts">{sub}</span>}
    </div>
  );
}

export function ExamPills({ value, onChange }: { value: 'gate' | 'rrb'; onChange: (v: 'gate' | 'rrb') => void }) {
  return (
    <fieldset>
      <legend>Exam</legend>
      {(['gate', 'rrb'] as const).map((k) => (
        <label key={k} className={`pill ${k}`}>
          <input type="radio" name="exam-pill" checked={value === k} onChange={() => onChange(k)} />
          <span>{k === 'gate' ? 'GATE CS 2027' : 'RRB Station Master'}</span>
        </label>
      ))}
    </fieldset>
  );
}
