"use client";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import { onAuthStateChanged, signOut, updateProfile } from 'firebase/auth';
import { ref, onValue, set, update, remove, serverTimestamp, query, orderByChild, limitToLast, startAt } from 'firebase/database';
import { LEGAL } from '@/lib/legal';
import { useAudioVault } from '@/hooks/useAudioVault';
import { checkPin, loadPins, PinResult } from '@/lib/pin';
import { disablePush } from '@/lib/push';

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

export type AlertEvent = {
  alertId: string;
  fromUser: string;
  senderName: string;
  location: { lat: number; lng: number } | null;
  timestamp: number;
  status: 'active' | 'stopped';
  level: ThreatLevel;
  evidenceUrl?: string;
};

interface AppContextType {
  authReady: boolean;
  /** Signed in but email or phone not yet verified: the app stays on /verify until both are. */
  needsVerification: boolean;
  emailVerified: boolean;
  phoneVerified: boolean;
  /** Re-read the signed-in user (after opening the email link or confirming the SMS code). */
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
  activeAlert: AlertEvent | null;
  /**
   * silent: no screens/SMS app opened (used by the disguise calculator).
   * hidden: the alert runs but the UI acts as if nothing is happening (duress).
   */
  triggerSOS: (level?: ThreatLevel, opts?: { silent?: boolean; hidden?: boolean; evidenceMs?: number }) => void;
  /** Signed in but hasn't accepted the current Terms/Privacy version (or confirmed their age). */
  needsConsent: boolean;
  acceptConsent: () => Promise<void>;
  /** True when a Safety PIN is set on this device. */
  pinConfigured: boolean;
  /** Re-read PIN state after the PIN settings change. */
  refreshPinState: () => void;
  verifyPin: (pin: string) => Promise<PinResult>;
  /** Duress PIN entered: hide the alert on screen but keep it running, and warn contacts. */
  enterDuress: (context: 'alert' | 'walk') => void;
  locationError: string | null;
  stopSOS: () => void;
  incomingAlert: AlertEvent | null;
  stopIncomingAlarm: () => void;
  updateLocation: (lat: number, lng: number) => void;
  logout: () => void;
  /** Change the display name shown to contacts on new alerts and messages. */
  updateName: (name: string) => Promise<void>;
  inbox: AppMessage[];
  sendAppMessage: (text: string, type: AppMessage['type'], priority?: ThreatLevel, evidenceUrl?: string) => void;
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

const AppContext = createContext<AppContextType | null>(null);

const PUBLIC_PATHS = ['/login', '/signup', '/privacy', '/terms', '/delete-account', '/about'];
/** Pages an unverified account may still open. */
const VERIFY_PATHS = ['/verify', ...PUBLIC_PATHS];

/** Firebase Auth UIDs are 28 alphanumeric chars; allow a little slack but nothing exotic. */
export const isValidSafetyId = (id: string) => /^[A-Za-z0-9]{20,64}$/.test(id);

/** Alerts older than this are treated as over (e.g. the sender's phone died before they could stop it). */
export const ALERT_TTL_MS = 12 * 60 * 60 * 1000;
/** Newest inbox messages kept in sync; older ones stay stored but are not downloaded. */
export const INBOX_LIMIT = 50;
const DISMISSED_KEY = 'dismissedAlerts';
const activeAlertKey = (uid: string) => `activeAlert:${uid}`;

const clip = (s: string, max: number) => s.trim().slice(0, max);
const randomSuffix = () => Math.random().toString(36).slice(2, 8);

export const AppProvider = ({ children }: { children: React.ReactNode }) => {
  const [authReady, setAuthReady] = useState(false);
  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [contactEntries, setContactEntries] = useState<Omit<Contact, 'status'>[]>([]);
  const [acceptedBy, setAcceptedBy] = useState<Record<string, boolean>>({});
  const [contactRequests, setContactRequests] = useState<ContactRequest[]>([]);
  const [protectedPeople, setProtectedPeople] = useState<ProtectedPerson[]>([]);
  const [blockedPeople, setBlockedPeople] = useState<BlockedPerson[]>([]);
  const [consentVersion, setConsentVersion] = useState<string | null | undefined>(undefined);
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
  const { captureEvidence } = useAudioVault();

  const router = useRouter();
  const pathname = usePathname();

  const contacts: Contact[] = contactEntries.map(c => ({
    ...c,
    status: acceptedBy[c.id] ? 'accepted' : 'pending',
  }));

  // Refs so long-lived callbacks always see fresh values (synced after each render).
  const acceptedContactsRef = useRef<Contact[]>([]);
  const userIdRef = useRef('');
  const userNameRef = useRef('');
  const activeAlertRef = useRef<AlertEvent | null>(null);
  const locationRef = useRef<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    acceptedContactsRef.current = contacts.filter(c => c.status === 'accepted');
    userIdRef.current = userId;
    userNameRef.current = userName;
    activeAlertRef.current = activeAlert;
  });

  // --- Auth: subscribe once, not on every navigation. ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUserId(user?.uid ?? '');
      setUserName(user ? clip(user.displayName || 'User', 60) : '');
      setEmailVerified(!!user?.emailVerified);
      setPhoneVerified(!!user?.phoneNumber);
      setAuthReady(true);
      if (!user) {
        setContactEntries([]);
        setAcceptedBy({});
        setContactRequests([]);
        setProtectedPeople([]);
        setBlockedPeople([]);
        setInbox([]);
        setIncomingAlert(null);
        setActiveAlert(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // --- Remember the chosen language on this device. ---
  useEffect(() => {
    const saved = localStorage.getItem('language');
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of device preferences
    if (saved) setLanguageState(saved);
    try {
      const savedSettings = JSON.parse(localStorage.getItem('settings') || '{}');
      setSettings({ ...DEFAULT_SETTINGS, ...savedSettings });
      const dismissed = JSON.parse(localStorage.getItem(DISMISSED_KEY) || '[]');
      if (Array.isArray(dismissed)) setDismissedAlertIds(new Set(dismissed.filter(x => typeof x === 'string')));
    } catch { /* ignore corrupt value */ }
  }, []);
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings(prev => {
      const next = { ...prev, ...patch };
      localStorage.setItem('settings', JSON.stringify(next));
      return next;
    });
  }, []);
  const setLanguage = useCallback((lang: string) => {
    setLanguageState(lang);
    localStorage.setItem('language', lang);
  }, []);

  const refreshAuthUser = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    await user.reload();
    // New ID token so the server also sees the verified email and phone.
    await user.getIdToken(true).catch(() => {});
    setEmailVerified(!!auth.currentUser?.emailVerified);
    setPhoneVerified(!!auth.currentUser?.phoneNumber);
  }, []);
  const needsVerification = !!userId && !(emailVerified && phoneVerified);

  // --- Route guard. ---
  useEffect(() => {
    if (!authReady) return;
    if (!userId && !PUBLIC_PATHS.includes(pathname)) {
      router.replace('/login');
    } else if (needsVerification && !VERIFY_PATHS.includes(pathname)) {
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
      setConsentVersion((snap.val() as { terms?: string } | null)?.terms ?? null);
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

    return () => {
      unsubs.forEach(u => u());
      setConsentVersion(undefined);
    };
  }, [userId]);

  const refreshPinState = useCallback(() => {
    setPinConfigured(!!userIdRef.current && !!loadPins(userIdRef.current));
  }, []);

  // --- If the app was closed during my own alert, carry on with it (keeps location flowing). ---
  useEffect(() => {
    if (!userId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- device-local PIN / duress state for this user
    setPinConfigured(!!loadPins(userId));
    setDuressActive(localStorage.getItem(`duress:${userId}`) === '1');
    try {
      const saved = JSON.parse(localStorage.getItem(activeAlertKey(userId)) || 'null') as AlertEvent | null;
      if (saved && saved.fromUser === userId && Date.now() - saved.timestamp < ALERT_TTL_MS) {
        setActiveAlert(prev => prev ?? saved);
      } else if (saved) {
        localStorage.removeItem(activeAlertKey(userId));
      }
    } catch { /* ignore corrupt value */ }
  }, [userId]);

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
    if (!me) throw new Error('You are signed out.');
    if (!isValidSafetyId(cleanId)) throw new Error('That Safety ID is not valid.');
    if (cleanId === me) throw new Error('You cannot add yourself.');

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

  // --- Messaging & alerts (only reach contacts who accepted; rules enforce this too) ---
  const sendAppMessage = useCallback((text: string, type: AppMessage['type'], priority?: ThreatLevel, evidenceUrl?: string) => {
    const me = userIdRef.current;
    if (!me) return;
    const msgId = `msg_${Date.now()}_${randomSuffix()}`;
    const msg: Record<string, unknown> = {
      id: msgId,
      senderId: me,
      senderName: clip(userNameRef.current || 'User', 60),
      text: clip(text, 500),
      timestamp: serverTimestamp(),
      type,
    };
    if (priority) msg.priority = priority;
    if (evidenceUrl) msg.evidenceUrl = evidenceUrl;
    acceptedContactsRef.current.forEach(contact => {
      set(ref(db, `users/${contact.id}/messages/${msgId}`), msg).catch(err => console.warn('Message not delivered', err?.code));
    });
  }, []);

  const triggerSOS = useCallback((level: ThreatLevel = 'red', opts: { silent?: boolean; hidden?: boolean; evidenceMs?: number } = {}) => {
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
    const alertId = `alert_${me}_${Date.now()}`;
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
    setActiveAlert(alert);
    localStorage.setItem(activeAlertKey(me), JSON.stringify(alert));

    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (isOffline && level === 'red' && !opts.silent && !opts.hidden) {
      const gmapsLink = location ? `https://maps.google.com/?q=${location.lat},${location.lng}` : 'Unknown location';
      const phones = acceptedContactsRef.current.map(c => c.phone).filter(Boolean).join(',');
      const smsBody = `SOS! I am offline and in danger. My last location: ${gmapsLink}`;
      window.open(`sms:${phones}?body=${encodeURIComponent(smsBody)}`, '_system');
    }

    const payload: Record<string, unknown> = { ...alert, timestamp: serverTimestamp() };
    if (!location) delete payload.location;
    acceptedContactsRef.current.forEach(contact => {
      set(ref(db, `users/${contact.id}/incomingAlerts/${alertId}`), payload)
        .catch(err => console.warn('Alert not delivered', err?.code));
    });

    sendAppMessage(
      opts.silent
        ? `${alert.senderName} sent a SILENT SOS from disguise mode. They may not be able to talk. Do not call; check their location.`
        : `${alert.senderName} triggered a ${level.toUpperCase()} alert.`,
      'alert', level,
    );

    if (level === 'red') {
      captureEvidence(me, alertId, opts.evidenceMs ?? 5000).then((url) => {
        if (!url) return;
        acceptedContactsRef.current.forEach(contact => {
          update(ref(db, `users/${contact.id}/incomingAlerts/${alertId}`), { evidenceUrl: url })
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
  }, [captureEvidence, sendAppMessage]);

  const stopSOS = useCallback(() => {
    const current = activeAlertRef.current;
    if (!current) return;
    if (userIdRef.current) {
      acceptedContactsRef.current.forEach(contact => {
        set(ref(db, `users/${contact.id}/incomingAlerts/${current.alertId}/status`), 'stopped')
          .catch(err => console.warn('Stop not delivered', err?.code));
      });
    }
    localStorage.removeItem(activeAlertKey(current.fromUser));
    localStorage.removeItem(`duress:${current.fromUser}`);
    setDuressActive(false);
    setActiveAlert(null);
  }, []);

  const verifyPin = useCallback((pin: string) => checkPin(userIdRef.current, pin), []);

  const enterDuress = useCallback((context: 'alert' | 'walk') => {
    const me = userIdRef.current;
    if (!me) return;
    const name = clip(userNameRef.current || 'User', 60);
    sendAppMessage(
      `${name} entered their DURESS PIN${context === 'walk' ? ' during a safe walk' : ''}. They may be forced to cancel. Their alert is still active. Check their location and consider calling 112.`,
      'alert', 'red',
    );
    if (activeAlertRef.current) {
      setDuressActive(true);
      localStorage.setItem(`duress:${me}`, '1');
    } else {
      triggerSOS('red', { silent: true, hidden: true, evidenceMs: 10000 });
    }
  }, [sendAppMessage, triggerSOS]);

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

  const updateLocation = useCallback((lat: number, lng: number) => {
    locationRef.current = { lat, lng };
    const current = activeAlertRef.current;
    if (!current) return;
    if (userIdRef.current) {
      acceptedContactsRef.current.forEach(c => {
        set(ref(db, `users/${c.id}/incomingAlerts/${current.alertId}/location`), { lat, lng })
          .catch(err => console.warn('Location not delivered', err?.code));
      });
    }
    setActiveAlert(prev => (prev ? { ...prev, location: { lat, lng } } : prev));
  }, []);

  // --- Live location while an alert is active, whatever screen is showing
  // (including the disguise calculator). ---
  const activeAlertId = activeAlert?.alertId;
  useEffect(() => {
    if (!activeAlertId || typeof navigator === 'undefined' || !navigator.geolocation) return;
    const onPos = (p: GeolocationPosition) => {
      setLocationError(null);
      updateLocation(p.coords.latitude, p.coords.longitude);
    };
    const onErr = (e: GeolocationPositionError) => setLocationError(
      e.code === e.PERMISSION_DENIED ? 'Location permission is off. Turn it on so contacts can find you.' : 'Still trying to get your location...'
    );
    // Quick first fix, then continuous updates.
    navigator.geolocation.getCurrentPosition(onPos, onErr, { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 });
    const watchId = navigator.geolocation.watchPosition(onPos, onErr, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    return () => navigator.geolocation.clearWatch(watchId);
  }, [activeAlertId, updateLocation]);

  const updateName = useCallback(async (name: string) => {
    const user = auth.currentUser;
    const clean = clip(name, 60);
    if (!user || !clean) throw new Error('Please enter your name.');
    await updateProfile(user, { displayName: clean });
    await set(ref(db, `users/${user.uid}/profile`), { name: clean });
    setUserName(clean);
  }, []);

  const acceptConsent = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    await set(ref(db, `users/${user.uid}/consent`), { terms: LEGAL.termsVersion, adult: true, acceptedAt: serverTimestamp() });
  }, []);
  // undefined while loading, so the consent screen never flashes before we know.
  const needsConsent = !!userId && consentVersion !== undefined && consentVersion !== LEGAL.termsVersion;

  const logout = useCallback(async () => {
    // Stop this phone receiving the signed-out person's alerts.
    await disablePush(userIdRef.current);
    signOut(auth);
  }, []);

  // Show senders by the name *this* user saved when accepting them (links/{me}/{sender}/name, which only
  // this user can write), never the name inside the payload: a contact could otherwise put any name,
  // e.g. "Mom", on an SOS alert or message.
  const trustedName = (uid: string | undefined, claimed: string | undefined) =>
    protectedPeople.find(p => p.uid === uid)?.name || claimed || 'Unknown contact';
  const shownAlert = incomingAlert && !dismissedAlertIds.has(incomingAlert.alertId) ? incomingAlert : null;
  const visibleIncomingAlert = shownAlert ? { ...shownAlert, senderName: trustedName(shownAlert.fromUser, shownAlert.senderName) } : null;
  const shownInbox = inbox.map(m => (m.senderId && m.senderId !== userId ? { ...m, senderName: trustedName(m.senderId, m.senderName) } : m));

  return (
    <AppContext.Provider value={{
      authReady, userId, userName,
      needsVerification, emailVerified, phoneVerified, refreshAuthUser,
      contacts, addContact, removeContact,
      contactRequests, acceptContactRequest, declineContactRequest,
      protectedPeople, revokeProtection, blockedPeople, blockUser, unblockUser,
      // While under duress the alert keeps running but the UI is told nothing is happening.
      activeAlert: duressActive ? null : activeAlert, triggerSOS, stopSOS, locationError,
      needsConsent, acceptConsent,
      pinConfigured, refreshPinState, verifyPin, enterDuress,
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
