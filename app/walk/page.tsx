"use client";
import { t } from '@/lib/i18n';
import React, { useEffect, useState } from 'react';
import { Footprints, Plus, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import { Screen, PageHeader, Content, Card, Button, Notice, ProgressRing, inputCls } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import ConfirmSafeDialog from '@/components/ConfirmSafeDialog';
import { loadWalk, saveWalk, armWalk, disarmWalk, quickFix, type Walk } from '@/lib/safeWalk';
import { nativeAvailable, openExactAlarmSettings } from '@/lib/nativeEmergency';
import { SAFE_WALK_GRACE_MS } from '@/lib/sosLogic';

const PRESETS = [10, 15, 20, 30, 45, 60];

const fmt = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export default function SafeWalkPage() {
  const { triggerSOS, sendAppMessage, userName, userId, contacts, enterDuress } = useAppStore();
  const [confirmingSafe, setConfirmingSafe] = useState(false);
  const [minutes, setMinutes] = useState(15);
  const [destination, setDestination] = useState('');
  const [walk, setWalk] = useState<Walk | null>(null);
  const [now, setNow] = useState(0);
  /** Android: false when "Alarms & reminders" is off, so the timer may ring a few minutes late with the app closed. */
  const [exactAlarms, setExactAlarms] = useState(true);
  const accepted = contacts.filter(c => c.status === 'accepted').length;
  const name = userName || 'Your contact';

  // Restore a walk that was running before the app was closed.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from device storage
    if (userId) setWalk(loadWalk(userId));
  }, [userId]);

  // Tick while a walk is running. The SOS itself is sent by useSafeWalkWatchdog (on every screen);
  // when it fires it clears the stored walk, and this screen follows.
  useEffect(() => {
    if (!walk) return;
    const tick = () => {
      setNow(Date.now());
      if (!loadWalk(userId)) setWalk(null);
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [walk, userId]);

  const remaining = walk ? walk.deadline - now : 0;
  const inGrace = !!walk && now > 0 && remaining <= 0;
  const graceLeft = inGrace ? Math.max(0, SAFE_WALK_GRACE_MS + remaining) : 0;

  const acceptedIds = contacts.filter(c => c.status === 'accepted').map(c => c.id);

  /** Arms the native alarm and the server-side check; adds the current location once there is a fix. */
  const arm = (w: Walk) => {
    armWalk(userId, w, name, acceptedIds).then(r => setExactAlarms(!nativeAvailable() || r.exact));
    quickFix().then(fix => {
      if (fix && loadWalk(userId)?.deadline === w.deadline) armWalk(userId, w, name, acceptedIds, fix);
    });
  };

  const start = () => {
    const w: Walk = { deadline: Date.now() + minutes * 60_000, destination: destination.trim().slice(0, 60), total: minutes * 60_000 };
    saveWalk(userId, w);
    setWalk(w);
    arm(w);
    sendAppMessage(`${name} started a safe walk${w.destination ? ` to ${w.destination}` : ''}. Expected to arrive in ${minutes} min.`, 'system');
  };

  const extend = () => {
    if (!walk) return;
    const deadline = Math.max(walk.deadline, Date.now()) + 5 * 60_000;
    const w = { ...walk, deadline, total: Math.max(walk.total ?? 0, deadline - Date.now()) };
    saveWalk(userId, w);
    setWalk(w);
    arm(w);
  };

  const arrived = () => {
    saveWalk(userId, null);
    disarmWalk(userId);
    setWalk(null);
    sendAppMessage(`${name} arrived safely${walk?.destination ? ` at ${walk.destination}` : ''}.`, 'system');
  };

  // Duress PIN: looks like a normal finish, but a hidden SOS starts.
  const arrivedUnderDuress = () => {
    saveWalk(userId, null);
    disarmWalk(userId);
    setWalk(null);
    enterDuress('walk');
  };

  return (
    <Screen>
      <PageHeader title={t('Safe walk')} back />
      <Content className="pt-4">
        {!walk ? (
          <>
            <div className="text-center">
              <div className="w-[72px] h-[72px] mx-auto rounded-[22px] glass-tinted flex items-center justify-center mb-5 text-safe" style={{ ['--tint' as string]: 'var(--safe)' }}>
                <Footprints className="w-8 h-8" />
              </div>
              <p className="text-secondary font-medium max-w-sm mx-auto leading-snug">
                {t('Set how long your trip should take. If you don\'t check in, your trusted contacts get an SOS with your location.')}</p>
            </div>

            <Card className="p-4 space-y-5">
              <div>
                <label htmlFor="dest" className="block text-[14px] font-semibold text-secondary mb-2">{t('Where are you going? (optional)')}</label>
                <input id="dest" value={destination} onChange={e => setDestination(e.target.value)} maxLength={60}
                       placeholder={t('e.g. Home, Office')}
                       className={inputCls} />
              </div>
              <div>
                <p id="walk-time" className="text-[14px] font-semibold text-secondary mb-2">{t('Expected time')}</p>
                <div role="radiogroup" aria-labelledby="walk-time" data-haptic="none" className="grid grid-cols-3 gap-2">
                  {PRESETS.map(m => (
                    <button key={m} role="radio" aria-checked={minutes === m} onClick={() => { if (m !== minutes) haptic.selection(); setMinutes(m); }}
                            className={`min-h-[48px] rounded-[14px] text-[15px] font-bold tabular-nums transition-colors ${minutes === m ? 'bg-ink text-on-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_8px_18px_-10px_rgb(14_18_48/0.6)]' : 'chip'}`}>
                      {t('{count} min', { count: m })}
                    </button>
                  ))}
                </div>
              </div>
            </Card>

            {accepted === 0 && (
              <Notice tone="warn">{t('No trusted contact has accepted yet, so nobody would be alerted.')}</Notice>
            )}
            <Button variant="safe" onClick={start} disabled={!userId}>{t('Start {count}-minute walk', { count: minutes })}</Button>
            <p className="text-[13px] text-tertiary text-center leading-snug">
              {nativeAvailable()
                ? t('The timer keeps running with Raksha closed. If your phone is off or offline when time is up, Raksha’s server alerts your contacts a few minutes later.')
                : t('Keep this page open. If your phone is offline or the page is closed when time is up, Raksha’s server alerts your contacts a few minutes later.')}
            </p>
          </>
        ) : inGrace ? (
          <div className="text-center pt-4">
            <h2 className="t-title">{t('Are you safe?')}</h2>
            <p className="text-secondary font-medium mt-2">{t('Your time is up. SOS will be sent in')}</p>
            <div className="flex justify-center my-7">
              <ProgressRing value={graceLeft / SAFE_WALK_GRACE_MS} size={200} stroke={10} color="var(--warn)">
                <ShieldAlert className="w-8 h-8 text-warn" />
                <span className="t-hero text-[48px] text-warn tabular-nums mt-1">{Math.ceil(graceLeft / 1000)}s</span>
              </ProgressRing>
            </div>
            <div className="space-y-3">
              <Button variant="safe" onClick={() => setConfirmingSafe(true)}><CheckCircle2 className="w-5 h-5" /> {t('I\'m safe')}</Button>
              <Button variant="secondary" onClick={extend}><Plus className="w-5 h-5" /> {t('I need 5 more minutes')}</Button>
            </div>
          </div>
        ) : (
          <div className="text-center pt-4">
            <p className="text-secondary font-semibold">{walk.destination ? t('Walking to {place}', { place: walk.destination }) : t('Safe walk in progress')}</p>
            <div className="flex justify-center my-7">
              {/* The ring is the real time left: it empties exactly as the deadline approaches. */}
              <ProgressRing
                value={remaining / Math.max(walk.total ?? remaining, 1)}
                size={240} stroke={12}
                color={remaining < 120_000 ? 'var(--warn)' : 'var(--safe)'}
              >
                <span role="timer" aria-live="off" className={`t-hero text-[56px] tabular-nums ${remaining < 120_000 ? 'text-warn' : 'text-safe'}`}>{fmt(remaining)}</span>
                <span className="t-caption text-tertiary font-semibold mt-1">{t('left to check in')}</span>
              </ProgressRing>
            </div>
            {!exactAlarms && (
              <button onClick={() => openExactAlarmSettings()} className="t-caption font-semibold text-warn rounded-[16px] p-3.5 mb-4 w-full text-left" style={{ background: 'color-mix(in srgb, var(--warn) 12%, transparent)' }}>
                {t('Android may ring this timer a few minutes late while Raksha is closed. Tap to allow "Alarms & reminders" for Raksha.')}</button>
            )}
            <p className="text-[14px] font-medium text-tertiary mb-8">
              {accepted === 1 ? t('1 contact will be alerted if you don\'t check in.') : accepted > 1 ? t('{count} contacts will be alerted if you don\'t check in.', { count: accepted }) : t('No contacts will be alerted.')}
            </p>
            <div className="space-y-3">
              <Button variant="safe" onClick={() => setConfirmingSafe(true)}><CheckCircle2 className="w-5 h-5" /> {t('I\'ve arrived safely')}</Button>
              <Button variant="secondary" onClick={extend}><Plus className="w-5 h-5" /> {t('Add 5 minutes')}</Button>
              <Button variant="danger" onClick={() => triggerSOS('red')}><ShieldAlert className="w-5 h-5" /> {t('Send SOS now')}</Button>
            </div>
          </div>
        )}
      </Content>
      <ConfirmSafeDialog
        open={confirmingSafe}
        title={t('End safe walk?')}
        description={t('Your contacts will be told you arrived safely.')}
        onSafe={() => { setConfirmingSafe(false); arrived(); }}
        onDuress={() => { setConfirmingSafe(false); arrivedUnderDuress(); }}
        onCancel={() => setConfirmingSafe(false)}
      />
    </Screen>
  );
}
