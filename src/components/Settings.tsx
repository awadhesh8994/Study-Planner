import { useState } from 'react';
import { remindersSupported } from '../lib/notify';
import { normalize } from '../lib/store';
import type { AppState } from '../lib/types';

interface Props {
  state: AppState;
  onRemind: (remind: boolean, leadMin: number) => void;
  onRestore: (s: AppState) => void;
  onClose: () => void;
  toast: (msg: string) => void;
}

export function Settings({ state, onRemind, onRestore, onClose, toast }: Props) {
  const [backup, setBackup] = useState('');
  const native = remindersSupported();

  async function copy() {
    const text = JSON.stringify(state);
    try {
      await navigator.clipboard.writeText(text);
      toast('Backup copied. Paste it into a note or message to yourself.');
    } catch {
      setBackup(text);
      toast('Copy blocked. Select the text below and copy it.');
    }
  }

  function restore() {
    try {
      const parsed = JSON.parse(backup.trim());
      if (!parsed || !Array.isArray(parsed.tasks)) throw new Error('bad');
      onRestore(normalize(parsed));
      setBackup('');
      toast('Backup restored.');
    } catch {
      toast('That text is not a valid backup.');
    }
  }

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="sheet">
        <div className="sheethead">
          <h2>Settings</h2>
          <button type="button" className="ghost" onClick={onClose}>Done</button>
        </div>

        <section>
          <h3>Reminders</h3>
          {native ? (
            <>
              <label className="check">
                <input type="checkbox" checked={state.settings.remind} onChange={(e) => onRemind(e.target.checked, state.settings.leadMin)} />
                <span>Notify me before each timed task</span>
              </label>
              <div className="field">
                <label htmlFor="lead">Notify</label>
                <select id="lead" value={state.settings.leadMin} disabled={!state.settings.remind}
                  onChange={(e) => onRemind(state.settings.remind, Number(e.target.value))}>
                  <option value={0}>At start time</option>
                  <option value={5}>5 minutes before</option>
                  <option value={10}>10 minutes before</option>
                  <option value={15}>15 minutes before</option>
                  <option value={30}>30 minutes before</option>
                </select>
              </div>
              <p className="hint">Only tasks with a start time get a reminder. If none arrive, allow notifications and alarms for this app in Android settings.</p>
            </>
          ) : (
            <p className="hint">Reminders work in the Android app. This web version does not send them.</p>
          )}
        </section>

        <section>
          <h3>Backup</h3>
          <p className="hint">Your plan is stored on this device only. Copy a backup now and then, and paste it back here to restore it on another device.</p>
          <div className="actions">
            <button type="button" className="ghost" onClick={copy}>Copy backup</button>
          </div>
          <div className="field">
            <label htmlFor="backup">Restore from backup</label>
            <textarea id="backup" rows={3} value={backup} onChange={(e) => setBackup(e.target.value)} placeholder="Paste a backup here" />
          </div>
          <div className="actions">
            <button type="button" className="primary" disabled={!backup.trim()} onClick={restore}>Restore</button>
          </div>
        </section>
      </div>
    </div>
  );
}
