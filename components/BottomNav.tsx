"use client";
import { t, tk } from '@/lib/i18n';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { House, MapPin, Users, LayoutGrid } from 'lucide-react';
import { useAppStore } from '@/lib/Store';
import { spring } from '@/lib/motion';
import { haptic } from '@/lib/haptics';

const TABS = [
  { href: '/', label: tk('Home'), icon: House, match: (p: string) => p === '/' },
  { href: '/safe-spaces', label: tk('Safe places'), icon: MapPin, match: (p: string) => p.startsWith('/safe-spaces') },
  { href: '/contacts', label: tk('Contacts'), icon: Users, match: (p: string) => p.startsWith('/contacts') },
  { href: '/tools', label: tk('Tools'), icon: LayoutGrid, match: (p: string) => ['/tools', '/walk', '/fake-call', '/smart-excuse', '/videos'].some(x => p.startsWith(x)) },
];

// Full-screen experiences where a tab bar would get in the way.
const HIDDEN_ON = ['/login', '/signup', '/verify', '/fake-call'];

/** True while a text field has focus, i.e. while the on-screen keyboard is likely open. */
function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement && (el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, [contenteditable="true"]'));
    const on = (e: FocusEvent) => { if (isField(e.target)) setTyping(true); };
    const off = (e: FocusEvent) => { if (isField(e.target) && !isField(e.relatedTarget)) setTyping(false); };
    document.addEventListener('focusin', on);
    document.addEventListener('focusout', off);
    return () => { document.removeEventListener('focusin', on); document.removeEventListener('focusout', off); };
  }, []);
  return typing;
}

/**
 * The floating tab bar: a liquid-glass capsule above the gesture bar (or 3-button bar, via the
 * safe-area inset), with content scrolling underneath. The selected tab sits under a brighter
 * glass lens that glides between tabs on a spring and stretches slightly in flight. While the
 * keyboard is open the bar slides away so it never covers a field or its submit button.
 */
export default function BottomNav() {
  const pathname = usePathname();
  const { userId, contactRequests, needsVerification } = useAppStore();
  const typing = useTyping();

  if (!userId || needsVerification || HIDDEN_ON.some(p => pathname.startsWith(p))) return null;
  const active = TABS.findIndex(tab => tab.match(pathname));

  return (
    <motion.nav
      aria-label={t('Main')}
      data-haptic="none"
      className="fixed bottom-0 inset-x-0 z-40 px-4 pb-safe pointer-events-none"
      initial={false}
      animate={{ y: typing ? 120 : 0, opacity: typing ? 0 : 1 }}
      transition={spring.snappy}
    >
      <div className="pointer-events-auto relative max-w-[25rem] mx-auto mb-2.5 grid grid-cols-4 p-[5px] rounded-full glass">
        {TABS.map(({ href, label, icon: Icon }, i) => {
          const isActive = i === active;
          const badge = href === '/contacts' && contactRequests.length > 0;
          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => { if (!isActive) haptic.selection(); }}
              className={`relative flex flex-col items-center justify-center gap-[3px] min-h-[54px] pt-1.5 pb-1 rounded-full text-[10.5px] font-bold tracking-[0.01em] transition-colors duration-300 ${isActive ? 'text-fg' : 'text-tertiary hover:text-secondary'}`}
            >
              {isActive && (
                <motion.span
                  layoutId="tab-lens"
                  aria-hidden
                  className="absolute inset-0 rounded-full"
                  style={{ background: 'var(--lens-bg)', boxShadow: 'var(--lens-shadow)' }}
                  transition={spring.lively}
                />
              )}
              <motion.span
                className="relative"
                animate={{ scale: isActive ? 1.06 : 1, y: isActive ? -0.5 : 0 }}
                transition={spring.lively}
              >
                <Icon className="w-[22px] h-[22px]" strokeWidth={isActive ? 2.35 : 1.9} />
                {badge && (
                  <span className="absolute -top-1 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-sos-fill text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[var(--surface)]">
                    {contactRequests.length}
                  </span>
                )}
              </motion.span>
              <span className="relative">{t(label)}</span>
            </Link>
          );
        })}
      </div>
    </motion.nav>
  );
}
