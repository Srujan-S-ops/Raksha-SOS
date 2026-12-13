"use client";
import { t } from '@/lib/i18n';
import React, { useEffect, useState } from 'react';
import { deleteObject, listAll, ref as storageRef } from 'firebase/storage';
import { storage } from '@/lib/firebase';
import { useAppStore } from '@/lib/Store';
import { Card, SectionTitle, Button } from '@/components/ui';

/**
 * The person's own evidence clips (recorded during a red SOS). Contacts play a clip through the link
 * they received; deleting the clip makes every such link stop working, including for someone who is
 * no longer a contact. The Privacy Policy promises clips are kept "until you delete it or your account".
 * Costs one list request when this screen opens, and one delete per clip.
 */
export default function EvidenceClips() {
  const { userId } = useAppStore();
  const [count, setCount] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let live = true;
    listAll(storageRef(storage, `evidence/${userId}`))
      .then(r => { if (live) setCount(r.items.length); })
      .catch(() => { if (live) setCount(null); });
    return () => { live = false; };
  }, [userId]);

  const deleteAll = async () => {
    if (!userId) return;
    setBusy(true);
    setMsg(null);
    try {
      const { items } = await listAll(storageRef(storage, `evidence/${userId}`));
      const results = await Promise.allSettled(items.map(f => deleteObject(f)));
      const left = results.filter(r => r.status === 'rejected').length;
      setCount(left);
      setMsg(left === 0 ? { ok: true, text: t('Clips deleted.') } : { ok: false, text: t('Could not delete. Check your connection.') });
    } catch {
      setMsg({ ok: false, text: t('Could not delete. Check your connection.') });
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <section>
      <SectionTitle>{t('Evidence clips')}</SectionTitle>
      <Card className="p-4 space-y-3">
        <p className="text-sm text-secondary">
          {t('Clips recorded during your red SOS alerts. Contacts who received one can play it until you delete it.')}
        </p>
        <p role="status" className="text-sm font-medium">
          {count === null ? t('Checking…') : count === 0 ? t('No clips stored.') : t('Clips stored: {count}', { count })}
        </p>
        {msg && <p className={`text-sm ${msg.ok ? 'text-safe' : 'text-sos'}`}>{msg.text}</p>}
        {confirming ? (
          <div className="space-y-2">
            <p className="text-sm text-sos">{t('Delete every clip? Contacts will no longer be able to play them. This cannot be undone.')}</p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setConfirming(false)} disabled={busy}>{t('Cancel')}</Button>
              <Button variant="danger" onClick={deleteAll} disabled={busy}>{busy ? t('Deleting…') : t('Delete all my clips')}</Button>
            </div>
          </div>
        ) : (
          <Button variant="secondary" onClick={() => setConfirming(true)} disabled={!count}>{t('Delete all my clips')}</Button>
        )}
      </Card>
    </section>
  );
}
