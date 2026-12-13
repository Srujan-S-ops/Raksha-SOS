/** Pages anyone may open without an account. */
const PUBLIC_PATHS = ['/login', '/signup', '/forgot-password', '/privacy', '/terms', '/delete-account', '/about'];

/**
 * The legal documents: /legal and every page under it. Sign-up asks people to agree to them before
 * an account exists, so they must open for anyone, signed in or not.
 */
const isLegalPath = (path: string) => path === '/legal' || path.startsWith('/legal/');

export const isPublicPath = (path: string) => PUBLIC_PATHS.includes(path) || isLegalPath(path);

/** Pages an account may still open before its email and phone are confirmed. */
export const isOpenBeforeVerification = (path: string) => path === '/verify' || isPublicPath(path);

/**
 * Whether a screen may be drawn yet. The app is a static export, so each page's HTML is drawn
 * before the saved sign-in has loaded; without this, someone signed out would see the home screen
 * for a moment before being sent to sign-in. Public pages always show. The rest show once the
 * session is known to allow them, or straight away when this phone was last left signed in and
 * verified (`likelySignedIn`), so the SOS screen is never slowed for the people who use it.
 */
export function mayShowScreen(s: {
  path: string; authReady: boolean; signedIn: boolean; verified: boolean; likelySignedIn: boolean;
}): boolean {
  if (isPublicPath(s.path)) return true;
  if (!s.authReady) return s.likelySignedIn;
  if (!s.signedIn) return false;
  return s.verified || isOpenBeforeVerification(s.path);
}
