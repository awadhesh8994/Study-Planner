import { useEffect, useRef, useState } from 'react';
import type { FocusState } from '../lib/types';

interface Props {
  title: string;
  sub: string;
  state: FocusState;
  onPause: () => void;
  onResume: () => void;
  onFinish: (spentMin: number) => void;
  onCancel: () => void;
}

const R = 96;
const C = 2 * Math.PI * R;
const pad = (n: number) => String(n).padStart(2, '0');

type WakeLock = { release: () => Promise<void> };

export function Focus({ title, sub, state, onPause, onResume, onFinish, onCancel }: Props) {
  const [now, setNow] = useState(Date.now());
  const finished = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  /* keep the screen on while the timer runs, where the device allows it */
  useEffect(() => {
    let lock: WakeLock | null = null;
    let stopped = false;
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLock> } }).wakeLock;
    wl?.request('screen').then((l) => { if (stopped) void l.release(); else lock = l; }).catch(() => {});
    return () => { stopped = true; void lock?.release(); };
  }, []);

  const total = state.totalSec * 1000;
  const running = state.endAt !== null;
  const remaining = running ? Math.max(0, (state.endAt as number) - now) : state.remainingMs ?? 0;
  const elapsed = Math.max(0, total - remaining);

  useEffect(() => {
    if (running && remaining <= 0 && !finished.current) {
      finished.current = true;
      try { navigator.vibrate?.([200, 100, 200]); } catch { /* not supported */ }
      onFinish(Math.max(1, Math.round(total / 60000)));
    }
  }, [running, remaining, total, onFinish]);

  const secs = Math.ceil(remaining / 1000);
  const clock = `${pad(Math.floor(secs / 60))}:${pad(secs % 60)}`;

  return (
    <div className="focus" role="dialog" aria-modal="true" aria-label="Focus timer">
      <div className="focusbox">
        <p className="eyebrow">Focus session</p>
        <h2>{title}</h2>
        {sub && <p className="fsub">{sub}</p>}
        <div className="fring">
          <svg viewBox="0 0 220 220" aria-hidden="true">
            <circle cx="110" cy="110" r={R} className="ft" />
            <circle cx="110" cy="110" r={R} className="ff" strokeDasharray={C} strokeDashoffset={C * (1 - elapsed / total)} transform="rotate(-90 110 110)" />
          </svg>
          <div className="fclock" role="timer" aria-live="off">
            <b>{clock}</b>
            <span>{running ? 'remaining' : 'paused'}</span>
          </div>
        </div>
        <div className="factions">
          {running ? (
            <button type="button" className="ghost" onClick={onPause}>Pause</button>
          ) : (
            <button type="button" className="primary" onClick={onResume}>Resume</button>
          )}
          <button type="button" className="primary" onClick={() => onFinish(Math.max(1, Math.round(elapsed / 60000)))}>Finish</button>
          <button type="button" className="ghost" onClick={onCancel}>Cancel</button>
        </div>
        <p className="hint">Finish marks the task done and records the time you actually focused.</p>
      </div>
    </div>
  );
}
