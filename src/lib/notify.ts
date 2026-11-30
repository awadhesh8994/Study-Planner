import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { EXAMS, TYPES } from '../data/syllabus';
import { fmtDur, fmtTime, startMs } from './dates';
import type { Task } from './types';

/** Reminders only work inside the Android app. The browser/PWA build skips them. */
export const remindersSupported = () => Capacitor.isNativePlatform();

const CHANNEL = 'study-reminders';
const MAX_SCHEDULED = 150;

export async function ensurePermission(): Promise<boolean> {
  if (!remindersSupported()) return false;
  try {
    let p = await LocalNotifications.checkPermissions();
    if (p.display === 'prompt' || p.display === 'prompt-with-rationale') {
      p = await LocalNotifications.requestPermissions();
    }
    return p.display === 'granted';
  } catch {
    return false;
  }
}

function numericId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return (Math.abs(h) % 2147483000) + 1;
}

/** Clears every pending reminder, then schedules the next unfinished timed tasks. */
export async function rescheduleReminders(tasks: Task[], enabled: boolean, leadMin: number): Promise<void> {
  if (!remindersSupported()) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) {
      await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    }
    if (!enabled) return;
    if (!(await ensurePermission())) return;

    await LocalNotifications.createChannel({
      id: CHANNEL,
      name: 'Study reminders',
      description: 'Reminders for the study sessions you plan',
      importance: 4,
      visibility: 1
    });

    const now = Date.now();
    const upcoming = tasks
      .filter((t) => !t.done && t.time && startMs(t) - leadMin * 60000 > now)
      .sort((a, b) => startMs(a) - startMs(b))
      .slice(0, MAX_SCHEDULED);
    if (!upcoming.length) return;

    await LocalNotifications.schedule({
      notifications: upcoming.map((t) => {
        const name = t.topic || t.subject;
        const bits = [fmtTime(t.time), TYPES[t.type], t.dur ? fmtDur(t.dur) : ''].filter(Boolean);
        return {
          id: numericId(t.id),
          channelId: CHANNEL,
          title: `${EXAMS[t.exam].short}: ${name}`,
          body: leadMin > 0 ? `Starts in ${leadMin} min · ${bits.join(' · ')}` : bits.join(' · '),
          schedule: { at: new Date(startMs(t) - leadMin * 60000), allowWhileIdle: true }
        };
      })
    });
  } catch {
    /* scheduling is best-effort; the planner keeps working without it */
  }
}
