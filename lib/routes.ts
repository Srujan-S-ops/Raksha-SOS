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
