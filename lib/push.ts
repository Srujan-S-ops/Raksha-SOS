import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { ref, remove, serverTimestamp, set } from 'firebase/database';
import { db } from '@/lib/firebase';

/**
 * Push notifications (Android app only): lets a contact's alert wake this phone even when
 * Raksha is closed. The phone's token is saved at users/{uid}/pushTokens/{id}; the
 * notifyIncomingAlert Cloud Function sends to it.
 */
export const pushSupported = () => Capacitor.isNativePlatform();

export type PushState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export async function pushPermission(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  const { receive } = await PushNotifications.checkPermissions();
  return receive === 'granted' ? 'granted' : receive === 'denied' ? 'denied' : 'prompt';
}

/** Short, stable database key for a token (tokens are long and may change). */
async function tokenId(token: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
  return Array.from(bytes.slice(0, 16), b => b.toString(16).padStart(2, '0')).join('');
}

let currentToken: string | null = null;
let listening = false;

/**
 * Asks for the notification permission if `ask` is true (Android 13+ shows a popup),
 * then registers this phone for alerts. Safe to call on every app start.
 */
export async function enablePush(uid: string, ask: boolean): Promise<PushState> {
  if (!pushSupported() || !uid) return 'unsupported';
  let state = await pushPermission();
  if (state === 'prompt' && ask) {
    const { receive } = await PushNotifications.requestPermissions();
    state = receive === 'granted' ? 'granted' : 'denied';
  }
  if (state !== 'granted') return state;

  // Android channels: SOS alerts are urgent (sound, heads-up, shown on the lock screen).
  await PushNotifications.createChannel({ id: 'sos', name: 'SOS alerts', description: 'When someone you protect needs help', importance: 5, visibility: 1, vibration: true, lights: true, lightColor: '#E11D48' });
  await PushNotifications.createChannel({ id: 'alerts', name: 'Other alerts', description: 'Live location and "I feel unsafe"', importance: 4, visibility: 1, vibration: true });

  if (!listening) {
    listening = true;
    await PushNotifications.addListener('registration', async ({ value }) => {
      currentToken = value;
      await set(ref(db, `users/${uid}/pushTokens/${await tokenId(value)}`), {
        token: value, platform: 'android', updatedAt: serverTimestamp(),
      });
    });
    await PushNotifications.addListener('registrationError', e => console.warn('Push registration failed:', e.error));
    // Tapping a notification opens the app; the alert screen shows itself from live data.
    await PushNotifications.addListener('pushNotificationActionPerformed', () => {
      if (window.location.pathname !== '/') window.location.assign('/');
    });
  }
  await PushNotifications.register();
  return 'granted';
}

/** On sign-out: stop this phone receiving the signed-out person's alerts. */
export async function disablePush(uid: string) {
  if (!pushSupported() || !uid) return;
  try {
    if (currentToken) await remove(ref(db, `users/${uid}/pushTokens/${await tokenId(currentToken)}`));
    await PushNotifications.removeAllListeners();
    await PushNotifications.unregister();
  } catch (e) {
    console.warn('Push cleanup failed:', e);
  }
  listening = false;
  currentToken = null;
}
