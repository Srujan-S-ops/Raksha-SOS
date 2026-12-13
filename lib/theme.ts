"use client";
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { PERSIST_EVENT, persistReady, persistSet } from '@/lib/persist';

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

/**
 * Swaps the theme in a single frame. Left alone, every control's colour transition (and the
 * page's) would start at once and repaint each frame: measured at about 15 dropped frames per
 * switch with the CPU slowed 4x, against 2-3 with transitions paused. They come back two frames
 * later, once the new colours are on screen.
 */
const withoutTransitions = (swap: () => void) => {
  const root = document.documentElement;
  root.setAttribute('data-theme-switching', '');
  swap();
  requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute('data-theme-switching')));
};

const apply = (pref: ThemePref) => {
  const theme = resolve(pref);
  if (document.documentElement.getAttribute('data-theme') !== theme) {
    withoutTransitions(() => document.documentElement.setAttribute('data-theme', theme));
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#070915' : '#f2f3f8');
  syncSystemBars(theme);
};

const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

function subscribe(cb: () => void) {
  listeners.add(cb);
  const mq = window.matchMedia(DARK_QUERY);
  const onSystem = () => { if (readPref() === 'system') { apply('system'); emit(); } };
  mq.addEventListener('change', onSystem);
  // Durable storage loaded (Android): the saved choice may differ from the WebView cache.
  const onLoaded = () => { apply(readPref()); emit(); };
  window.addEventListener(PERSIST_EVENT, onLoaded);
  return () => { listeners.delete(cb); mq.removeEventListener('change', onSystem); window.removeEventListener(PERSIST_EVENT, onLoaded); };
}

/** The saved preference and a setter. Every component using it stays in step. */
export function useTheme() {
  const pref = useSyncExternalStore(subscribe, readPref, () => 'system' as ThemePref);

  // The inline script already set data-theme; this also syncs the status bar on launch.
  useEffect(() => { apply(readPref()); persistReady(); }, []);

  const setPref = useCallback((next: ThemePref) => {
    // Saved to disk at once on Android, so the choice survives the app being killed.
    persistSet(KEY, next === 'system' ? null : next);
    apply(next);
    emit();
  }, []);

  return { pref, setPref };
}
