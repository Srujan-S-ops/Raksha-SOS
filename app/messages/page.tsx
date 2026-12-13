"use client";
import { isEvidenceUrl } from '@/lib/sosLogic';
import { config } from '@/lib/firebase';
import { t } from '@/lib/i18n';
import { PageHeader } from '@/components/ui';
import React from 'react';
import { useAppStore, INBOX_LIMIT } from '@/lib/Store';
import { Inbox, MessageSquareWarning, ShieldAlert, CheckCircle2 } from 'lucide-react';

export default function MessagesPage() {
  const { inbox } = useAppStore();

  const getIcon = (type: string) => {
    switch (type) {
      case 'alert': return <ShieldAlert className="w-6 h-6 text-sos" />;
      case 'fallback': return <MessageSquareWarning className="w-6 h-6 text-warn" />;
      default: return <CheckCircle2 className="w-6 h-6 text-safe" />;
    }
  };

  const formatTime = (ts: number) => {
    return new Date(ts).toLocaleString(undefined, {
      month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
    });
  };

  return (
    <div className="min-h-screen pb-page">
      
      <PageHeader title={t('Alert inbox')} back />
      <div className="stagger max-w-lg mx-auto px-4 pt-2 space-y-6">

      {inbox.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center text-secondary px-8 py-16">
          <Inbox className="w-20 h-20 mb-4 text-tertiary" />
          <p className="text-lg font-medium">{t('No messages yet.')}</p>
          <p className="text-sm mt-2">{t('When trusted contacts trigger an SOS or SMS fallback, their alerts will appear securely directly inside this inbox.')}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {[...inbox].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)).map((msg, idx) => (
            <div key={msg.id || `fallback_${idx}`} className={`card ${msg.priority === 'red' ? 'border-sos/30' : msg.priority === 'orange' ? 'border-warn/30' : msg.priority === 'yellow' ? 'border-yellow-500/50' : 'border-line'} p-5 rounded-2xl flex gap-4 animate-in fade-in slide-in-from-bottom-2`}>
              <div className="pt-1">
                {getIcon(msg.type)}
              </div>
              <div className="flex-1 overflow-hidden">
                <div className="flex justify-between items-start mb-1">
                  <span className="font-semibold text-[17px]">{msg.senderName || t('Anonymous')}</span>
                  <span className="text-xs text-tertiary">{msg.timestamp ? formatTime(msg.timestamp) : t('Now')}</span>
                </div>
                <p className="text-secondary leading-relaxed text-sm break-words">
                  {msg.text || t('Silent Action')}
                </p>
                {isEvidenceUrl(msg.evidenceUrl, config.storageBucket, msg.senderId) && (
                  <div className="mt-2 w-full rounded-xl overflow-hidden border border-sos/30">
                    <video src={msg.evidenceUrl} controls preload="metadata" className="w-full max-h-[200px] object-cover bg-surface-2" />
                  </div>
                )}
                {msg.type === 'alert' && (
                  <div className="mt-3 inline-block bg-sos/10 text-sos border border-sos/30 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                    {t('Threat Tier Triggered')}</div>
                )}
              </div>
            </div>
          ))}
          {inbox.length >= INBOX_LIMIT && (
            <p className="text-xs text-tertiary text-center">{t('Showing your latest {count} messages.', { count: INBOX_LIMIT })}</p>
          )}
        </div>
      )}
      </div>
    </div>
  );
}
