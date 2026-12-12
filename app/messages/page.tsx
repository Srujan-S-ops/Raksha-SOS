"use client";
import { PageHeader } from '@/components/ui';
import React from 'react';
import { useAppStore, INBOX_LIMIT } from '@/lib/Store';
import { Inbox, MessageSquareWarning, ShieldAlert, CheckCircle2 } from 'lucide-react';

export default function MessagesPage() {
  const { inbox } = useAppStore();

  const getIcon = (type: string) => {
    switch (type) {
      case 'alert': return <ShieldAlert className="w-6 h-6 text-rose-500" />;
      case 'fallback': return <MessageSquareWarning className="w-6 h-6 text-orange-500" />;
      default: return <CheckCircle2 className="w-6 h-6 text-emerald-500" />;
    }
  };

  const formatTime = (ts: number) => {
    return new Date(ts).toLocaleString(undefined, {
      month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-28">
      
      <PageHeader title="Alert inbox" back />
      <div className="max-w-lg mx-auto px-4 pt-2 space-y-6">

      {inbox.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center text-slate-400 px-8 py-16">
          <Inbox className="w-20 h-20 mb-4 text-slate-600" />
          <p className="text-lg font-medium">No messages yet.</p>
          <p className="text-sm mt-2">When trusted contacts trigger an SOS or SMS fallback, their alerts will appear securely directly inside this inbox.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {[...inbox].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)).map((msg, idx) => (
            <div key={msg.id || `fallback_${idx}`} className={`bg-slate-900 border ${msg.priority === 'red' ? 'border-rose-500/50' : msg.priority === 'orange' ? 'border-orange-500/50' : msg.priority === 'yellow' ? 'border-yellow-500/50' : 'border-slate-800'} p-5 rounded-2xl flex gap-4 animate-in fade-in slide-in-from-bottom-2`}>
              <div className="pt-1">
                {getIcon(msg.type)}
              </div>
              <div className="flex-1 overflow-hidden">
                <div className="flex justify-between items-start mb-1">
                  <span className="font-bold text-lg text-white">{msg.senderName || 'Anonymous'}</span>
                  <span className="text-xs text-slate-500">{msg.timestamp ? formatTime(msg.timestamp) : 'Now'}</span>
                </div>
                <p className="text-slate-300 leading-relaxed text-sm break-words">
                  {msg.text || 'Silent Action'}
                </p>
                {msg.evidenceUrl && msg.evidenceUrl.startsWith('https://firebasestorage.googleapis.com/') && (
                  <div className="mt-2 w-full rounded-xl overflow-hidden border border-rose-500/30">
                    <video src={msg.evidenceUrl} controls preload="metadata" className="w-full max-h-[200px] object-cover bg-slate-950" />
                  </div>
                )}
                {msg.type === 'alert' && (
                  <div className="mt-3 inline-block bg-rose-500/10 text-rose-400 border border-rose-500/20 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                    Threat Tier Triggered
                  </div>
                )}
              </div>
            </div>
          ))}
          {inbox.length >= INBOX_LIMIT && (
            <p className="text-xs text-slate-500 text-center">Showing your latest {INBOX_LIMIT} messages.</p>
          )}
        </div>
      )}
      </div>
    </div>
  );
}
