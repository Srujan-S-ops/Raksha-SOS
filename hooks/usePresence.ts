"use client";
import { useEffect, useState } from 'react';

/**
 * Keeps something mounted for `exitMs` after `open` turns false, so it can play
 * an exit animation instead of vanishing. `closing` is true during that time.
 */
export function usePresence(open: boolean, exitMs = 220) {
  const [mounted, setMounted] = useState(open);
  // Opening takes effect in the same render (no one-frame delay).
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open || !mounted) return;
    const t = setTimeout(() => setMounted(false), exitMs);
    return () => clearTimeout(t);
  }, [open, mounted, exitMs]);

  return { mounted, closing: mounted && !open };
}
