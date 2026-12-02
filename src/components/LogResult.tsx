import { useState } from 'react';

interface Props {
  title: string;
  initialQuestions?: number;
  initialAccuracy?: number;
  onSave: (questions: number | undefined, accuracy: number) => void;
  onSkip: () => void;
}

export function LogResult({ title, initialQuestions, initialAccuracy, onSave, onSkip }: Props) {
  const [q, setQ] = useState(initialQuestions != null ? String(initialQuestions) : '');
  const [a, setA] = useState(initialAccuracy != null ? String(initialAccuracy) : '');
  const [err, setErr] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const acc = Number(a);
    if (a.trim() === '' || !Number.isFinite(acc) || acc < 0 || acc > 100) return setErr('Enter accuracy as a number from 0 to 100.');
    const qs = q.trim() === '' ? undefined : Math.max(0, Math.round(Number(q)));
    if (qs !== undefined && !Number.isFinite(qs)) return setErr('Questions must be a number.');
    onSave(qs, Math.round(acc));
  }

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Log result">
      <form className="sheet" onSubmit={submit} autoComplete="off">
        <div className="sheethead">
          <h2>How did it go?</h2>
        </div>
        <p className="hint">{title}. This feeds the accuracy chart in Insights.</p>
        <div className="row2">
          <div className="field">
            <label htmlFor="lq">Questions tried</label>
            <input id="lq" type="number" inputMode="numeric" min={0} value={q} autoFocus onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="la">Accuracy (%)</label>
            <input id="la" type="number" inputMode="numeric" min={0} max={100} value={a} onChange={(e) => setA(e.target.value)} />
          </div>
        </div>
        {err && <p className="formerr" role="alert">{err}</p>}
        <div className="actions">
          <button type="submit" className="primary">Save result</button>
          <button type="button" className="ghost" onClick={onSkip}>Skip</button>
        </div>
      </form>
    </div>
  );
}
