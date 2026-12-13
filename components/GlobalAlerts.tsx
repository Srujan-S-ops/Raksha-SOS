"use client";
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/Store';
import { useSensors } from '@/hooks/useSensors';
import { useSafeWalkWatchdog } from '@/hooks/useSafeWalkWatchdog';
import EmergencyOverlay from '@/components/EmergencyOverlay';
import IncomingAlert from '@/components/IncomingAlert';
import ShakeAlertOverlay from '@/components/ShakeAlertOverlay';
import AccessPrimer from '@/components/AccessPrimer';
import ConsentGate from '@/components/ConsentGate';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { enablePush } from '@/lib/push';

/** Alerts and hands-free triggers that must work on every screen, not just Home. */
export default function GlobalAlerts() {
  const { userId } = useAppStore();
  const router = useRouter();
  // In the Android app, Capacitor answers every address without a file extension with
  // index.html. If the WebView ever reloads on another screen (e.g. after Android restarts it),
  // the home page would show under that address; fetch the real screen for the address instead.
  useEffect(() => {
    if (Capacitor.isNativePlatform() && window.location.pathname !== '/') router.refresh();
  }, [router]);
  useSensors();
  useSafeWalkWatchdog();
  // iOS Safari only applies :active (our press feedback) once a touch listener exists.
  useEffect(() => {
    const noop = () => {};
    document.addEventListener('touchstart', noop, { passive: true });
    return () => document.removeEventListener('touchstart', noop);
  }, []);
  // Android back button: go back a screen; on the first screen, send the app to the background
  // instead of closing it, so an alert in progress (and its location sharing) keeps running.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = App.addListener('backButton', ({ canGoBack }) => {
      const root = ['/', '/login'].includes(window.location.pathname.replace(/\.html$|\/$/, '') || '/');
      if (canGoBack && !root) window.history.back();
      else App.minimizeApp();
    });
    return () => { handle.then(h => h.remove()); };
  }, []);
  // Android app: register this phone for alert notifications once signed in.
  useEffect(() => {
    if (userId) enablePush(userId, true, () => router.push('/')).catch(e => console.warn('Push setup failed:', e));
  }, [userId, router]);
  if (!userId) return null;
  return (
    <>
      <ConsentGate />
      <AccessPrimer />
      <EmergencyOverlay />
      <IncomingAlert />
      <ShakeAlertOverlay />
    </>
  );
}
