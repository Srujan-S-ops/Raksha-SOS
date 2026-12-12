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
            <ListRow href="/walk" icon={<Footprints className="w-[18px] h-[18px]" />}
              label="Safe walk timer" description="Contacts are alerted if you don't check in on time." />
          </ListGroup>
        </section>

        <section>
          <SectionTitle>Get out of a situation</SectionTitle>
          <ListGroup>
            <ListRow href="/fake-call" icon={<PhoneIncoming className="w-[18px] h-[18px]" />}
              label="Fake incoming call" description="Your phone rings so you have a reason to leave." />
            <ListRow href="/smart-excuse" icon={<MessageSquareText className="w-[18px] h-[18px]" />}
              label="Exit scripts" description="Ready-made lines to leave a cab, date or party." />
          </ListGroup>
        </section>

        <section>
          <SectionTitle>Alerts</SectionTitle>
          <ListGroup>
            <ListRow href="/messages" icon={<Inbox className="w-[18px] h-[18px]" />}
              label="Alert inbox" description="Alerts from people you watch over."
              detail={alerts ? String(alerts) : undefined} />
            <ListRow href="/sms" icon={<MessageSquareWarning className="w-[18px] h-[18px]" />}
              label="SMS backup message" description="Text sent when you have no internet." />
          </ListGroup>
        </section>

        <section>
          <SectionTitle>Learn</SectionTitle>
          <ListGroup>
            <ListRow href="/videos" icon={<PlaySquare className="w-[18px] h-[18px]" />}
              label="Self-defence videos" description="Short tutorials from instructors." />
          </ListGroup>
        </section>

        <div className="flex gap-3 text-[14px] text-secondary card rounded-[20px] p-4 leading-snug">
          <Calculator className="w-5 h-5 shrink-0 text-tertiary" />
          <p>Tip: the calculator icon on Home hides Raksha. Tap <span className="text-fg font-medium">0 five times</span> there to send a silent SOS.</p>
        </div>
      </Content>
    </Screen>
  );
}
