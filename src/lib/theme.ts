import type { ThemePref } from './types';

export const prefersDark = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;

export const isDark = (t: ThemePref) => t === 'dark' || (t === 'system' && prefersDark());

export function applyTheme(t: ThemePref) {
  document.documentElement.setAttribute('data-theme', t);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark(t) ? '#0c0f10' : '#f4f5f1');
}
