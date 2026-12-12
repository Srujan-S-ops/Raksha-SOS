"use client";
import React, { useState } from 'react';
import { useAppStore } from '@/lib/Store';
import { usePresence } from '@/hooks/usePresence';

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
  const { pinConfigured, verifyPin } = useAppStore();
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
    if (result === 'safe') onSafe();
    else if (result === 'duress') onDuress(); // indistinguishable from success on screen
    else {
      setPin('');
      setError('Wrong PIN. Try again.');
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="safe-title" className={`fixed inset-0 z-[950] bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 ${closing ? 'anim-scrim-out pointer-events-none' : 'anim-scrim-in'}`}>
      <form onSubmit={submit} className={`w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 pb-safe shadow-2xl ${closing ? 'anim-sheet-out' : 'anim-sheet-in'}`}>
        <h2 id="safe-title" className="text-xl font-bold">{title}</h2>
        <p className="text-slate-400 text-sm mt-1">{description}</p>

        {pinConfigured && (
          <>
            <label htmlFor="safe-pin" className="block text-sm text-slate-300 mt-5 mb-2">Enter your Safety PIN</label>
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
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-center text-2xl tracking-[0.5em] outline-none focus:border-emerald-500"
            />
            {error && <p role="alert" className="text-sm text-red-300 mt-2">{error}</p>}
          </>
        )}

        <div className="mt-6 space-y-3">
          <button type="submit" disabled={checking || (pinConfigured && pin.length < 4)}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold disabled:opacity-50">
            {checking ? 'Checking…' : "Yes, I'm safe"}
          </button>
          <button type="button" onClick={onCancel} className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 font-semibold">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
