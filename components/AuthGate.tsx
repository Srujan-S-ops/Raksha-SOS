"use client";
import { useEffect, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { useAppStore } from '@/lib/Store';
import { mayShowScreen } from '@/lib/routes';

/** Set while this phone has a signed-in, verified account; only decides what to draw first. */
const HINT_KEY = 'raksha-signed-in';
const noSubscribe = () => () => {};
const readHint = () => { try { return localStorage.getItem(HINT_KEY) === '1'; } catch { return false; } };

/**
 * Draws the screen (and the tab bar) only when the person may see it, so someone signed out goes
 * straight to sign-in instead of seeing the home screen first. While it waits the screen stays
 * empty in the theme's background colour. The Store's route guard still does the redirect.
 */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const { authReady, userId, needsVerification } = useAppStore();
  const path = usePathname();
  // false in the exported HTML and while hydrating, then the value saved on this phone.
  const likelySignedIn = useSyncExternalStore(noSubscribe, readHint, () => false);
  const signedIn = !!userId;
  const verified = signedIn && !needsVerification;

  useEffect(() => {
    if (!authReady) return;
    try {
      if (verified) localStorage.setItem(HINT_KEY, '1');
      else localStorage.removeItem(HINT_KEY);
    } catch { /* storage unavailable: the app just waits for the session each time */ }
  }, [authReady, verified]);

  if (!mayShowScreen({ path, authReady, signedIn, verified, likelySignedIn })) {
    return <div aria-busy="true" className="min-h-dvh" />;
  }
  return <>{children}</>;
}
