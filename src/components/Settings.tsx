import { useState } from 'react';
import { remindersSupported } from '../lib/notify';
import { normalize } from '../lib/store';
import type { AppState, Settings as SettingsT, ThemePref } from '../lib/types';

interface Props {
  state: AppState;
  onSettings: (patch: Partial<SettingsT>) => void;
  onRestore: (s: AppState) => void;
  onClose: () => void;
  toast: (msg: string) => void;
}

const THEMES: [ThemePref, string][] = [['dark', 'Dark'], ['light', 'Light'], ['system', 'Match device']];

export function Settings({ state, onSettings, onRestore, onClose, toast }: Props) {
  const [backup, setBackup] = useState('');
  const native = remindersSupported();
  const s = state.settings;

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
          <h3>Profile</h3>
          <div className="field">
            <label htmlFor="pname">Your name</label>
            <input id="pname" value={s.name} maxLength={24} placeholder="Shown in the Home greeting" onChange={(e) => onSettings({ name: e.target.value })} />
          </div>
        </section>

        <section>
          <h3>Appearance</h3>
          <div className="seg wide" role="group" aria-label="Theme">
            {THEMES.map(([k, label]) => (
              <button key={k} type="button" aria-pressed={s.theme === k} onClick={() => onSettings({ theme: k })}>{label}</button>
            ))}
          </div>
        </section>

        <section>
          <h3>Daily goal</h3>
          <div className="field">
            <label htmlFor="goal">Study time per day</label>
            <select id="goal" value={s.goalMin} onChange={(e) => onSettings({ goalMin: Number(e.target.value) })}>
              {[60, 120, 180, 240, 300, 360, 480].map((m) => (
                <option key={m} value={m}>{m / 60} {m === 60 ? 'hour' : 'hours'}</option>
              ))}
            </select>
          </div>
        </section>

        <section>
          <h3>Reminders</h3>
          {native ? (
            <>
              <label className="check">
                <input type="checkbox" checked={s.remind} onChange={(e) => onSettings({ remind: e.target.checked })} />
                <span>Notify me before each timed task</span>
              </label>
              <div className="field">
                <label htmlFor="lead">Notify</label>
                <select id="lead" value={s.leadMin} disabled={!s.remind} onChange={(e) => onSettings({ leadMin: Number(e.target.value) })}>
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
            <p className="hint">Reminders and the focus-timer alarm work in the Android app. This web version does not send them.</p>
          )}
        </section>

        <section>
          <h3>Backup</h3>
          <p className="hint">Your plan, results and resource links are stored on this device only. Copy a backup now and then, and paste it back here to restore it on another device.</p>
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

        <p className="hint">Web version {__BUILD_ID__}</p>
      </div>
    </div>
  );
}
