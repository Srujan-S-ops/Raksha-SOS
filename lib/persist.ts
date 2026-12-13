"use client";
import { Capacitor, registerPlugin } from '@capacitor/core';

/**
 * Settings that must survive the app being killed: theme, language, alert settings (shake, voice), Safety PIN
 * hashes, app-lock choice and the wrong-PIN counter. On Android they are written to disk at once by the RakshaSettings plugin
 * (the WebView's localStorage can lose recent writes when the phone kills the app). localStorage is
 * kept in step as a fast synchronous cache, so callers can still read values synchronously.
 * On the website localStorage is the only store.
 */
type SettingsPlugin = {
  set(o: { key: string; value: string }): Promise<void>;
  remove(o: { key: string }): Promise<void>;
  getAll(): Promise<{ values: Record<string, string> }>;
};
const plugin = registerPlugin<SettingsPlugin>('RakshaSettings');
const native = () => Capacitor.isNativePlatform();

/** Keys that are kept in durable storage. */
export const isDurableKey = (k: string) => k === 'raksha-theme' || k === 'settings' || k === 'language' || /^(pins|pinFails|appLock|smsContacts|consentPending):[A-Za-z0-9]{1,64}$/.test(k);
const MIGRATED = 'persist:migrated';
export const PERSIST_EVENT = 'raksha-persist';

/**
 * Keys that became durable in a later version, by version. When an update adds a key here, its
 * value is copied from localStorage once, instead of being treated as stale and removed.
 */
const ADDED: Record<number, string[]> = { 2: ['settings'], 3: ['language'] };
const VERSION = 3;

/**
 * What to do on start-up, given durable storage (`values`) and the localStorage cache (`local`):
 * values to copy into durable storage, cache keys to remove, and cache values to refresh.
 * Durable storage wins, so a value removed there (e.g. a cleared PIN) can't come back from the cache.
 */
export function planSync(values: Record<string, string>, local: Record<string, string>) {
  const copy: Record<string, string> = {};
  const done = Number(values[MIGRATED] || 0);
  const adopt = (k: string) => { if (isDurableKey(k) && local[k] !== undefined && values[k] === undefined) copy[k] = local[k]; };
  if (!done) Object.keys(local).forEach(adopt);
  else for (let v = done + 1; v <= VERSION; v++) (ADDED[v] ?? []).forEach(adopt);
  if (done < VERSION) copy[MIGRATED] = String(VERSION);
  const merged = { ...values, ...copy };
  const remove = Object.keys(local).filter(k => isDurableKey(k) && merged[k] === undefined);
  const cache: Record<string, string> = {};
  for (const [k, v] of Object.entries(merged)) if (isDurableKey(k) && local[k] !== v) cache[k] = v;
  return { copy, remove, cache };
}

let readyPromise: Promise<void> | null = null;

/**
 * Resolves once durable values are loaded into localStorage (immediately on the web).
 * The first time after an update, values already in localStorage are copied to durable storage.
 * After that durable storage wins, so a value removed there (e.g. a cleared PIN) can't come back from a stale cache.
 */
export function persistReady(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!native()) return Promise.resolve();
  readyPromise ??= (async () => {
    try {
      const { values } = await plugin.getAll();
      const local: Record<string, string> = {};
      for (const k of Object.keys(localStorage)) { const v = localStorage.getItem(k); if (v !== null) local[k] = v; }
      const { copy, remove, cache } = planSync(values, local);
      for (const [k, v] of Object.entries(copy)) { await plugin.set({ key: k, value: v }); values[k] = v; }
      for (const k of remove) localStorage.removeItem(k);
      for (const [k, v] of Object.entries(cache)) localStorage.setItem(k, v);
    } catch {
      /* plugin unavailable: fall back to localStorage only */
    }
    window.dispatchEvent(new Event(PERSIST_EVENT));
  })();
  return readyPromise;
}

/** Writes (or with null, removes) a value in both stores. Resolves when it is on disk on Android. */
export async function persistSet(key: string, value: string | null): Promise<void> {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* storage blocked */ }
  if (native() && isDurableKey(key)) {
    try {
      if (value === null) await plugin.remove({ key });
      else await plugin.set({ key, value });
    } catch { /* plugin unavailable: localStorage only */ }
  }
}

/** Synchronous read from the cache (call after persistReady for durable values). */
export function persistGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

/** Removes every saved value belonging to one account (account deletion, and sign-out for private data). */
export async function persistClearUser(uid: string, only?: (key: string) => boolean): Promise<void> {
  if (!uid) return;
  const keys = new Set<string>();
  try { for (const k of Object.keys(localStorage)) if (k.endsWith(`:${uid}`) && isDurableKey(k)) keys.add(k); } catch { /* blocked */ }
  if (native()) {
    try {
      const { values } = await plugin.getAll();
      for (const k of Object.keys(values)) if (k.endsWith(`:${uid}`) && isDurableKey(k)) keys.add(k);
    } catch { /* plugin unavailable */ }
  }
  await Promise.all([...keys].filter(k => !only || only(k)).map(k => persistSet(k, null)));
}
