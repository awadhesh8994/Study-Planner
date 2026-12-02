import type { ResFormat, ResStatus, Resource } from '../lib/types';

export const STATUS_LABELS: Record<ResStatus, string> = {
  todo: 'Not started',
  doing: 'In progress',
  done: 'Completed',
  revise: 'Revise'
};

export const FORMAT_LABELS: Record<ResFormat, string> = {
  playlist: 'Playlist',
  live: 'Live video',
  video: 'Video',
  other: 'Link'
};

/* The seven links from "RRB Station Master – Subject-wise Resource Sheet", exactly as supplied.
   Providers are filled only where the sheet names one. */
export const SEED_RESOURCES: Resource[] = [
  {
    id: 'rrb-rc-playlist', exam: 'rrb', group: 'Reading Comprehension', subjects: ['Reading Comprehension'],
    title: 'Reading Comprehension playlist', format: 'playlist', provider: '',
    url: 'https://youtube.com/playlist?list=PLCqCPAyoGte8&si=LlRH1tkPUzpSTXRw', status: 'todo'
  },
  {
    id: 'rrb-maths-live', exam: 'rrb', group: 'Mathematics', subjects: ['Mathematics'],
    title: 'Maths live class', format: 'live', provider: '',
    url: 'https://www.youtube.com/live/JF0T-hieC_Q', status: 'todo'
  },
  {
    id: 'rrb-maths-di-playlist', exam: 'rrb', group: 'Mathematics', subjects: ['Mathematics', 'Data Analysis and Interpretation'],
    title: 'Maths + Data Interpretation playlist', format: 'playlist', provider: 'Railway Testbook',
    url: 'https://youtube.com/playlist?list=PLO3Rr8ik2Tmk&si=QGwWAKp2vNxDqpwj', status: 'todo'
  },
  {
    id: 'rrb-reasoning-playlist', exam: 'rrb', group: 'Reasoning', subjects: ['Logical Reasoning', 'Mental Reasoning'],
    title: 'Reasoning playlist', format: 'playlist', provider: '',
    url: 'https://youtube.com/playlist?list=PLaMtdgqkT604&si=gOg277p_a_opemS0', status: 'todo'
  },
  {
    id: 'rrb-physics-playlist', exam: 'rrb', group: 'Physics / Basic Science', subjects: ['Basic Science'],
    title: 'Physics playlist', format: 'playlist', provider: 'Exampur',
    url: 'https://youtube.com/playlist?list=PLdYC6YSt6D28&si=zS8pkXg0pbcDX5Zb', status: 'todo'
  },
  {
    id: 'rrb-physics-live-rg', exam: 'rrb', group: 'Physics / Basic Science', subjects: ['Basic Science'],
    title: 'Physics live class', format: 'live', provider: 'Rankers Gurukul',
    url: 'https://www.youtube.com/live/AEEobkaIyYQ', status: 'todo'
  },
  {
    id: 'rrb-physics-live-rwa', exam: 'rrb', group: 'Physics / Basic Science', subjects: ['Basic Science'],
    title: 'Physics live class', format: 'live', provider: 'RWA',
    url: 'https://www.youtube.com/live/nKjbiU7R_DA', status: 'todo'
  }
];

export const seedResources = (): Resource[] => SEED_RESOURCES.map((r) => ({ ...r, subjects: [...r.subjects] }));

/** Returns a clean http(s) URL, or null when the text is not a usable link. */
export function cleanUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!u.hostname.includes('.')) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function isYouTube(url: string): boolean {
  try {
    const h = new URL(url).hostname.replace(/^www\.|^m\./, '');
    return h === 'youtube.com' || h === 'youtu.be';
  } catch {
    return false;
  }
}

/** YouTube playlist IDs are normally 18 or 34 characters. A much shorter one usually means the link was cut off. */
export function looksIncomplete(url: string): boolean {
  try {
    const id = new URL(url).searchParams.get('list');
    return !!id && id.length < 18;
  } catch {
    return false;
  }
}
