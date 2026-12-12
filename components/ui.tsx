"use client";
import React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import BackButton from '@/components/BackButton';

/** Standard screen wrapper: consistent background, width and room for the bottom nav. */
export function Screen({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`min-h-screen text-slate-100 pb-32 ${className}`}>{children}</div>;
}

/** Sticky top bar. Pass `back` on sub-pages; tab pages show a large title instead. */
export function PageHeader({ title, subtitle, back = false, right }: { title: string; subtitle?: string; back?: boolean; right?: React.ReactNode }) {
  if (back) {
    return (
      <header className="sticky top-0 z-20 glass-bar border-x-0 border-t-0 rounded-none pt-safe">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-2">
          <BackButton />
          <h1 className="text-lg font-semibold flex-1 truncate">{title}</h1>
          {right}
        </div>
      </header>
    );
  }
  return (
    <header className="pt-safe">
      <div className="max-w-lg mx-auto px-4 pt-6 pb-4 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] leading-tight font-bold tracking-[-0.02em]">{title}</h1>
          {subtitle && <p className="text-slate-400 text-sm mt-1">{subtitle}</p>}
        </div>
        {right}
      </div>
    </header>
  );
}

export function Content({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <main className={`max-w-lg mx-auto px-4 space-y-6 ${className}`}>{children}</main>;
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`glass-card rounded-[22px] ${className}`}>{children}</div>;
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-sm font-semibold text-slate-400 mb-2 px-1">{children}</h2>;
}

/** Tappable list row with icon, label, optional description and chevron. */
export function ListRow({ href, onClick, icon, iconBg = 'bg-white/10', label, description, detail, detailTone = 'muted', external }: {
  href?: string; onClick?: () => void; icon: React.ReactNode; iconBg?: string; label: string; description?: string;
  detail?: string; detailTone?: 'muted' | 'warn'; external?: boolean;
}) {
  const inner = (
    <>
      <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>{icon}</span>
      <span className="flex-1 min-w-0">
        <span className="block font-medium">{label}</span>
        {description && <span className="block text-sm text-slate-400 leading-snug mt-0.5">{description}</span>}
      </span>
      {detail && <span className={`text-sm shrink-0 ${detailTone === 'warn' ? 'text-amber-400' : 'text-slate-500'}`}>{detail}</span>}
      <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
    </>
  );
  const cls = 'flex items-center gap-3 px-4 py-3.5 w-full text-left hover:bg-white/[0.04] active:bg-white/[0.08] active:scale-100 transition-colors';
  if (href && external) return <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a>;
  if (href) return <Link href={href} className={cls}>{inner}</Link>;
  return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}

/** Group of ListRows in one card with dividers. */
export function ListGroup({ children }: { children: React.ReactNode }) {
  return <Card className="divide-y divide-white/[0.07] overflow-hidden">{children}</Card>;
}

export function Button({ children, variant = 'primary', className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'safe' }) {
  const styles = {
    primary: 'bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_8px_24px_-10px_rgb(225_29_72/0.8)]',
    secondary: 'glass-chip text-slate-100',
    danger: 'border border-red-900/60 text-red-400 hover:bg-red-950/40',
    safe: 'bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]',
  }[variant];
  return (
    <button
      {...props}
      className={`w-full py-3.5 px-4 rounded-2xl font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex items-start gap-3 px-4 py-3.5 cursor-pointer">
      <span className="flex-1">
        <span className="block font-medium">{label}</span>
        {description && <span className="block text-sm text-slate-400 leading-snug mt-0.5">{description}</span>}
      </span>
      <input type="checkbox" className="sr-only peer" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="mt-0.5 w-11 h-6 rounded-full bg-white/15 peer-checked:bg-emerald-500 relative transition-colors after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5 shrink-0" />
    </label>
  );
}
