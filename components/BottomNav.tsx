"use client";
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Map as MapIcon, Users, LayoutGrid } from 'lucide-react';
import { useAppStore } from '@/lib/Store';

const TABS = [
  { href: '/', label: 'Home', icon: Home, match: (p: string) => p === '/' },
  { href: '/safe-spaces', label: 'Safe places', icon: MapIcon, match: (p: string) => p.startsWith('/safe-spaces') },
  { href: '/contacts', label: 'Contacts', icon: Users, match: (p: string) => p.startsWith('/contacts') },
  { href: '/tools', label: 'Tools', icon: LayoutGrid, match: (p: string) => ['/tools', '/walk', '/fake-call', '/smart-excuse', '/videos'].some(x => p.startsWith(x)) },
];

// Full-screen experiences where a tab bar would get in the way.
const HIDDEN_ON = ['/login', '/signup', '/fake-call'];

export default function BottomNav() {
  const pathname = usePathname();
  const { userId, contactRequests } = useAppStore();

  if (!userId || HIDDEN_ON.some(p => pathname.startsWith(p))) return null;

  return (
    // A floating glass pill above the gesture bar; content scrolls underneath it.
    <nav aria-label="Main" className="fixed bottom-0 inset-x-0 z-40 px-3 pb-safe pointer-events-none">
      <div className="pointer-events-auto max-w-md mx-auto mb-2 grid grid-cols-4 gap-1 p-1.5 rounded-[28px] glass-bar">
        {TABS.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          const badge = href === '/contacts' && contactRequests.length > 0;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center gap-0.5 py-2 rounded-[22px] text-[11px] font-medium transition-colors ${active ? 'text-rose-300 bg-white/[0.09] shadow-[inset_0_1px_0_rgb(255_255_255/0.14)]' : 'text-slate-400 hover:text-slate-200'}`}
            >
              <span className="relative">
                <Icon className="w-6 h-6" strokeWidth={active ? 2.4 : 1.8} />
                {badge && (
                  <span className="absolute -top-1 -right-2 min-w-4 h-4 px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-bold flex items-center justify-center">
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
