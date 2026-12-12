"use client";
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { House, MapPin, Users, LayoutGrid } from 'lucide-react';
import { useAppStore } from '@/lib/Store';

const TABS = [
  { href: '/', label: 'Home', icon: House, match: (p: string) => p === '/' },
  { href: '/safe-spaces', label: 'Safe places', icon: MapPin, match: (p: string) => p.startsWith('/safe-spaces') },
  { href: '/contacts', label: 'Contacts', icon: Users, match: (p: string) => p.startsWith('/contacts') },
  { href: '/tools', label: 'Tools', icon: LayoutGrid, match: (p: string) => ['/tools', '/walk', '/fake-call', '/smart-excuse', '/videos'].some(x => p.startsWith(x)) },
];

// Full-screen experiences where a tab bar would get in the way.
const HIDDEN_ON = ['/login', '/signup', '/verify', '/fake-call'];

export default function BottomNav() {
  const pathname = usePathname();
  const { userId, contactRequests, needsVerification } = useAppStore();

  if (!userId || needsVerification || HIDDEN_ON.some(p => pathname.startsWith(p))) return null;
  const active = TABS.findIndex(t => t.match(pathname));

  return (
    // A floating liquid-glass pill above the gesture bar; content scrolls underneath it.
    <nav aria-label="Main" className="fixed bottom-0 inset-x-0 z-40 px-4 pb-safe pointer-events-none">
      <div className="pointer-events-auto relative max-w-[26rem] mx-auto mb-2 grid grid-cols-4 p-1.5 rounded-full glass">
        {/* The lens: a brighter glass pill that glides to the current tab. */}
        {active >= 0 && (
          <span
            aria-hidden
            className="absolute top-1.5 bottom-1.5 left-1.5 rounded-full transition-transform duration-[460ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{ width: 'calc((100% - 0.75rem) / 4)', transform: `translateX(${active * 100}%)`, background: 'var(--lens-bg)', boxShadow: 'var(--lens-shadow)' }}
          />
        )}
        {TABS.map(({ href, label, icon: Icon }, i) => {
          const isActive = i === active;
          const badge = href === '/contacts' && contactRequests.length > 0;
          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className={`relative z-10 flex flex-col items-center gap-0.5 pt-2 pb-1.5 rounded-full text-[10.5px] font-semibold tracking-[0.01em] transition-colors ${isActive ? 'text-fg' : 'text-tertiary hover:text-secondary'}`}
            >
              <span className="relative">
                <Icon className="w-[22px] h-[22px]" strokeWidth={isActive ? 2.3 : 1.9} />
                {badge && (
                  <span className="absolute -top-1 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-sos text-white text-[10px] font-bold flex items-center justify-center">
                    {contactRequests.length}
                  </span>
                )}
              </span>
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
