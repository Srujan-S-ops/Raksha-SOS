"use client";
import { t } from '@/lib/i18n';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { PhoneAuthProvider, RecaptchaVerifier, linkWithCredential, linkWithPhoneNumber, updatePhoneNumber, type User } from 'firebase/auth';
import { auth } from '@/lib/firebase';

/**
 * Sends an SMS code to confirm a phone number, then links that number to the signed-in account.
 *
 * Android app: the native Firebase SDK sends the SMS. Android proves the request comes from
 * Raksha through Play Integrity, which the in-app browser can't do with reCAPTCHA
 * (Firebase rejects it with auth/invalid-app-credential). It can also read the SMS for the user.
 * The native side never signs in (skipNativeAuth); the code is checked by the web SDK, which
 * holds the session.
 *
 * Website: the web SDK with an invisible reCAPTCHA.
 */
export interface PhoneVerification {
  /** Checks the 6-digit code and links the number to the account. */
  confirm: (code: string) => Promise<void>;
  /** Sends a new code. */
  resend: () => Promise<void>;
  /** Stop listening for the SMS (call when leaving the screen). */
  dispose: () => void;
}

export interface PhoneVerificationHooks {
  /** Android read the code from the SMS by itself. */
  onAutoCode?: (code: string) => void;
  /** Something went wrong after the code was sent (e.g. auto-verification failed). */
  onError?: (err: { code?: string; message?: string }) => void;
}

export const usesNativePhoneAuth = () => Capacitor.isNativePlatform();

/** "link" adds a first number to the account; "update" replaces the account's number with a newly verified one. */
export type PhoneMode = 'link' | 'update';

export async function startPhoneVerification(
  user: User,
  phoneE164: string,
  recaptchaContainerId: string,
  hooks: PhoneVerificationHooks = {},
  mode: PhoneMode = 'link',
): Promise<PhoneVerification> {
  if (usesNativePhoneAuth()) return startNative(user, phoneE164, hooks, mode);
  return mode === 'update' ? startWebUpdate(user, phoneE164, recaptchaContainerId) : startWeb(user, phoneE164, recaptchaContainerId);
}

/** Website, changing the number: verify the new number, then replace the old one with it. */
async function startWebUpdate(user: User, phone: string, containerId: string): Promise<PhoneVerification> {
  let verifier: RecaptchaVerifier | null = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
  const send = async () => {
    try {
      return await new PhoneAuthProvider(auth).verifyPhoneNumber(phone, verifier!);
    } catch (err) {
      verifier?.clear();
      verifier = null;
      throw err;
    }
  };
  let verificationId = await send();
  return {
    confirm: async (code) => { await updatePhoneNumber(user, PhoneAuthProvider.credential(verificationId, code)); },
    resend: async () => {
      verifier ??= new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
      verificationId = await send();
    },
    dispose: () => { verifier?.clear(); verifier = null; },
  };
}

async function startWeb(user: User, phone: string, containerId: string): Promise<PhoneVerification> {
  let verifier: RecaptchaVerifier | null = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
  const send = async () => {
    try {
      return await linkWithPhoneNumber(user, phone, verifier!);
    } catch (err) {
      verifier?.clear();
      verifier = null;
      throw err;
    }
  };
  let confirmation = await send();
  return {
    confirm: async (code) => { await confirmation.confirm(code); },
    resend: async () => {
      verifier ??= new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
      confirmation = await send();
    },
    dispose: () => { verifier?.clear(); verifier = null; },
  };
}

async function startNative(user: User, phone: string, hooks: PhoneVerificationHooks, mode: PhoneMode): Promise<PhoneVerification> {
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
  const handles: PluginListenerHandle[] = [];
  let verificationId = '';
  let waiting: { resolve: () => void; reject: (e: unknown) => void } | null = null;

  const link = async (code: string) => {
    if (!verificationId) throw Object.assign(new Error(t('No code was sent yet.')), { code: 'auth/missing-verification-id' });
    const credential = PhoneAuthProvider.credential(verificationId, code);
    if (mode === 'update') await updatePhoneNumber(user, credential);
    else await linkWithCredential(user, credential);
  };

  handles.push(await FirebaseAuthentication.addListener('phoneCodeSent', (e) => {
    verificationId = e.verificationId;
    waiting?.resolve();
    waiting = null;
  }));
  handles.push(await FirebaseAuthentication.addListener('phoneVerificationFailed', (e) => {
    const err = Object.assign(new Error(e.message), { code: e.code });
    if (waiting) { waiting.reject(err); waiting = null; } else hooks.onError?.(err);
  }));
  handles.push(await FirebaseAuthentication.addListener('phoneVerificationCompleted', (e) => {
    if (e.verificationCode) {
      hooks.onAutoCode?.(e.verificationCode);
    } else {
      // Android confirmed the number without an SMS. That proof stays on the native side,
      // so ask for a code instead.
      const err = Object.assign(new Error('Instant verification'), { code: 'auth/instant-verification' });
      if (waiting) { waiting.reject(err); waiting = null; } else hooks.onError?.(err);
    }
  }));

  const dispose = () => { handles.forEach(h => h.remove()); };

  const send = (resendCode: boolean) => new Promise<void>((resolve, reject) => {
    waiting = { resolve, reject };
    FirebaseAuthentication.signInWithPhoneNumber({ phoneNumber: phone, resendCode }).catch((e) => {
      waiting = null;
      reject(e);
    });
  });

  try {
    await send(false);
  } catch (err) {
    dispose();
    throw err;
  }
  return { confirm: link, resend: () => send(true), dispose };
}
