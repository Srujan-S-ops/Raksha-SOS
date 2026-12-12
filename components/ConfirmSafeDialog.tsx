"use client";
import React, { useState } from 'react';
import { useAppStore } from '@/lib/Store';
import { usePresence } from '@/hooks/usePresence';
import { pinLockoutMs } from '@/lib/sosLogic';

/** Wrong-PIN count survives closing the dialog or reloading, so guessing can't be reset. */
const failsKey = (uid: string) => `pinFails:${uid}`;
type Fails = { count: number; until: number };
function loadFails(uid: string): Fails {
  try {
    const v = JSON.parse(localStorage.getItem(failsKey(uid)) || 'null');
    if (v && typeof v.count === 'number' && typeof v.until === 'number') return v;
  } catch { /* corrupt */ }
  return { count: 0, until: 0 };
}

/**
 * "I'm safe" confirmation. With a Safety PIN set, the PIN is required.
 * The duress PIN looks exactly like success to anyone watching (onDuress),
 * while the alert quietly continues.
 */
export default function ConfirmSafeDialog({ open, title, description, onSafe, onDuress, onCancel }: {
  open: boolean;
  title: string;
  description: string;
  onSafe: () => void;
  onDuress: () => void;
  onCancel: () => void;
}) {
  const { mounted, closing } = usePresence(open);
  if (!mounted) return null;
  return <DialogBody closing={closing} title={title} description={description} onSafe={onSafe} onDuress={onDuress} onCancel={onCancel} />;
}

function DialogBody({ closing, title, description, onSafe, onDuress, onCancel }: {
  closing: boolean; title: string; description: string; onSafe: () => void; onDuress: () => void; onCancel: () => void;
}) {
  const { pinConfigured, verifyPin, userId } = useAppStore();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (closing) return; // already leaving; ignore a second submit
    if (!pinConfigured) return onSafe();
    setChecking(true);
    const result = await verifyPin(pin);
    setChecking(false);
    const fails = loadFails(userId);
    // The duress PIN always works, even while locked out: it must never fail someone who is being forced.
    if (result === 'duress') { localStorage.removeItem(failsKey(userId)); onDuress(); return; } // looks like success
    const waitMs = fails.until - Date.now();
    if (waitMs > 0) {
      setPin('');
      setError(`Too many wrong PINs. Try again in ${Math.ceil(waitMs / 1000)} seconds.`);
      return;
    }
    if (result === 'safe') { localStorage.removeItem(failsKey(userId)); onSafe(); return; }
    const count = fails.count + 1;
    const lock = pinLockoutMs(count);
    localStorage.setItem(failsKey(userId), JSON.stringify({ count, until: Date.now() + lock }));
    setPin('');
    setError(lock ? `Wrong PIN. Wait ${Math.ceil(lock / 1000)} seconds before trying again.` : 'Wrong PIN. Try again.');
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="safe-title" className={`fixed inset-0 z-[950] bg-[var(--scrim)] flex items-end sm:items-center justify-center p-4 ${closing ? 'anim-scrim-out pointer-events-none' : 'anim-scrim-in'}`}>
      <form onSubmit={submit} className={`w-full max-w-sm glass rounded-[30px] p-6 pb-safe ${closing ? 'anim-sheet-out' : 'anim-sheet-in'}`}>
        <h2 id="safe-title" className="text-[22px] font-bold tracking-[-0.02em]">{title}</h2>
        <p className="text-secondary text-[15px] mt-1">{description}</p>

        {pinConfigured && (
          <>
            <label htmlFor="safe-pin" className="block text-[14px] text-secondary mt-5 mb-2">Enter your Safety PIN</label>
            <input
              id="safe-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              pattern="\d*"
              maxLength={6}
              autoFocus
              value={pin}
              onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setError(''); }}
              className="w-full field rounded-xl px-4 py-3 text-center text-2xl tracking-[0.5em]"
            />
            {error && <p role="alert" className="text-[14px] text-sos mt-2">{error}</p>}
          </>
        )}

        <div className="mt-6 space-y-3">
          <button type="submit" disabled={checking || (pinConfigured && pin.length < 4)}
                  className="w-full py-3.5 rounded-2xl bg-safe text-white font-semibold disabled:opacity-40">
            {checking ? 'Checking…' : "Yes, I'm safe"}
          </button>
          <button type="button" onClick={onCancel} className="w-full py-3.5 rounded-2xl chip font-semibold">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
