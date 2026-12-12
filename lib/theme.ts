"use client";
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';

/** What the person chose. "system" follows the phone's light/dark setting. */
export type ThemePref = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

const KEY = 'raksha-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Runs in <head> before first paint, so the right theme shows with no flash.
 * Keep it in step with resolve() below.
 */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem("${KEY}")||"system";var d=p==="dark"||(p!=="light"&&matchMedia("${DARK_QUERY}").matches);document.documentElement.setAttribute("data-theme",d?"dark":"light")}catch(e){document.documentElement.setAttribute("data-theme","light")}})()`;

const readPref = (): ThemePref => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch { return 'system'; }
};

const resolve = (pref: ThemePref): Theme =>
  pref === 'system' ? (window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light') : pref;

/** Status bar icons: dark icons on the light theme, light icons on the dark theme. */
const syncSystemBars = (theme: Theme) => {
  if (!Capacitor.isNativePlatform()) return;
  SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
};

const apply = (pref: ThemePref) => {
  const theme = resolve(pref);
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0a0a0b' : '#f4f4f6');
  syncSystemBars(theme);
};

const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

function subscribe(cb: () => void) {
  listeners.add(cb);
  const mq = window.matchMedia(DARK_QUERY);
  const onSystem = () => { if (readPref() === 'system') { apply('system'); emit(); } };
  mq.addEventListener('change', onSystem);
  return () => { listeners.delete(cb); mq.removeEventListener('change', onSystem); };
}

/** The saved preference and a setter. Every component using it stays in step. */
export function useTheme() {
  const pref = useSyncExternalStore(subscribe, readPref, () => 'system' as ThemePref);

  // The inline script already set data-theme; this also syncs the status bar on launch.
  useEffect(() => { apply(readPref()); }, []);

  const setPref = useCallback((next: ThemePref) => {
    try {
      if (next === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
    } catch { /* storage blocked: still apply for this session */ }
    apply(next);
    emit();
  }, []);

  return { pref, setPref };
}
