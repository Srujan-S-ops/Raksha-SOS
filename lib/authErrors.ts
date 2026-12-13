import { t } from './i18n.ts';
/** Map Firebase Auth error codes to safe, friendly messages (no internal details leaked). */
export function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return t('Incorrect email or password.');
    case 'auth/too-many-requests':
      return t('Too many attempts. Please wait a few minutes and try again.');
    case 'auth/email-already-in-use':
      return t('An account with this email already exists. Try signing in.');
    case 'auth/weak-password':
      return t('Please choose a stronger password.');
    case 'auth/network-request-failed':
      return t('No internet connection. Check your network and try again.');
    case 'auth/user-disabled':
      return t('This account has been disabled.');
    default:
      return t('Something went wrong. Please try again.');
  }
}

/** At least 8 characters with a letter and a number. */
export function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return t('Password must be at least 8 characters.');
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return t('Password must include both letters and numbers.');
  return null;
}
