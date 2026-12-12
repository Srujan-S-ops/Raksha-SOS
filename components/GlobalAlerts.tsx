"use client";
import { useEffect } from 'react';
import { useAppStore } from '@/lib/Store';
import { useSensors } from '@/hooks/useSensors';
import EmergencyOverlay from '@/components/EmergencyOverlay';
import IncomingAlert from '@/components/IncomingAlert';
import ShakeAlertOverlay from '@/components/ShakeAlertOverlay';
import ConsentGate from '@/components/ConsentGate';

/** Alerts and hands-free triggers that must work on every screen, not just Home. */
export default function GlobalAlerts() {
  const { userId } = useAppStore();
  useSensors();
  // iOS Safari only applies :active (our press feedback) once a touch listener exists.
  useEffect(() => {
    const noop = () => {};
    document.addEventListener('touchstart', noop, { passive: true });
    return () => document.removeEventListener('touchstart', noop);
  }, []);
  if (!userId) return null;
  return (
    <>
      <ConsentGate />
      <EmergencyOverlay />
      <IncomingAlert />
      <ShakeAlertOverlay />
    </>
  );
}
