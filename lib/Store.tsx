"use client";
import { t } from '@/lib/i18n';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import { onAuthStateChanged, signOut, updateProfile, unlink } from 'firebase/auth';
import { ref, onValue, set, update, remove, get, push, serverTimestamp, query, orderByChild, limitToLast, limitToFirst, startAt, endAt } from 'firebase/database';
import { consentIsCurrent, flushPendingConsent, hasPendingCurrentConsent, recordConsent, type ConsentChoices, type ConsentRecord } from '@/lib/consent';
import { useAudioVault } from '@/hooks/useAudioVault';
import { appLockEnabled, checkPin, loadPins, PinResult } from '@/lib/pin';
import { persistClearUser, persistGet, persistReady, persistSet } from '@/lib/persist';
import { buildReport, type ReportInput } from '@/lib/report';
import { forgetAccessAsked } from '@/lib/permissions';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { disablePush } from '@/lib/push';
import { isPublicPath, isOpenBeforeVerification } from '@/lib/routes';
import {
  startNativeSession, stopNativeSession, updateNativeContacts, haltNative, getNativeState,
  onNativeLocation, onNativeState, nativeAvailable,
} from '@/lib/nativeEmergency';
import {
  isValidSafetyId, summarizeDelivery, shouldSendLocation, isValidCoordinate,
  type DeliveryState, type DeliverySummary,
} from '@/lib/sosLogic';

export { isValidSafetyId };

export type ThreatLevel = 'yellow' | 'orange' | 'red';

/** Someone I send alerts to. They must accept my request before alerts reach them. */
export type Contact = {
  id: string;
  name: string;
  phone?: string;
  status: 'pending' | 'accepted';
};

/** Someone who asked to add me as their trusted contact. */
export type ContactRequest = {
  fromUid: string;
  fromName: string;
  timestamp: number;
};

/** Someone I blocked: they can't send me contact requests. */
export type BlockedPerson = { uid: string; name: string };

/** Someone I agreed to receive alerts from. I can revoke this at any time. */
export type ProtectedPerson = {
  uid: string;
  name: string;
  acceptedAt: number;
};

export type AppSettings = {
  /** Shake the phone hard -> 10 second "Are you okay?" countdown -> SOS. */
  shakeToAlert: boolean;
  /** Listen for "help" / "save me" -> same countdown. Uses the mic continuously, so off by default. */
  voiceDetection: boolean;
};

const DEFAULT_SETTINGS: AppSettings = { shakeToAlert: true, voiceDetection: false };

export type AppMessage = {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  type: 'alert' | 'fallback' | 'system';
  priority?: ThreatLevel;
  evidenceUrl?: string;
};

/** accuracy: metres (from the phone's GPS). at: when the fix was saved (server time). */
export type AlertLocation = { lat: number; lng: number; accuracy?: number; at?: number };

export type AlertEvent = {
  alertId: string;
  fromUser: string;
  senderName: string;
  location: AlertLocation | null;
  timestamp: number;
  status: 'active' | 'stopped';
  level: ThreatLevel;
  evidenceUrl?: string;
  /** Set by the receiver's app when the alert was on their screen. */
  seen?: boolean;
};

interface AppContextType {
  authReady: boolean;
  /** Signed in but email not yet verified: the app stays on /verify until it is. */
  needsVerification: boolean;
  emailVerified: boolean;
  /** Re-read the signed-in user (after opening the email link). */
  refreshAuthUser: () => Promise<void>;
  userId: string;
  userName: string;
  contacts: Contact[];
  addContact: (contact: { id: string; name: string; phone?: string }) => Promise<void>;
  removeContact: (id: string) => Promise<void>;
  contactRequests: ContactRequest[];
  acceptContactRequest: (req: ContactRequest) => Promise<void>;
  declineContactRequest: (fromUid: string) => Promise<void>;
  protectedPeople: ProtectedPerson[];
  revokeProtection: (uid: string) => Promise<void>;
  blockedPeople: BlockedPerson[];
  /** Block someone: removes their request and any access they have, and stops future requests. */
  blockUser: (uid: string, name: string) => Promise<void>;
  unblockUser: (uid: string) => Promise<void>;
  /** Report someone for review (saved under my account; see lib/report.ts). Blocks them too when asked. */
  reportUser: (input: ReportInput, alsoBlock: boolean) => Promise<void>;
  activeAlert: AlertEvent | null;
  /** How far my active alert got, per the server's answers. Never more than the evidence shows. */
  alertDelivery: DeliverySummary;
  /** Re-send the alert to contacts whose copy failed (bounded). */
  retryAlertDelivery: () => void;
  /** True once my contacts and their acceptance have loaded from the server. */
  contactsLoaded: boolean;
  /**
   * silent: no screens/SMS app opened (used by the disguise calculator).
   * hidden: the alert runs but the UI acts as if nothing is happening (duress).
   */
  triggerSOS: (level?: ThreatLevel, opts?: SosOptions) => void;
  /** True while the Android foreground service is sharing location (works with the screen locked). */
  backgroundSharing: boolean;
  /** Signed in but hasn't accepted the current Terms/Privacy version (or confirmed their age). */
  needsConsent: boolean;
  acceptConsent: (choices: ConsentChoices) => Promise<void>;
  /** True when a Safety PIN is set on this device. */
  pinConfigured: boolean;
  /** The app lock (Safety PIN on opening) is showing. null until the saved PIN has been loaded. */
  appLocked: boolean | null;
  unlockApp: () => void;
  /** Re-read PIN state after the PIN settings change. */
  refreshPinState: () => void;
  verifyPin: (pin: string) => Promise<PinResult>;
  /** Duress PIN entered: hide the alert on screen but keep it running, and warn contacts. */
  enterDuress: (context: 'alert' | 'walk' | 'unlock' | 'contact') => void;
  locationError: string | null;
  stopSOS: () => void;
  incomingAlert: AlertEvent | null;
  stopIncomingAlarm: () => void;
  updateLocation: (lat: number, lng: number, accuracy?: number) => void;
  logout: () => void;
  /** Change the display name shown to contacts on new alerts and messages. */
  updateName: (name: string) => Promise<void>;
  inbox: AppMessage[];
  /** Resolves when every accepted contact's copy was accepted or refused by the server. */
  sendAppMessage: (text: string, type: AppMessage['type'], priority?: ThreatLevel, evidenceUrl?: string, to?: string[], fromUid?: string, msgId?: string) => Promise<void>;
  shakeAlertActive: boolean;
  setShakeAlertActive: (val: boolean) => void;
  language: string;
  setLanguage: (lang: string) => void;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  /** True while the disguise calculator is on screen: pauses shake/voice prompts nobody could see. */
  disguiseActive: boolean;
  setDisguiseActive: (v: boolean) => void;
}

/**
 * silent: no screens/SMS app opened (used by the disguise calculator).
 * hidden: the alert runs but the UI acts as if nothing is happening (duress).
 * alertId: use this ID (a missed safe-walk check-in uses the same ID as the native alarm and the server,
 * so contacts get one alert whoever sends it first).
 */
export type SosOptions = { silent?: boolean; hidden?: boolean; evidenceMs?: number; alertId?: string };

const AppContext = createContext<AppContextType | null>(null);

/** Alerts older than this are treated as over (e.g. the sender's phone died before they could stop it). */
export const ALERT_TTL_MS = 12 * 60 * 60 * 1000;
/** Newest inbox messages kept in sync; older ones stay stored but are not downloaded. */
export const INBOX_LIMIT = 50;
const DISMISSED_KEY = 'dismissedAlerts';
const activeAlertKey = (uid: string) => `activeAlert:${uid}`;
/** Contacts whose copy of my active alert the server confirmed, so a restart doesn't resend to them. */
const deliveredKey = (uid: string) => `activeAlertDelivered:${uid}`;
/** The receiver's own copies of old alerts and messages are deleted after this (data minimisation). */
export /** Lock again after Raksha has been in the background this long (permission prompts and the SMS app are shorter). */
const APP_LOCK_AFTER_MS = 30_000;
const ALERT_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
export const MESSAGE_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
/** Manual "Try again" presses allowed per alert, so a stuck screen can't spam contacts. */
const MAX_MANUAL_RETRIES = 3;

const clip = (s: string, max: number) => s.trim().slice(0, max);
/** What goes into the database for a location: server time, so contacts can tell how fresh it is. */
const locationPayload = (loc: AlertLocation) => ({
  lat: loc.lat,
  lng: loc.lng,
  ...(loc.accuracy !== undefined ? { accuracy: loc.accuracy } : {}),
  at: serverTimestamp(),
});
const randomSuffix = () => Math.random().toString(36).slice(2, 8);

export const AppProvider = ({ children }: { children: React.ReactNode }) => {
  const [authReady, setAuthReady] = useState(false);
  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [contactEntries, setContactEntries] = useState<Omit<Contact, 'status'>[]>([]);
  const [acceptedBy, setAcceptedBy] = useState<Record<string, boolean>>({});
  const [contactRequests, setContactRequests] = useState<ContactRequest[]>([]);
  const [protectedPeople, setProtectedPeople] = useState<ProtectedPerson[]>([]);
  const [blockedPeople, setBlockedPeople] = useState<BlockedPerson[]>([]);
  const [consentRecord, setConsentRecord] = useState<ConsentRecord | undefined>(undefined);
  /** Bumped when a consent saved on this phone changes (accepted offline, or synced). */
  const [consentTick, setConsentTick] = useState(0);
  const [activeAlert, setActiveAlert] = useState<AlertEvent | null>(null);
  const [incomingAlert, setIncomingAlert] = useState<AlertEvent | null>(null);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<Set<string>>(new Set());
  const [inbox, setInbox] = useState<AppMessage[]>([]);
  const [shakeAlertActive, setShakeAlertActive] = useState(false);
  const [language, setLanguageState] = useState<string>('en');
  const [locationError, setLocationError] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [disguiseActive, setDisguiseActive] = useState(false);
  const [duressActive, setDuressActive] = useState(false);
  const [pinConfigured, setPinConfigured] = useState(false);
  const [appLocked, setAppLocked] = useState<boolean | null>(null);
  const [contactsSnapLoaded, setContactsSnapLoaded] = useState(false);
  const [delivery, setDelivery] = useState<Record<string, DeliveryState>>({});
  const [backgroundSharing, setBackgroundSharing] = useState(false);
  const { captureEvidence } = useAudioVault();

  const router = useRouter();
  const pathname = usePathname();

  const contacts: Contact[] = contactEntries.map(c => ({
    ...c,
    status: acceptedBy[c.id] ? 'accepted' : 'pending',
  }));
  const contactsLoaded = contactsSnapLoaded && contactEntries.every(c => c.id in acceptedBy);

  // Refs so long-lived callbacks always see fresh values (synced after each render).
  const acceptedContactsRef = useRef<Contact[]>([]);
  const userIdRef = useRef('');
  const userNameRef = useRef('');
  const activeAlertRef = useRef<AlertEvent | null>(null);
  const locationRef = useRef<AlertLocation | null>(null);
  /** Last location actually written to contacts (for throttling). */
  const lastSentLocationRef = useRef<{ lat: number; lng: number; accuracy?: number; sentAt: number } | null>(null);
  const deliveryRef = useRef<Record<string, DeliveryState>>({});
  /** The native service is writing location (the web layer then only shows it). */
  const nativeActiveRef = useRef(false);
  /** The active-SOS pointer was seen on the server for this alert (so its removal means "stopped elsewhere"). */
  const pointerSeenRef = useRef<string | null>(null);
  const retriesRef = useRef(0);
  useEffect(() => {
    acceptedContactsRef.current = contacts.filter(c => c.status === 'accepted');
    userIdRef.current = userId;
    userNameRef.current = userName;
    // triggerSOS also sets this ref synchronously (together with the state), so two triggers in
    // the same moment (e.g. shake countdown and the button) can't start two alerts.
    activeAlertRef.current = activeAlert;
  });

  // --- Auth: subscribe once, not on every navigation. ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUserId(user?.uid ?? '');
      setUserName(user ? clip(user.displayName || 'User', 60) : '');
      setEmailVerified(!!user?.emailVerified);
      setAuthReady(true);
      // Older versions linked a mobile number verified by SMS, which also let anyone with that SIM sign
      // in. Raksha no longer uses it: remove it (once; best effort, tried again next time on failure).
      if (user?.providerData.some(p => p.providerId === 'phone')) {
        unlink(user, 'phone').then(() => user.getIdToken(true)).catch(() => { /* offline: next launch */ });
      }
      if (!user) {
        setContactEntries([]);
        setAcceptedBy({});
        setContactRequests([]);
        setProtectedPeople([]);
        setBlockedPeople([]);
        setInbox([]);
        setIncomingAlert(null);
        setActiveAlert(null);
        activeAlertRef.current = null;
        deliveryRef.current = {};
        setDelivery({});
        setContactsSnapLoaded(false);
        nativeActiveRef.current = false;
        pointerSeenRef.current = null;
        setBackgroundSharing(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // --- Remember the chosen language on this device. ---
  useEffect(() => {
    const saved = localStorage.getItem('language');
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of device preferences
    if (saved) setLanguageState(saved);
    // Alert settings live in durable storage on Android: read them once it has loaded.
    let live = true;
    persistReady().then(() => {
      if (!live) return;
      const lang = persistGet('language');
      if (lang) setLanguageState(lang);
      try { setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(persistGet('settings') || '{}') }); } catch { /* corrupt value: defaults */ }
    });
    try {
      const dismissed = JSON.parse(localStorage.getItem(DISMISSED_KEY) || '[]');
      if (Array.isArray(dismissed)) setDismissedAlertIds(new Set(dismissed.filter(x => typeof x === 'string')));
    } catch { /* ignore corrupt value */ }
    return () => { live = false; };
  }, []);
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings(prev => {
      const next = { ...prev, ...patch };
      persistSet('settings', JSON.stringify(next));
      return next;
    });
  }, []);
  const setLanguage = useCallback((lang: string) => {
    setLanguageState(lang);
    persistSet('language', lang);
  }, []);

  const refreshAuthUser = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    await user.reload();
    // New ID token so the server also sees the verified email.
    await user.getIdToken(true).catch(() => {});
    setEmailVerified(!!auth.currentUser?.emailVerified);
  }, []);
  // Email only. Phone numbers are not verified by SMS: each SMS costs money and Raksha is free.
  const needsVerification = !!userId && !emailVerified;

  // --- Route guard. ---
  useEffect(() => {
    if (!authReady) return;
    if (!userId && !isPublicPath(pathname)) {
      router.replace('/login');
    } else if (needsVerification && !isOpenBeforeVerification(pathname)) {
      router.replace('/verify');
    }
  }, [authReady, userId, needsVerification, pathname, router]);

  // --- Per-user data listeners (cleaned up on logout / user change). ---
  useEffect(() => {
    if (!userId) return;
    const unsubs: (() => void)[] = [];

    unsubs.push(onValue(ref(db, `users/${userId}/contacts`), (snap) => {
      const val = snap.val() || {};
      const list = Object.entries(val as Record<string, { name?: string; phone?: string }>)
        .filter(([id]) => isValidSafetyId(id))
        .map(([id, c]) => ({ id, name: c?.name || 'Contact', phone: c?.phone || undefined }));
      setContactEntries(list);
      setContactsSnapLoaded(true);
    }));

    // Only the newest messages are downloaded, so the inbox can't grow the database bill without limit.
    unsubs.push(onValue(query(ref(db, `users/${userId}/messages`), orderByChild('timestamp'), limitToLast(INBOX_LIMIT)), (snap) => {
      setInbox(snap.exists() ? (Object.values(snap.val()) as AppMessage[]) : []);
    }));

    unsubs.push(onValue(ref(db, `contactRequests/${userId}`), (snap) => {
      const val = (snap.val() || {}) as Record<string, { fromName: string; timestamp: number }>;
      setContactRequests(Object.entries(val).map(([fromUid, r]) => ({ fromUid, fromName: r.fromName, timestamp: r.timestamp })));
    }));

    unsubs.push(onValue(ref(db, `links/${userId}`), (snap) => {
      const val = (snap.val() || {}) as Record<string, { name: string; acceptedAt: number }>;
      setProtectedPeople(Object.entries(val).map(([uid, l]) => ({ uid, name: l.name, acceptedAt: l.acceptedAt })));
    }));

    // The saved profile name is the source of truth: right after sign-up, Firebase Auth's
    // displayName can still be empty, which would label this user "User" to their contacts.
    unsubs.push(onValue(ref(db, `users/${userId}/profile/name`), (snap) => {
      const saved = snap.val();
      if (typeof saved === 'string' && saved.trim()) setUserName(clip(saved, 60));
    }));

    unsubs.push(onValue(ref(db, `users/${userId}/consent`), (snap) => {
      setConsentRecord((snap.val() as ConsentRecord) ?? null);
    }));

    unsubs.push(onValue(ref(db, `users/${userId}/blocked`), (snap) => {
      const val = (snap.val() || {}) as Record<string, { name: string }>;
      setBlockedPeople(Object.entries(val).map(([uid, b]) => ({ uid, name: b.name })));
    }));

    // Only alerts from the last ALERT_TTL_MS are downloaded; older ones are ignored anyway.
    const alertCutoff = Date.now() - ALERT_TTL_MS;
    unsubs.push(onValue(query(ref(db, `users/${userId}/incomingAlerts`), orderByChild('timestamp'), startAt(alertCutoff)), (snap) => {
      const all = snap.exists() ? (Object.values(snap.val()) as AlertEvent[]) : [];
      const cutoff = Date.now() - ALERT_TTL_MS;
      const active = all
        .filter(a => a.status === 'active' && typeof a.timestamp === 'number' && a.timestamp > cutoff)
        .sort((a, b) => b.timestamp - a.timestamp);
      setIncomingAlert(active[0] ?? null);
    }));

    // Data minimisation: delete my own old copies (alerts after 30 days, messages after 90). Bounded per run.
    const sweep = async (path: string, maxAge: number) => {
      try {
        const old = await get(query(ref(db, `users/${userId}/${path}`), orderByChild('timestamp'), endAt(Date.now() - maxAge), limitToFirst(100)));
        if (old.exists()) await Promise.allSettled(Object.keys(old.val()).map(k => remove(ref(db, `users/${userId}/${path}/${k}`))));
      } catch { /* offline: next time */ }
    };
    sweep('incomingAlerts', ALERT_RETENTION_MS);
    sweep('messages', MESSAGE_RETENTION_MS);

    return () => {
      unsubs.forEach(u => u());
      setConsentRecord(undefined);
    };
  }, [userId]);

  const refreshPinState = useCallback(() => {
    setPinConfigured(!!userIdRef.current && !!loadPins(userIdRef.current));
  }, []);

  // --- If the app was closed during my own alert, carry on with it (keeps location flowing). ---
  useEffect(() => {
    if (!userId) return;
    // PINs live in durable storage (lib/persist.ts); wait until it is loaded, then lock if the user asked for it.
    persistReady().then(() => {
      if (userIdRef.current !== userId) return;
      setPinConfigured(!!loadPins(userId));
      setAppLocked(appLockEnabled(userId));
    });
    setDuressActive(localStorage.getItem(`duress:${userId}`) === '1');
    try {
      const saved = JSON.parse(localStorage.getItem(activeAlertKey(userId)) || 'null') as AlertEvent | null;
      if (saved && saved.fromUser === userId && Date.now() - saved.timestamp < ALERT_TTL_MS) {
        if (!activeAlertRef.current) {
          activeAlertRef.current = saved;
          // Contacts the server already confirmed keep their copy; everyone else gets it (again).
          const confirmed = JSON.parse(localStorage.getItem(deliveredKey(userId)) || '[]');
          deliveryRef.current = Array.isArray(confirmed)
            ? Object.fromEntries(confirmed.filter((x): x is string => typeof x === 'string').map(id => [id, 'sent' as DeliveryState]))
            : {};
          setDelivery(deliveryRef.current);
          setActiveAlert(saved);
        }
      } else if (saved) {
        localStorage.removeItem(activeAlertKey(userId));
        localStorage.removeItem(deliveredKey(userId));
      }
    } catch { /* ignore corrupt value */ }
  }, [userId]);

  // --- Keep the accepted contacts' numbers on this phone, so SOS by SMS works with no connection
  // even right after the app was opened (the database copy only arrives once online). ---
  const smsCache = contactsLoaded
    ? JSON.stringify(contacts.filter(c => c.status === 'accepted' && c.phone).map(c => ({ name: c.name, phone: c.phone })))
    : null;
  useEffect(() => {
    if (!userId || smsCache === null) return;
    const key = `smsContacts:${userId}`;
    if (persistGet(key) !== smsCache) persistSet(key, smsCache === '[]' ? null : smsCache);
  }, [userId, smsCache]);

  // --- Watch whether each of my contacts has accepted me (links/{contact}/{me}). ---
  const contactIdsKey = contactEntries.map(c => c.id).sort().join(',');
  useEffect(() => {
    // Stale keys are harmless: status is only read for current contacts,
    // and the database rules reject alerts to anyone who has not accepted.
    if (!userId || !contactIdsKey) return;
    const ids = contactIdsKey.split(',');
    const unsubs = ids.map(id =>
      onValue(
        ref(db, `links/${id}/${userId}`),
        (snap) => setAcceptedBy(prev => ({ ...prev, [id]: snap.exists() })),
        () => setAcceptedBy(prev => ({ ...prev, [id]: false })),
      )
    );
    return () => unsubs.forEach(u => u());
  }, [userId, contactIdsKey]);

  // --- Contacts & consent ---
  const addContact = useCallback(async ({ id, name, phone }: { id: string; name: string; phone?: string }) => {
    const me = userIdRef.current;
    const cleanId = id.trim();
    if (!me) throw new Error(t('You are signed out.'));
    if (!isValidSafetyId(cleanId)) throw new Error(t('That Safety ID is not valid.'));
    if (cleanId === me) throw new Error(t('You cannot add yourself.'));

    const entry: Record<string, unknown> = { name: clip(name, 60), addedAt: serverTimestamp() };
    const cleanPhone = (phone || '').replace(/[^+0-9 ()-]/g, '').slice(0, 20);
    if (cleanPhone) entry.phone = cleanPhone;

    await set(ref(db, `users/${me}/contacts/${cleanId}`), entry);
    await set(ref(db, `contactRequests/${cleanId}/${me}`), {
      fromName: clip(userNameRef.current || 'User', 60),
      timestamp: serverTimestamp(),
    });
  }, []);

  const removeContact = useCallback(async (id: string) => {
    const me = userIdRef.current;
    if (!me) return;
    await Promise.allSettled([
      remove(ref(db, `users/${me}/contacts/${id}`)),
      remove(ref(db, `contactRequests/${id}/${me}`)),
      remove(ref(db, `links/${id}/${me}`)),
    ]);
  }, []);

  const acceptContactRequest = useCallback(async (req: ContactRequest) => {
    const me = userIdRef.current;
    if (!me) return;
    await set(ref(db, `links/${me}/${req.fromUid}`), {
      name: clip(req.fromName || 'Contact', 60),
      acceptedAt: serverTimestamp(),
    });
    await remove(ref(db, `contactRequests/${me}/${req.fromUid}`));
  }, []);

  const declineContactRequest = useCallback(async (fromUid: string) => {
    const me = userIdRef.current;
    if (!me) return;
    await remove(ref(db, `contactRequests/${me}/${fromUid}`));
  }, []);

  const revokeProtection = useCallback(async (uid: string) => {
    const me = userIdRef.current;
    if (!me) return;
    await remove(ref(db, `links/${me}/${uid}`));
  }, []);

  const blockUser = useCallback(async (uid: string, name: string) => {
    const me = userIdRef.current;
    if (!me || !isValidSafetyId(uid) || uid === me) return;
    await set(ref(db, `users/${me}/blocked/${uid}`), { name: clip(name || 'Blocked user', 60), blockedAt: serverTimestamp() });
    await Promise.allSettled([
      remove(ref(db, `contactRequests/${me}/${uid}`)),   // their pending request to me
      remove(ref(db, `links/${me}/${uid}`)),             // their permission to alert me
      remove(ref(db, `users/${me}/contacts/${uid}`)),    // stop sending them my alerts
      remove(ref(db, `contactRequests/${uid}/${me}`)),
    ]);
  }, []);

  const unblockUser = useCallback(async (uid: string) => {
    const me = userIdRef.current;
    if (!me) return;
    await remove(ref(db, `users/${me}/blocked/${uid}`));
  }, []);

  const reportUser = useCallback(async (input: ReportInput, alsoBlock: boolean) => {
    const me = userIdRef.current;
    const record = buildReport(me, input, serverTimestamp());
    if (!record) throw new Error('invalid report');
    await set(push(ref(db, `users/${me}/reports`)), record);
    if (alsoBlock) await blockUser(input.uid, input.name);
  }, [blockUser]);

  // --- Messaging & alerts (only reach contacts who accepted; rules enforce this too) ---
  const sendAppMessage = useCallback(async (text: string, type: AppMessage['type'], priority?: ThreatLevel, evidenceUrl?: string, to?: string[], fromUid?: string, fixedId?: string) => {
    const me = fromUid || userIdRef.current;
    if (!me) return;
    const msgId = fixedId && /^msg_[A-Za-z0-9_]{1,100}$/.test(fixedId) ? fixedId : `msg_${Date.now()}_${randomSuffix()}`;
    const msg: Record<string, unknown> = {
      id: msgId,
      senderId: me,
      senderName: clip(userNameRef.current || auth.currentUser?.displayName || 'User', 60),
      text: clip(text, 500),
      timestamp: serverTimestamp(),
      type,
    };
    if (priority) msg.priority = priority;
    if (evidenceUrl) msg.evidenceUrl = evidenceUrl;
    const recipients = to ?? acceptedContactsRef.current.map(c => c.id);
    await Promise.allSettled([...new Set(recipients)].map(id =>
      set(ref(db, `users/${id}/messages/${msgId}`), msg).catch(err => console.warn('Message not delivered', err?.code))
    ));
  }, []);

  /** Record one contact's delivery state for the alert that is active now (ignores late answers for old alerts). */
  const setDeliveryState = useCallback((alertId: string, contactId: string, state: DeliveryState) => {
    const current = activeAlertRef.current;
    if (!current || current.alertId !== alertId) return;
    const prev = deliveryRef.current[contactId];
    if (prev === 'seen' && state !== 'seen') return; // a receipt never goes backwards
    deliveryRef.current = { ...deliveryRef.current, [contactId]: state };
    setDelivery(deliveryRef.current);
    const confirmed = Object.entries(deliveryRef.current).filter(([, s]) => s === 'sent' || s === 'seen').map(([id]) => id);
    localStorage.setItem(deliveredKey(current.fromUser), JSON.stringify(confirmed));
  }, []);

  /** Write (or re-write) my alert into one contact's inbox and track the server's answer. */
  const deliverAlertTo = useCallback((alert: AlertEvent, contactId: string) => {
    setDeliveryState(alert.alertId, contactId, 'sending');
    const loc = locationRef.current;
    const payload: Record<string, unknown> = {
      alertId: alert.alertId,
      fromUser: alert.fromUser,
      senderName: alert.senderName,
      timestamp: serverTimestamp(),
      status: 'active',
      level: alert.level,
    };
    if (loc) payload.location = locationPayload(loc);
    // update(), not set(): a re-send after a restart keeps the evidence link and the contact's "seen" receipt.
    update(ref(db, `users/${contactId}/incomingAlerts/${alert.alertId}`), payload)
      .then(() => setDeliveryState(alert.alertId, contactId, 'sent'))
      .catch(err => {
        console.warn('Alert not delivered', err?.code);
        setDeliveryState(alert.alertId, contactId, 'failed');
      });
  }, [setDeliveryState]);

  /** Hands live location to the native service (Android). The web path keeps working if it can't start. */
  const startNative = useCallback((alert: AlertEvent, hidden: boolean) => {
    startNativeSession({
      uid: alert.fromUser, alertId: alert.alertId, level: alert.level, senderName: alert.senderName,
      contacts: acceptedContactsRef.current.map(c => c.id), hidden, location: locationRef.current,
    }).then(r => {
      const current = activeAlertRef.current;
      if (!current || current.alertId !== alert.alertId) {
        // The alert ended while the service was starting.
        if (r.started) stopNativeSession(alert.alertId);
        return;
      }
      nativeActiveRef.current = r.started;
      setBackgroundSharing(r.started);
      if (!r.started && r.reason === 'no_location_permission') {
        setLocationError(t('Location permission is off. Turn it on so contacts can find you.'));
      }
    });
  }, []);

  const triggerSOS = useCallback((level: ThreatLevel = 'red', opts: SosOptions = {}) => {
    const me = userIdRef.current;
    if (!me) return;
    // An alert is already running (possibly hidden by a duress PIN): don't start a second one.
    if (activeAlertRef.current) {
      if (!opts.hidden) {
        setDuressActive(false);
        localStorage.removeItem(`duress:${me}`);
      }
      return;
    }
    if (opts.hidden) {
      setDuressActive(true);
      localStorage.setItem(`duress:${me}`, '1');
    }
    const alertId = opts.alertId && /^alert_[A-Za-z0-9]{20,64}_[0-9]{10,16}$/.test(opts.alertId) && opts.alertId.startsWith(`alert_${me}_`)
      ? opts.alertId
      : `alert_${me}_${Date.now()}`;
    const location = locationRef.current;
    const alert: AlertEvent = {
      alertId,
      fromUser: me,
      senderName: clip(userNameRef.current || 'User', 60),
      location,
      timestamp: Date.now(),
      status: 'active',
      level,
    };
    // Set the ref now, not after the next render, so a second trigger in the same moment is ignored.
    activeAlertRef.current = alert;
    deliveryRef.current = {};
    retriesRef.current = 0;
    lastSentLocationRef.current = null;
    setDelivery({});
    setActiveAlert(alert);
    localStorage.setItem(activeAlertKey(me), JSON.stringify(alert));
    localStorage.removeItem(deliveredKey(me));
    pointerSeenRef.current = null;
    // Lets this account's other phones show (and stop) the same alert instead of starting another.
    set(ref(db, `users/${me}/activeSos`), { alertId, level, startedAt: serverTimestamp(), hidden: !!opts.hidden, source: 'app' })
      .catch(err => console.warn('Active SOS pointer not saved', err?.code));
    startNative(alert, !!opts.hidden);

    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (isOffline && level === 'red' && !opts.silent && !opts.hidden) {
      const gmapsLink = location ? `https://maps.google.com/?q=${location.lat},${location.lng}` : 'Unknown location';
      let phones = acceptedContactsRef.current.map(c => c.phone).filter(Boolean).join(',');
      if (!phones) {
        // Contacts haven't loaded (opened with no connection): use the copy kept on this phone.
        try {
          const cached = JSON.parse(persistGet(`smsContacts:${me}`) || '[]') as { phone?: string }[];
          phones = cached.map(c => c.phone).filter(Boolean).join(',');
        } catch { /* corrupt cache */ }
      }
      const smsBody = `SOS! I am offline and in danger. My last location: ${gmapsLink}`;
      window.open(`sms:${phones}?body=${encodeURIComponent(smsBody)}`, '_system');
    }

    // Contacts known now get it straight away; contacts that finish loading later are picked up by the
    // delivery effect below (e.g. SOS pressed right after the app opened).
    acceptedContactsRef.current.forEach(contact => deliverAlertTo(alert, contact.id));

    sendAppMessage(
      opts.silent
        ? `${alert.senderName} sent a SILENT SOS from disguise mode. They may not be able to talk. Do not call; check their location.`
        : `${alert.senderName} triggered a ${level.toUpperCase()} alert.`,
      'alert', level,
    );

    if (level === 'red') {
      captureEvidence(me, alertId, opts.evidenceMs ?? 5000).then((url) => {
        if (!url) return;
        const current = activeAlertRef.current;
        if (!current || current.alertId !== alertId) return; // alert already ended
        Object.entries(deliveryRef.current).forEach(([contactId, state]) => {
          if (state === 'failed') return;
          update(ref(db, `users/${contactId}/incomingAlerts/${alertId}`), { evidenceUrl: url })
            .catch(err => console.warn('Evidence link not delivered', err?.code));
        });
        setActiveAlert(prev => {
          if (!prev || prev.alertId !== alertId) return prev;
          const next = { ...prev, evidenceUrl: url };
          localStorage.setItem(activeAlertKey(me), JSON.stringify(next));
          return next;
        });
        sendAppMessage('Video evidence captured.', 'fallback', 'red', url);
      });
    }
  }, [captureEvidence, sendAppMessage, deliverAlertTo, startNative]);

  // --- Deliver my active alert to every accepted contact, including ones that load or accept later. ---
  const activeAlertId = activeAlert?.alertId;
  const acceptedIdsKey = contacts.filter(c => c.status === 'accepted').map(c => c.id).sort().join(',');
  useEffect(() => {
    const alert = activeAlertRef.current;
    if (!activeAlertId || !alert || !userId || !acceptedIdsKey) return;
    acceptedIdsKey.split(',').forEach(id => {
      if (!deliveryRef.current[id]) deliverAlertTo(alert, id);
    });
    // The native service writes location to exactly the contacts who accept (or still accept) now.
    if (nativeActiveRef.current) updateNativeContacts(alert.alertId, acceptedIdsKey.split(','));
  }, [activeAlertId, acceptedIdsKey, userId, deliverAlertTo]);

  // --- Read receipts: once a copy is on the server, watch for the contact's app marking it seen. ---
  const sentIdsKey = Object.entries(delivery).filter(([, s]) => s === 'sent').map(([id]) => id).sort().join(',');
  useEffect(() => {
    const alert = activeAlertRef.current;
    if (!activeAlertId || !alert || !sentIdsKey) return;
    const unsubs = sentIdsKey.split(',').map(id =>
      onValue(
        ref(db, `users/${id}/incomingAlerts/${activeAlertId}/seen`),
        snap => { if (snap.val() === true) setDeliveryState(activeAlertId, id, 'seen'); },
        () => { /* not readable (e.g. access removed): stays "sent" */ },
      )
    );
    return () => unsubs.forEach(u => u());
  }, [activeAlertId, sentIdsKey, setDeliveryState]);

  const retryAlertDelivery = useCallback(() => {
    const alert = activeAlertRef.current;
    if (!alert || retriesRef.current >= MAX_MANUAL_RETRIES) return;
    retriesRef.current += 1;
    const accepted = new Set(acceptedContactsRef.current.map(c => c.id));
    Object.entries(deliveryRef.current).forEach(([id, state]) => {
      if (state === 'failed' && accepted.has(id)) deliverAlertTo(alert, id);
    });
  }, [deliverAlertTo]);

  /** Clears my alert on this phone only (no writes). */
  const clearLocalAlert = useCallback((current: AlertEvent) => {
    localStorage.removeItem(activeAlertKey(current.fromUser));
    localStorage.removeItem(deliveredKey(current.fromUser));
    localStorage.removeItem(`duress:${current.fromUser}`);
    activeAlertRef.current = null;
    deliveryRef.current = {};
    lastSentLocationRef.current = null;
    nativeActiveRef.current = false;
    pointerSeenRef.current = null;
    setBackgroundSharing(false);
    setDelivery({});
    setDuressActive(false);
    setActiveAlert(null);
  }, []);

  const stopSOS = useCallback(() => {
    const current = activeAlertRef.current;
    if (!current) return;
    if (userIdRef.current) {
      // Every accepted contact, including any whose copy failed on this phone but may have reached them another
      // way (the native service, another phone, the server). Stopping also removes the location: contacts keep
      // no trail after "I'm safe", and the rules refuse any late location write to a stopped alert.
      const ids = new Set([...Object.keys(deliveryRef.current), ...acceptedContactsRef.current.map(c => c.id)]);
      ids.forEach(contactId => {
        update(ref(db, `users/${contactId}/incomingAlerts/${current.alertId}`), { status: 'stopped', location: null })
          .catch(err => console.warn('Stop not delivered', err?.code));
      });
      remove(ref(db, `users/${current.fromUser}/activeSos`)).catch(() => {});
    }
    // Native also delivers the stop (and keeps retrying it later if the phone is offline).
    stopNativeSession(current.alertId);
    clearLocalAlert(current);
  }, [clearLocalAlert]);

  const verifyPin = useCallback((pin: string) => checkPin(userIdRef.current, pin), []);

  const enterDuress = useCallback((context: 'alert' | 'walk' | 'unlock' | 'contact') => {
    const me = userIdRef.current;
    if (!me) return;
    const name = clip(userNameRef.current || 'User', 60);
    sendAppMessage(
      context === 'unlock'
        ? `${name} entered their DURESS PIN to unlock Raksha. They may be forced to open the app. A hidden SOS is running. Check their location and consider calling 112.`
        : context === 'contact'
        ? `${name} entered their DURESS PIN while adding a trusted contact. They may be forced to share their location. A hidden SOS is running. Check their location and consider calling 112.`
        : `${name} entered their DURESS PIN${context === 'walk' ? ' during a safe walk' : ''}. They may be forced to cancel. Their alert is still active. Check their location and consider calling 112.`,
      'alert', 'red',
    );
    if (activeAlertRef.current) {
      setDuressActive(true);
      localStorage.setItem(`duress:${me}`, '1');
    } else {
      triggerSOS('red', { silent: true, hidden: true, evidenceMs: 10000 });
    }
  }, [sendAppMessage, triggerSOS]);

  const unlockApp = useCallback(() => setAppLocked(false), []);

  // --- App lock: ask for the Safety PIN again after Raksha has been in the background a while. ---
  useEffect(() => {
    if (!userId) return;
    let hiddenAt = 0;
    const onHide = () => { hiddenAt = Date.now(); };
    const onShow = () => {
      if (hiddenAt && Date.now() - hiddenAt >= APP_LOCK_AFTER_MS && appLockEnabled(userId)) setAppLocked(true);
      hiddenAt = 0;
    };
    const onVisibility = () => (document.visibilityState === 'hidden' ? onHide() : onShow());
    document.addEventListener('visibilitychange', onVisibility);
    const handle = Capacitor.isNativePlatform()
      ? CapApp.addListener('appStateChange', ({ isActive }) => (isActive ? onShow() : onHide()))
      : null;
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      handle?.then(h => h.remove());
    };
  }, [userId]);

  const stopIncomingAlarm = useCallback(() => {
    // Mute locally; the sender is the only one who can end their alert.
    if (!incomingAlert) return;
    setDismissedAlertIds(prev => {
      const next = new Set(prev).add(incomingAlert.alertId);
      // Remember on this device so a closed alert doesn't pop up again after reopening the app.
      localStorage.setItem(DISMISSED_KEY, JSON.stringify([...next].slice(-100)));
      return next;
    });
  }, [incomingAlert]);

  const updateLocation = useCallback((lat: number, lng: number, accuracy?: number) => {
    if (!isValidCoordinate(lat, lng)) return;
    const acc = typeof accuracy === 'number' && Number.isFinite(accuracy) ? Math.min(100000, Math.max(0, Math.round(accuracy))) : undefined;
    const loc: AlertLocation = { lat, lng, ...(acc !== undefined ? { accuracy: acc } : {}), at: Date.now() };
    locationRef.current = loc;
    const current = activeAlertRef.current;
    if (!current) return;
    if (nativeActiveRef.current) {
      // The native service writes it (with the same throttle); here it's only shown.
      setActiveAlert(prev => (prev ? { ...prev, location: loc } : prev));
      return;
    }
    // Throttled: every GPS fix would cost a database write per contact and drain the battery.
    const now = Date.now();
    if (!shouldSendLocation(lastSentLocationRef.current, loc, now)) return;
    lastSentLocationRef.current = { lat, lng, accuracy: acc, sentAt: now };
    if (userIdRef.current) {
      Object.entries(deliveryRef.current).forEach(([contactId, state]) => {
        if (state === 'failed') return;
        set(ref(db, `users/${contactId}/incomingAlerts/${current.alertId}/location`), locationPayload(loc))
          .catch(err => console.warn('Location not delivered', err?.code));
      });
    }
    setActiveAlert(prev => (prev ? { ...prev, location: loc } : prev));
  }, []);

  // --- Live location while an alert is active, whatever screen is showing
  // (including the disguise calculator). ---
  useEffect(() => {
    if (!activeAlertId) return;
    if (backgroundSharing) {
      // Android service: it keeps going with the screen locked and reports each fix here for display.
      const offLoc = onNativeLocation(f => { setLocationError(null); updateLocation(f.lat, f.lng, f.accuracy); });
      const offState = onNativeState(({ state }) => {
        if (state === 'location_permission_missing') setLocationError(t('Location permission is off. Turn it on so contacts can find you.'));
        else if (state === 'signed_out') setLocationError(t('Sign in again so Raksha can keep sharing your location.'));
        else if (state === 'retrying') setLocationError(t('No connection. Your location will be sent when the phone is back online.'));
        else if (state === 'location_sent') setLocationError(null);
        if (state === 'halted' || state === 'expired' || state === 'signed_out' || state === 'foreground_denied') {
          nativeActiveRef.current = false;
          setBackgroundSharing(false);
        }
      });
      return () => { offLoc(); offState(); };
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    const onPos = (p: GeolocationPosition) => {
      setLocationError(null);
      updateLocation(p.coords.latitude, p.coords.longitude, p.coords.accuracy);
    };
    const onErr = (e: GeolocationPositionError) => setLocationError(
      e.code === e.PERMISSION_DENIED ? t('Location permission is off. Turn it on so contacts can find you.')
        : e.code === e.POSITION_UNAVAILABLE ? t('Location is unavailable. Turn on Location (GPS) in your phone settings.')
        : t('Still trying to get your location...')
    );
    // Quick first fix, then continuous updates.
    navigator.geolocation.getCurrentPosition(onPos, onErr, { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 });
    const watchId = navigator.geolocation.watchPosition(onPos, onErr, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    return () => navigator.geolocation.clearWatch(watchId);
  }, [activeAlertId, backgroundSharing, updateLocation]);

  // --- Android: join what the native layer is already doing (after Android restarted the app, a reboot,
  // or a safe-walk SOS the alarm sent while the app was closed), or restart the service for a restored alert. ---
  useEffect(() => {
    if (!userId || !nativeAvailable()) return;
    let cancelled = false;
    getNativeState().then(state => {
      if (cancelled || !state) return;
      const native = state.session && state.session.uid === userId ? state.session : null;
      const current = activeAlertRef.current;
      if (native && !current && Date.now() - native.startedAt < ALERT_TTL_MS) {
        const adopted: AlertEvent = {
          alertId: native.alertId, fromUser: userId, senderName: clip(native.senderName || userNameRef.current || 'User', 60),
          location: native.lastFix ? { lat: native.lastFix.lat, lng: native.lastFix.lng, accuracy: native.lastFix.accuracy, at: native.lastFix.at } : null,
          timestamp: native.startedAt, status: 'active', level: native.level,
        };
        activeAlertRef.current = adopted;
        // Treat everyone it was sharing with as already holding the alert; the delivery effect re-sends (merge) anyway.
        deliveryRef.current = Object.fromEntries(native.contacts.map(id => [id, 'sent' as DeliveryState]));
        setDelivery(deliveryRef.current);
        localStorage.setItem(activeAlertKey(userId), JSON.stringify(adopted));
        if (native.hidden) { localStorage.setItem(`duress:${userId}`, '1'); setDuressActive(true); }
        setActiveAlert(adopted);
        nativeActiveRef.current = true;
        setBackgroundSharing(true);
        if (!state.running) startNative(adopted, native.hidden);
      } else if (current && native && native.alertId === current.alertId) {
        nativeActiveRef.current = true;
        setBackgroundSharing(true);
        if (!state.running) startNative(current, native.hidden);
      } else if (current && !native) {
        // Restored from this phone's storage but the service isn't running (e.g. after a restart): start it now
        // that the app is on screen, which Android allows.
        startNative(current, localStorage.getItem(`duress:${userId}`) === '1');
      }
    });
    return () => { cancelled = true; };
  }, [userId, startNative]);

  // --- The active-SOS pointer: an alert started on another of my phones, or by the server for a missed
  // safe-walk check-in, shows here too (so it can be stopped from any phone); stopping elsewhere ends it here. ---
  useEffect(() => {
    if (!userId) return;
    return onValue(ref(db, `users/${userId}/activeSos`), snap => {
      const val = snap.val() as { alertId?: string; level?: ThreatLevel; startedAt?: number; hidden?: boolean } | null;
      const current = activeAlertRef.current;
      if (!val || typeof val.alertId !== 'string') {
        if (current && pointerSeenRef.current === current.alertId) {
          // Stopped on another phone: they already told the contacts. End it here too.
          stopNativeSession(current.alertId);
          clearLocalAlert(current);
        }
        return;
      }
      if (current) {
        if (val.alertId === current.alertId) pointerSeenRef.current = current.alertId;
        return; // a different concurrent alert keeps running on its own phone
      }
      const startedAt = typeof val.startedAt === 'number' ? val.startedAt : Date.now();
      if (Date.now() - startedAt > ALERT_TTL_MS || !val.alertId.startsWith(`alert_${userId}_`)) return;
      const adopted: AlertEvent = {
        alertId: val.alertId, fromUser: userId, senderName: clip(userNameRef.current || 'User', 60),
        location: null, timestamp: startedAt, status: 'active', level: val.level === 'orange' || val.level === 'yellow' ? val.level : 'red',
      };
      activeAlertRef.current = adopted;
      pointerSeenRef.current = adopted.alertId;
      deliveryRef.current = {};
      setDelivery({});
      localStorage.setItem(activeAlertKey(userId), JSON.stringify(adopted));
      if (val.hidden) { localStorage.setItem(`duress:${userId}`, '1'); setDuressActive(true); }
      setActiveAlert(adopted);
      startNative(adopted, !!val.hidden);
    }, () => { /* not readable: nothing to do */ });
  }, [userId, startNative, clearLocalAlert]);

  const updateName = useCallback(async (name: string) => {
    const user = auth.currentUser;
    const clean = clip(name, 60);
    if (!user || !clean) throw new Error(t('Please enter your name.'));
    await updateProfile(user, { displayName: clean });
    await set(ref(db, `users/${user.uid}/profile`), { name: clean });
    setUserName(clean);
  }, []);

  const acceptConsent = useCallback(async (choices: ConsentChoices) => {
    const user = auth.currentUser;
    if (!user) return;
    // Saved on the phone at once (works offline); sent to the database now or when back online.
    const { synced } = await recordConsent(user.uid, choices);
    setConsentTick(t => t + 1);
    synced.then(() => setConsentTick(t => t + 1));
  }, []);

  // --- Send a consent accepted offline as soon as there is a connection. ---
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const flush = () => flushPendingConsent(userId).then(() => { if (!cancelled) setConsentTick(t => t + 1); });
    persistReady().then(() => { if (!cancelled && hasPendingCurrentConsent(userId)) flush(); });
    const unsub = onValue(ref(db, '.info/connected'), (snap) => {
      if (snap.val() === true && hasPendingCurrentConsent(userId)) flush();
    });
    return () => { cancelled = true; unsub(); };
  }, [userId]);
  // undefined while loading, so the consent screen never flashes before we know.
  // consentTick is read so a consent accepted on this phone (still syncing) hides the screen at once.
  const needsConsent = !!userId && consentRecord !== undefined && !consentIsCurrent(consentRecord)
    && consentTick >= 0 && !hasPendingCurrentConsent(userId);

  const logout = useCallback(async () => {
    // Logout can be tapped right after a reload, before the saved session and alert are restored
    // into state: wait for auth and fall back to what this device saved.
    await auth.authStateReady();
    const me = userIdRef.current || auth.currentUser?.uid || '';
    let alertRunning = !!activeAlertRef.current;
    let notified = Object.entries(deliveryRef.current).filter(([, st]) => st !== 'failed').map(([id]) => id);
    if (me && !alertRunning) {
      try {
        const saved = JSON.parse(localStorage.getItem(activeAlertKey(me)) || 'null') as AlertEvent | null;
        if (saved && saved.fromUser === me && saved.status === 'active' && Date.now() - saved.timestamp < ALERT_TTL_MS) {
          alertRunning = true;
          const confirmed = JSON.parse(localStorage.getItem(deliveredKey(me)) || '[]');
          if (Array.isArray(confirmed)) notified = [...notified, ...confirmed.filter((x): x is string => typeof x === 'string')];
        }
      } catch { /* ignore corrupt value */ }
    }
    // Signing out stops live location. If an alert is running (perhaps hidden by the duress PIN),
    // tell contacts instead of letting the map silently freeze. The alert itself stays active.
    if (me && alertRunning) {
      const name = clip(userNameRef.current || auth.currentUser?.displayName || 'User', 60);
      await Promise.race([
        // Everyone who got the alert (known even right after a restart) plus anyone accepted since.
        sendAppMessage(`${name} was signed out of Raksha during an active alert. Their live location has stopped updating; the last known location is in the alert. Check on them or call 112.`, 'alert', 'red', undefined, [
          ...notified,
          ...acceptedContactsRef.current.map(c => c.id),
        ], me),
        new Promise(r => setTimeout(r, 4000)),
      ]);
    }
    // Stop native sharing and forget the stored session on this phone.
    await haltNative();
    // Stop this phone receiving the signed-out person's alerts.
    await disablePush(me);
    // Forget their contacts' numbers on this phone (PIN and app lock stay, for when they sign in again).
    await persistClearUser(me, k => k.startsWith('smsContacts:'));
    // Ask for location, camera and microphone again at the next sign-in if any is still missing.
    if (me) forgetAccessAsked(me);
    signOut(auth);
  }, [sendAppMessage]);

  // Show senders by the name *this* user saved when accepting them (links/{me}/{sender}/name, which only
  // this user can write), never the name inside the payload: a contact could otherwise put any name,
  // e.g. "Mom", on an SOS alert or message.
  const trustedName = (uid: string | undefined, claimed: string | undefined) =>
    protectedPeople.find(p => p.uid === uid)?.name || claimed || 'Unknown contact';
  const shownAlert = incomingAlert && !dismissedAlertIds.has(incomingAlert.alertId) ? incomingAlert : null;
  const alertDelivery = summarizeDelivery(acceptedIdsKey ? acceptedIdsKey.split(',') : [], delivery, contactsLoaded);
  const visibleIncomingAlert = shownAlert ? { ...shownAlert, senderName: trustedName(shownAlert.fromUser, shownAlert.senderName) } : null;
  const shownInbox = inbox.map(m => (m.senderId && m.senderId !== userId ? { ...m, senderName: trustedName(m.senderId, m.senderName) } : m));

  // Receipt for the sender: mark an incoming alert "seen" once it is actually on this screen.
  const shownAlertId = shownAlert?.alertId;
  const seenMarkedRef = useRef(new Set<string>());
  useEffect(() => {
    // While the app lock covers the screen the alert isn't visible, so it isn't "opened" yet.
    if (!shownAlertId || !userId || appLocked !== false) return;
    const mark = () => {
      if (document.visibilityState !== 'visible' || seenMarkedRef.current.has(shownAlertId)) return;
      seenMarkedRef.current.add(shownAlertId);
      // "Seen" means: shown on the screen of a phone signed in to this account, with the app visible.
      set(ref(db, `users/${userId}/incomingAlerts/${shownAlertId}/seen`), true)
        .catch(err => { seenMarkedRef.current.delete(shownAlertId); console.warn('Seen receipt not saved', err?.code); });
    };
    mark();
    document.addEventListener('visibilitychange', mark);
    return () => document.removeEventListener('visibilitychange', mark);
  }, [shownAlertId, userId, appLocked]);

  return (
    <AppContext.Provider value={{
      authReady, userId, userName,
      needsVerification, emailVerified, refreshAuthUser,
      contacts, addContact, removeContact,
      contactRequests, acceptContactRequest, declineContactRequest,
      protectedPeople, revokeProtection, blockedPeople, blockUser, unblockUser, reportUser,
      // While under duress the alert keeps running but the UI is told nothing is happening.
      activeAlert: duressActive ? null : activeAlert, triggerSOS, stopSOS, locationError, backgroundSharing,
      alertDelivery, retryAlertDelivery, contactsLoaded,
      needsConsent, acceptConsent,
      pinConfigured, refreshPinState, verifyPin, enterDuress, appLocked: userId ? appLocked : false, unlockApp,
      incomingAlert: visibleIncomingAlert, stopIncomingAlarm,
      updateLocation, logout, updateName, inbox: shownInbox, sendAppMessage,
      shakeAlertActive, setShakeAlertActive, language, setLanguage,
      settings, updateSettings, disguiseActive, setDisguiseActive,
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppStore = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppStore must be used within AppProvider");
  return ctx;
};
