"use client";
import { t } from '@/lib/i18n';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { getApps, initializeApp } from 'firebase/app';
import {
  PhoneAuthProvider, RecaptchaVerifier, connectAuthEmulator, getAdditionalUserInfo, inMemoryPersistence,
  initializeAuth, signInWithCredential, signInWithEmailAndPassword, signOut, updatePassword, type Auth, type User,
} from 'firebase/auth';
import { auth, config, useEmulators } from '@/lib/firebase';

/**
 * Forgotten password, reset with an SMS code to the account's mobile number.
 *
 * Every Raksha account has its number confirmed by SMS at sign-up, which links it to the account.
 * A code sent to that number therefore proves the person holds the number and signs in to that
 * account; they then choose a new password.
 *
 * The code is checked on a separate, in-memory connection, not the app's own: the app never sees
 * a half-finished reset, and a number with no account (which Firebase would turn into a new,
 * empty account) is deleted again before anything else can use it. Only once the new password is
 * saved does the app sign in, with the email and that password.
 */
const NAME = 'password-reset';
let resetAuth: Auth | null = null;
function getResetAuth(): Auth {
  if (resetAuth) return resetAuth;
  const app = getApps().find(a => a.name === NAME) ?? initializeApp(config, NAME);
  resetAuth = initializeAuth(app, { persistence: inMemoryPersistence });
  if (useEmulators) {
    connectAuthEmulator(resetAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
    resetAuth.settings.appVerificationDisabledForTesting = true;
  }
  return resetAuth;
}

export class NoAccountForNumber extends Error {
  code = 'raksha/no-account-for-number';
  constructor() { super(t('No Raksha account uses this number.')); }
}

export interface SmsCode {
  /** Checks the code; resolves with the account it unlocked. */
  check: (code: string) => Promise<User>;
  resend: () => Promise<void>;
  dispose: () => void;
}

export interface SmsHooks {
  /** Android read the code from the SMS by itself. */
  onAutoCode?: (code: string) => void;
  onError?: (err: { code?: string; message?: string }) => void;
}

/** Sends a 6-digit code to +91 `mobile`. */
export async function sendResetCode(mobile: string, recaptchaContainerId: string, hooks: SmsHooks = {}): Promise<SmsCode> {
  const phone = `+91${mobile}`;
  const sms = Capacitor.isNativePlatform() ? await sendNative(phone, hooks) : await sendWeb(phone, recaptchaContainerId);
  return {
    check: async (code) => {
      const a = getResetAuth();
      const cred = await signInWithCredential(a, PhoneAuthProvider.credential(sms.verificationId(), code));
      const hasPassword = cred.user.providerData.some(p => p.providerId === 'password') && !!cred.user.email;
      if (getAdditionalUserInfo(cred)?.isNewUser || !hasPassword) {
        // Firebase just made an account for an unknown number: remove it, so nothing is left behind.
        if (getAdditionalUserInfo(cred)?.isNewUser) await cred.user.delete().catch(() => {});
        await signOut(a).catch(() => {});
        throw new NoAccountForNumber();
      }
      return cred.user;
    },
    resend: sms.resend,
    dispose: sms.dispose,
  };
}

/** Saves the new password, then signs the app in with it. */
export async function saveNewPassword(user: User, password: string) {
  const email = user.email!;
  await updatePassword(user, password);
  await signOut(getResetAuth()).catch(() => {});
  await signInWithEmailAndPassword(auth, email, password);
}

/** Leaves the separate connection signed out (e.g. when the screen is closed midway). */
export const abandonReset = () => { if (resetAuth?.currentUser) signOut(resetAuth).catch(() => {}); };

type Sent = { verificationId: () => string; resend: () => Promise<void>; dispose: () => void };

async function sendWeb(phone: string, containerId: string): Promise<Sent> {
  const a = getResetAuth();
  let verifier: RecaptchaVerifier | null = null;
  let id = '';
  const send = async () => {
    verifier ??= new RecaptchaVerifier(a, containerId, { size: 'invisible' });
    try {
      id = await new PhoneAuthProvider(a).verifyPhoneNumber(phone, verifier);
    } catch (err) {
      verifier?.clear();
      verifier = null;
      throw err;
    }
  };
  await send();
  return { verificationId: () => id, resend: send, dispose: () => { verifier?.clear(); verifier = null; } };
}

/**
 * Android app: the native Firebase SDK sends the SMS (Play Integrity instead of reCAPTCHA, which
 * the in-app browser can't pass) and can read the code itself. It never signs in natively
 * (skipNativeAuth); the code is checked above, on the web connection.
 */
async function sendNative(phone: string, hooks: SmsHooks): Promise<Sent> {
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
  const handles: PluginListenerHandle[] = [];
  let id = '';
  let waiting: { resolve: () => void; reject: (e: unknown) => void } | null = null;
  const fail = (err: { code?: string; message?: string }) => {
    if (waiting) { waiting.reject(err); waiting = null; } else hooks.onError?.(err);
  };
  handles.push(await FirebaseAuthentication.addListener('phoneCodeSent', (e) => {
    id = e.verificationId;
    waiting?.resolve();
    waiting = null;
  }));
  handles.push(await FirebaseAuthentication.addListener('phoneVerificationFailed', (e) => fail(Object.assign(new Error(e.message), { code: e.code }))));
  handles.push(await FirebaseAuthentication.addListener('phoneVerificationCompleted', (e) => {
    if (e.verificationCode) hooks.onAutoCode?.(e.verificationCode);
    // Verified without an SMS: that proof stays on the native side, so a code is still needed.
    else fail(Object.assign(new Error('Instant verification'), { code: 'auth/instant-verification' }));
  }));
  const dispose = () => { handles.forEach(h => h.remove()); };
  const send = (resendCode: boolean) => new Promise<void>((resolve, reject) => {
    waiting = { resolve, reject };
    FirebaseAuthentication.signInWithPhoneNumber({ phoneNumber: phone, resendCode }).catch((e) => { waiting = null; reject(e); });
  });
  try {
    await send(false);
  } catch (err) {
    dispose();
    throw err;
  }
  return { verificationId: () => id, resend: () => send(true), dispose };
}
