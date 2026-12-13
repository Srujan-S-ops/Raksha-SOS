"use client";
import { t } from '@/lib/i18n';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users, Inbox, MessageSquareWarning, Languages, LogOut, ShieldCheck, Lock, Zap, Copy, Pencil, MailWarning, KeyRound, FileText, Info, Sun, Moon, SunMoon,
} from 'lucide-react';
import { auth } from '@/lib/firebase';
import { useAppStore } from '@/lib/Store';
import { languages } from '@/lib/i18n';
import { checkPermission } from '@/lib/permissions';
import { PageHeader, Card, SectionTitle, ListGroup, ListRow, IconTile, Segmented } from '@/components/ui';
import { useTheme } from '@/lib/theme';

export default function ProfilePage() {
  const { userId, userName, contacts, contactRequests, language, logout, settings, pinConfigured } = useAppStore();
  const user = auth.currentUser;
  const { pref, setPref } = useTheme();
  const [copied, setCopied] = useState(false);
  const [accessOk, setAccessOk] = useState<boolean | null>(null);

  const accepted = contacts.filter(c => c.status === 'accepted').length;
  const initials = (userName || 'U').split(' ').filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const languageName = languages.find(l => l.code === language)?.name ?? 'English';
  const triggersOn = [settings.shakeToAlert && 'Shake', settings.voiceDetection && 'Voice'].filter(Boolean).join(', ');

  useEffect(() => {
    Promise.all([checkPermission('geolocation'), checkPermission('camera')])
      .then(states => setAccessOk(!states.includes('denied') && !states.includes('prompt')));
  }, []);

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(userId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked */ }
  };

  const handleLogout = () => {
    if (window.confirm(t('Log out? You will not receive alerts from your contacts while logged out.'))) logout();
  };

  return (
    <div className="min-h-screen pb-page">
      <PageHeader title={t('Profile')} back />
      <div className="stagger max-w-lg mx-auto px-4 pt-3 space-y-7">

        {/* Profile card */}
        <Card className="p-5 flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-ink text-on-ink flex items-center justify-center text-[22px] font-semibold shrink-0">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[19px] font-semibold tracking-[-0.01em] truncate">{userName || t('User')}</p>
            <p className="text-secondary text-[14px] truncate">{user?.email}</p>
            {user && !user.emailVerified && (
              <p className="text-warn text-[12px] font-medium flex items-center gap-1 mt-1"><MailWarning className="w-3.5 h-3.5" /> {t('Email not verified')}</p>
            )}
          </div>
          <Link href="/profile/edit" className="flex items-center gap-1.5 text-[14px] font-medium px-3.5 py-2 rounded-full chip shrink-0">
            <Pencil className="w-4 h-4" /> {t('Edit')}
          </Link>
        </Card>

        <section>
          <SectionTitle>{t('Safety')}</SectionTitle>
          <ListGroup>
            <ListRow href="/contacts" icon={<Users className="w-[18px] h-[18px]" />}
              label={t('Trusted contacts')}
              detail={contactRequests.length ? `${contactRequests.length} new` : `${accepted} accepted`}
              detailTone={contactRequests.length ? 'warn' : 'muted'} />
            <ListRow href="/settings/alerts" icon={<Zap className="w-[18px] h-[18px]" />}
              label={t('Alert triggers')} detail={triggersOn || t('Button only')} />
            <ListRow href="/settings/pin" icon={<KeyRound className="w-[18px] h-[18px]" />}
              label={t('Safety PIN')} detail={pinConfigured ? t('On') : t('Off')} detailTone={pinConfigured ? 'muted' : 'warn'} />
            <ListRow href="/sms" icon={<MessageSquareWarning className="w-[18px] h-[18px]" />}
              label={t('SMS backup message')} />
            <ListRow href="/messages" icon={<Inbox className="w-[18px] h-[18px]" />}
              label={t('Alert inbox')} />
          </ListGroup>
        </section>

        <section>
          <SectionTitle>{t('Appearance')}</SectionTitle>
          <Segmented
            label={t('Appearance')}
            value={pref}
            onChange={setPref}
            options={[
              { value: 'light', label: 'Light', icon: <Sun className="w-4 h-4" /> },
              { value: 'dark', label: 'Dark', icon: <Moon className="w-4 h-4" /> },
              { value: 'system', label: 'Auto', icon: <SunMoon className="w-4 h-4" /> },
            ]}
          />
          <p className="text-[13px] text-tertiary px-1 mt-2">{t('Auto follows your phone\'s setting.')}</p>
        </section>

        <section>
          <SectionTitle>{t('App')}</SectionTitle>
          <ListGroup>
            <ListRow href="/settings/access" icon={<ShieldCheck className="w-[18px] h-[18px]" />}
              label={t('App access')}
              detail={accessOk === null ? undefined : accessOk ? t('All set') : t('Needs attention')}
              detailTone={accessOk === false ? 'warn' : 'muted'} />
            <ListRow href="/settings/language" icon={<Languages className="w-[18px] h-[18px]" />}
              label={t('Language')} detail={languageName} />
            <ListRow href="/privacy" icon={<Lock className="w-[18px] h-[18px]" />}
              label={t('Privacy & security')} />
            <ListRow href="/legal" icon={<FileText className="w-[18px] h-[18px]" />}
              label={t('Legal')} detail={t('Terms, privacy, security')} />
            <ListRow href="/about" icon={<Info className="w-[18px] h-[18px]" />}
              label={t('About Raksha')} />
          </ListGroup>
        </section>

        <section>
          <SectionTitle>{t('Account')}</SectionTitle>
          <ListGroup>
            <ListRow onClick={copyId} icon={<Copy className="w-[18px] h-[18px]" />}
              label={t('Copy my Safety ID')} description={t('Share it only with people you trust.')}
              detail={copied ? t('Copied') : undefined} />
            <button onClick={handleLogout} className="flex items-center gap-3 px-4 py-3 w-full text-left text-sos hover:bg-sos/5">
              <IconTile tone="sos"><LogOut className="w-[18px] h-[18px]" /></IconTile>
              <span className="font-medium text-[15px]">{t('Log out')}</span>
            </button>
          </ListGroup>
        </section>

        <p className="text-center text-[12px] text-tertiary">{t('Raksha · In danger, always call 112.')}</p>
      </div>
    </div>
  );
}
