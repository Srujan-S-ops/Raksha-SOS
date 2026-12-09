/** Helpers for the device permissions Raksha relies on during an emergency. */

export type PermState = 'granted' | 'denied' | 'prompt' | 'unknown';

/** Current state without showing a popup. 'unknown' when the browser can't tell us. */
export async function checkPermission(name: 'geolocation' | 'camera' | 'microphone'): Promise<PermState> {
  try {
    const status = await navigator.permissions.query({ name: name as PermissionName });
    return status.state as PermState;
  } catch {
    return 'unknown';
  }
}

/** Shows the location popup if needed. */
export function requestLocation(): Promise<boolean> {
  return new Promise(resolve => {
    if (!navigator.geolocation) return resolve(false);
    navigator.geolocation.getCurrentPosition(() => resolve(true), () => resolve(false), { timeout: 10000 });
  });
}

/** Shows the camera + microphone popup if needed, then releases the devices immediately. */
export async function requestCameraAndMic(): Promise<boolean> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    stream.getTracks().forEach(t => t.stop());
    return true;
  } catch {
    return false;
  }
}
