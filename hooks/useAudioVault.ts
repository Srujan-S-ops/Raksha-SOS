import { useState, useCallback } from 'react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '@/lib/firebase';

const MAX_UPLOAD_BYTES = 14 * 1024 * 1024; // keep under the 15 MB limit in storage.rules

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4', 'audio/webm', 'audio/mp4'];
  return candidates.find(t => MediaRecorder.isTypeSupported(t));
}

async function getStream(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true, video: { facingMode: 'user' } });
  } catch {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    } catch {
      // Last resort: audio only is still useful evidence.
      return await navigator.mediaDevices.getUserMedia({ audio: true });
    }
  }
}

/**
 * Records a short clip during a RED alert and uploads it to Firebase Storage at
 * evidence/{uid}/{alertId}. Returns the tokenised download URL, which is only
 * shared with contacts who accepted this user's trust request.
 */
export function useAudioVault() {
  const [isRecording, setIsRecording] = useState(false);

  const captureEvidence = useCallback(async (uid: string, alertId: string, durationMs = 5000): Promise<string | null> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return null;

    let stream: MediaStream;
    try {
      stream = await getStream();
    } catch (err) {
      console.warn('Evidence capture unavailable (permission denied or no device).', err);
      return null;
    }

    const mimeType = pickMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    } catch (err) {
      stream.getTracks().forEach(t => t.stop());
      console.warn('MediaRecorder not supported.', err);
      return null;
    }

    const chunks: BlobPart[] = [];
    const blob = await new Promise<Blob>((resolve) => {
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        setIsRecording(false);
        resolve(new Blob(chunks, { type: recorder.mimeType || 'video/webm' }));
      };
      recorder.start();
      setIsRecording(true);
      setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); }, durationMs);
    });

    if (blob.size === 0 || blob.size > MAX_UPLOAD_BYTES) {
      console.warn('Evidence clip empty or too large; not uploaded.', blob.size);
      return null;
    }

    try {
      const contentType = (blob.type || 'video/webm').split(';')[0];
      const ext = contentType.endsWith('mp4') ? 'mp4' : 'webm';
      const fileRef = ref(storage, `evidence/${uid}/${alertId}.${ext}`);
      await uploadBytes(fileRef, blob, { contentType });
      return await getDownloadURL(fileRef);
    } catch (err) {
      console.warn('Evidence upload failed.', err);
      return null;
    }
  }, []);

  return { captureEvidence, isRecording };
}
