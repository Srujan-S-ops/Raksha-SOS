"use client";
import { t } from '@/lib/i18n';
import React, { useEffect, useState } from 'react';
import { Sheet, Button, inputCls } from '@/components/ui';
import { useAppStore } from '@/lib/Store';
import { REPORT_DETAILS_MAX, REPORT_REASONS, type ReportContext, type ReportReason } from '@/lib/report';

/** Who is being reported, and where they reached me. */
export type ReportTarget = { uid: string; name: string; context: ReportContext };

/** Reason labels, each written out in t() so the translation check finds them. */
const reasonLabel = (r: ReportReason) => ({
  spam: t('Spam or unwanted requests'),
  harassment: t('Harassment, threats or abuse'),
  inappropriate: t('Inappropriate name, message or clip'),
  impersonation: t('Pretending to be someone else'),
  other: t('Something else'),
})[r];

/**
 * Report another user. The report is saved for the operator to review; the person reported is not told
 * who reported them. Blocking them at the same time is ticked by default.
 * `onDone(message)` is called with a confirmation to show, or null when cancelled.
 */
export default function ReportSheet({ target, onDone }: { target: ReportTarget | null; onDone: (message: string | null) => void }) {
  const { reportUser } = useAppStore();
  const [reason, setReason] = useState<ReportReason | ''>('');
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!target) return;
    /* eslint-disable react-hooks/set-state-in-effect -- start each report with an empty form */
    setReason('');
    setDetails('');
    setAlsoBlock(true);
    setError('');
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [target]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target || !reason || sending) return;
    setSending(true);
    setError('');
    try {
      await reportUser({ uid: target.uid, name: target.name, reason, details, context: target.context }, alsoBlock);
      onDone(alsoBlock
        ? t('Report sent and {name} blocked. Thank you, we will review it.', { name: target.name })
        : t('Report sent. Thank you, we will review it.'));
    } catch {
      setError(t('Could not send the report. Check your internet connection and try again.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet open={!!target} onClose={() => onDone(null)} labelledBy="report-title">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <h2 id="report-title" className="t-headline">{t('Report {name}', { name: target?.name ?? '' })}</h2>
          <p className="text-secondary text-[15px] mt-1 leading-snug">
            {t('Tell us what happened. We review every report and can suspend accounts that break Raksha’s Terms. They are not told who reported them.')}</p>
        </div>
        <fieldset className="space-y-1">
          <legend className="text-[14px] font-semibold text-secondary mb-1">{t('What is wrong?')}</legend>
          {REPORT_REASONS.map(r => (
            <label key={r} className="flex items-center gap-3 py-2 cursor-pointer">
              <input type="radio" name="report-reason" value={r} checked={reason === r}
                     onChange={() => setReason(r)} className="w-5 h-5 accent-[var(--sos)] shrink-0" />
              <span className="text-[15px]">{reasonLabel(r)}</span>
            </label>
          ))}
        </fieldset>
        <div className="space-y-2">
          <label htmlFor="report-details" className="block text-[14px] font-semibold text-secondary">{t('More details (optional)')}</label>
          <textarea id="report-details" value={details} maxLength={REPORT_DETAILS_MAX} rows={3}
                    onChange={e => setDetails(e.target.value)} className={`${inputCls} resize-none`} />
        </div>
        <label className="flex items-center gap-3 cursor-pointer">
          <input type="checkbox" checked={alsoBlock} onChange={e => setAlsoBlock(e.target.checked)} className="w-5 h-5 accent-[var(--sos)] shrink-0" />
          <span className="text-[15px]">{t('Also block {name}', { name: target?.name ?? '' })}</span>
        </label>
        {error && <p role="alert" className="text-[14px] text-sos">{error}</p>}
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" size="md" onClick={() => onDone(null)}>{t('Cancel')}</Button>
          <Button type="submit" size="md" variant="danger" loading={sending} disabled={!reason}>{t('Send report')}</Button>
        </div>
      </form>
    </Sheet>
  );
}
