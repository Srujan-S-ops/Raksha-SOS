"use client";
import { t } from '@/lib/i18n';
import React, { useState } from 'react';
import { useAppStore } from '@/lib/Store';
import { usePresence } from '@/hooks/usePresence';
import { attemptPin } from '@/lib/pin';
import { Button, inputCls } from '@/components/ui';
import { haptic } from '@/lib/haptics';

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
  const { pinConfigured, userId } = useAppStore();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (closing || checking) return; // already leaving or checking; ignore a second submit
    if (!pinConfigured) { haptic.sosStopped(); return onSafe(); }
    setChecking(true);
    const attempt = await attemptPin(userId, pin);
    setChecking(false);
    // Duress and safe get identical feedback (sound, haptic, visuals): duress must look like success.
    if (attempt.result === 'duress') { haptic.sosStopped(); onDuress(); return; }
    if (attempt.result === 'safe') { haptic.sosStopped(); onSafe(); return; }
    setPin('');
    haptic.error();
    if (attempt.result === 'locked') {
      setError(t('Too many wrong PINs. Try again in {seconds} seconds.', { seconds: Math.ceil(attempt.waitMs / 1000) }));
      return;
    }
    setError(attempt.waitMs ? t('Wrong PIN. Wait {seconds} seconds before trying again.', { seconds: Math.ceil(attempt.waitMs / 1000) }) : t('Wrong PIN. Try again.'));
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="safe-title" className={`fixed inset-0 z-[950] bg-[var(--scrim)] flex items-end sm:items-center justify-center sm:p-4 ${closing ? 'anim-scrim-out pointer-events-none' : 'anim-scrim-in'}`}>
      {/* Not swipe- or tap-dismissible: ending an alert must always be a deliberate choice. */}
      <form onSubmit={submit} className={`w-full sm:max-w-sm glass-elevated rounded-t-[32px] sm:rounded-[32px] px-6 pt-3 pb-safe ${closing ? 'anim-sheet-out' : 'anim-sheet-in'}`}>
        <div aria-hidden className="mx-auto mb-5 w-10 h-[5px] rounded-full bg-fill-strong" />
        <h2 id="safe-title" className="t-headline text-[24px]">{title}</h2>
        <p className="text-secondary text-[15px] mt-1.5 leading-snug">{description}</p>

        {pinConfigured && (
          <>
            <label htmlFor="safe-pin" className="block text-[14px] font-semibold text-secondary mt-6 mb-2">{t('Enter your Safety PIN')}</label>
            <input
              id="safe-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              pattern="\d*"
              maxLength={6}
              autoFocus
              value={pin}
              // Read-only while the PIN is checked: the box is cleared afterwards, so typing would be lost.
              readOnly={checking}
              aria-invalid={!!error || undefined}
              onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setError(''); }}
              className={`${inputCls} text-center text-[26px] tracking-[0.5em] font-bold placeholder:tracking-normal`}
            />
            {error && <p role="alert" className="text-[14px] font-semibold text-sos mt-2.5">{error}</p>}
          </>
        )}

        <div className="mt-7 mb-4 space-y-3">
          <Button type="submit" variant="safe" loading={checking} disabled={pinConfigured && pin.length < 4}>
            {checking ? t('Checking…') : t('Yes, I\'m safe')}
          </Button>
          <Button type="button" variant="secondary" onClick={onCancel}>
            {t('Cancel')}</Button>
        </div>
      </form>
    </div>
  );
}
