"use client";
import { t } from '@/lib/i18n';
import { tRich } from '@/lib/i18nRich';
import React from 'react';
import { Footprints, PhoneIncoming, MessageSquareText, PlaySquare, Inbox, MessageSquareWarning, Calculator } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import { Screen, PageHeader, Content, SectionTitle, ListGroup, ListRow } from '@/components/ui';

export default function ToolsPage() {
  const { inbox } = useAppStore();
  const alerts = inbox.filter(m => m.type === 'alert').length;

  return (
    <Screen>
      <PageHeader title={t('Tools')} subtitle={t('Everyday safety, ready when you need it.')} />
      <Content>
        <section>
          <SectionTitle>{t('On the move')}</SectionTitle>
          <ListGroup>
            <ListRow href="/walk" icon={<Footprints className="w-[18px] h-[18px]" />}
              label={t('Safe walk timer')} description={t('Contacts are alerted if you don\'t check in on time.')} />
          </ListGroup>
        </section>

        <section>
          <SectionTitle>{t('Get out of a situation')}</SectionTitle>
          <ListGroup>
            <ListRow href="/fake-call" icon={<PhoneIncoming className="w-[18px] h-[18px]" />}
              label={t('Fake incoming call')} description={t('Your phone rings so you have a reason to leave.')} />
            <ListRow href="/smart-excuse" icon={<MessageSquareText className="w-[18px] h-[18px]" />}
              label={t('Exit scripts')} description={t('Ready-made lines to leave a cab, date or party.')} />
          </ListGroup>
        </section>

        <section>
          <SectionTitle>{t('Alerts')}</SectionTitle>
          <ListGroup>
            <ListRow href="/messages" icon={<Inbox className="w-[18px] h-[18px]" />}
              label={t('Alert inbox')} description={t('Alerts from people you watch over.')}
              detail={alerts ? String(alerts) : undefined} />
            <ListRow href="/sms" icon={<MessageSquareWarning className="w-[18px] h-[18px]" />}
              label={t('SMS backup message')} description={t('Text sent when you have no internet.')} />
          </ListGroup>
        </section>

        <section>
          <SectionTitle>{t('Learn')}</SectionTitle>
          <ListGroup>
            <ListRow href="/videos" icon={<PlaySquare className="w-[18px] h-[18px]" />}
              label={t('Self-defence videos')} description={t('Short tutorials from instructors.')} />
          </ListGroup>
        </section>

        <div className="flex gap-3 text-[14px] text-secondary card rounded-[20px] p-4 leading-snug">
          <Calculator className="w-5 h-5 shrink-0 text-tertiary" />
          <p>{tRich('Tip: the calculator icon on Home hides Raksha. Tap <b>0 five times</b> there to send a silent SOS.', { b: c => <span className="text-fg font-medium">{c}</span> })}</p>
        </div>
      </Content>
    </Screen>
  );
}
