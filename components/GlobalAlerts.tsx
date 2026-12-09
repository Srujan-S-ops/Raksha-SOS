"use client";
import { useAppStore } from '@/lib/Store';
import { useSensors } from '@/hooks/useSensors';
import EmergencyOverlay from '@/components/EmergencyOverlay';
import IncomingAlert from '@/components/IncomingAlert';
import ShakeAlertOverlay from '@/components/ShakeAlertOverlay';

/** Alerts and hands-free triggers that must work on every screen, not just Home. */
export default function GlobalAlerts() {
  const { userId } = useAppStore();
  useSensors();
  if (!userId) return null;
  return (
    <>
      <EmergencyOverlay />
      <IncomingAlert />
      <ShakeAlertOverlay />
    </>
  );
}
