"use client";
import React from 'react';
import { Footprints, PhoneIncoming, MessageSquareText, PlaySquare, Inbox, MessageSquareWarning, Calculator } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import { Screen, PageHeader, Content, SectionTitle, ListGroup, ListRow } from '@/components/ui';

export default function ToolsPage() {
  const { inbox } = useAppStore();
  const alerts = inbox.filter(m => m.type === 'alert').length;

  return (
    <Screen>
      <PageHeader title="Tools" subtitle="Everyday safety, ready when you need it." />
      <Content>
        <section>
          <SectionTitle>On the move</SectionTitle>
          <ListGroup>
            <ListRow href="/walk" icon={<Footprints className="w-5 h-5 text-emerald-400" />} iconBg="bg-emerald-500/15"
              label="Safe walk timer" description="Contacts are alerted if you don't check in on time." />
          </ListGroup>
        </section>

        <section>
          <SectionTitle>Get out of a situation</SectionTitle>
          <ListGroup>
            <ListRow href="/fake-call" icon={<PhoneIncoming className="w-5 h-5 text-sky-400" />} iconBg="bg-sky-500/15"
              label="Fake incoming call" description="Your phone rings so you have a reason to leave." />
            <ListRow href="/smart-excuse" icon={<MessageSquareText className="w-5 h-5 text-violet-400" />} iconBg="bg-violet-500/15"
              label="Exit scripts" description="Ready-made lines to leave a cab, date or party." />
          </ListGroup>
        </section>

        <section>
          <SectionTitle>Alerts</SectionTitle>
          <ListGroup>
            <ListRow href="/messages" icon={<Inbox className="w-5 h-5 text-rose-400" />} iconBg="bg-rose-500/15"
              label="Alert inbox" description="Alerts from people you watch over."
              detail={alerts ? String(alerts) : undefined} />
            <ListRow href="/sms" icon={<MessageSquareWarning className="w-5 h-5 text-orange-400" />} iconBg="bg-orange-500/15"
              label="SMS backup message" description="Text sent when you have no internet." />
          </ListGroup>
        </section>

        <section>
          <SectionTitle>Learn</SectionTitle>
          <ListGroup>
            <ListRow href="/videos" icon={<PlaySquare className="w-5 h-5 text-amber-400" />} iconBg="bg-amber-500/15"
              label="Self-defence videos" description="Short tutorials from instructors." />
          </ListGroup>
        </section>

        <div className="flex gap-3 text-sm text-slate-400 bg-slate-900/50 border border-slate-800 rounded-2xl p-4">
          <Calculator className="w-5 h-5 shrink-0 text-slate-500" />
          <p>Tip: the calculator icon on Home hides Raksha. Tap <span className="text-slate-200 font-medium">0 five times</span> there to send a silent SOS.</p>
        </div>
      </Content>
    </Screen>
  );
}
