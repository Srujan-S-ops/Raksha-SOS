/** A safe walk in progress, kept on this device (per account) so it survives closing the app. */
export type Walk = { deadline: number; destination: string };

const key = (uid: string) => `safeWalk:${uid}`;

export function loadWalk(uid: string): Walk | null {
  if (!uid) return null;
  try {
    const w = JSON.parse(localStorage.getItem(key(uid)) || 'null');
    return w && typeof w.deadline === 'number' && Number.isFinite(w.deadline)
      ? { deadline: w.deadline, destination: typeof w.destination === 'string' ? w.destination.slice(0, 60) : '' }
      : null;
  } catch {
    return null;
  }
}

export function saveWalk(uid: string, walk: Walk | null) {
  if (!uid) return;
  if (walk) localStorage.setItem(key(uid), JSON.stringify(walk));
  else localStorage.removeItem(key(uid));
}
