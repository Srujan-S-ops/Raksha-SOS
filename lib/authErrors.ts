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
    case 'auth/invalid-phone-number':
    case 'auth/missing-phone-number':
      return t('Enter a valid 10-digit Indian mobile number.');
    case 'auth/credential-already-in-use':
    case 'auth/account-exists-with-different-credential':
      return t('This number is already linked to another Raksha account.');
    case 'auth/invalid-verification-code':
    case 'auth/missing-verification-code':
      return t('That code is not right. Check the SMS and try again.');
    case 'auth/code-expired':
      return t('That code has expired. Send a new one.');
    case 'auth/quota-exceeded':
    case 'auth/captcha-check-failed':
    case 'auth/invalid-app-credential':
    case 'auth/missing-app-credential':
      return t('We could not send the code right now. Please try again in a little while.');
    case 'auth/operation-not-allowed':
      return t('Phone verification is not available right now. Please try again later.');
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

/** A 10-digit Indian mobile number (starts 6-9), from whatever the person typed. Null if invalid. */
export function indianMobile(input: string): string | null {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** Phone number typed at sign-up, handed to /verify so it doesn't have to be typed twice. */
export const PENDING_PHONE_KEY = 'raksha-signup-phone';
