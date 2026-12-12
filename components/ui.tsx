"use client";
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import BackButton from '@/components/BackButton';

/** Semantic colour for icons, badges and tinted tiles. */
export type Tone = 'neutral' | 'sos' | 'safe' | 'warn' | 'info';

const TILE: Record<Tone, string> = {
  neutral: 'bg-fill text-fg',
  sos: 'bg-sos/12 text-sos',
  safe: 'bg-safe/12 text-safe',
  warn: 'bg-warn/14 text-warn',
  info: 'bg-info/12 text-info',
};

/** True once the page has scrolled past `threshold` px. */
function useScrolled(threshold = 8) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold]);
  return scrolled;
}

/** Standard screen wrapper: room for the floating tab bar. */
export function Screen({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`min-h-screen pb-32 ${className}`}>{children}</div>;
}

/**
 * Top bar. Sub-pages (`back`) get a compact bar; tab pages get a large title.
 * Either way the bar is clear at the top and turns to liquid glass once content
 * scrolls underneath it, so there's no hard divider sitting over the page.
 */
export function PageHeader({ title, subtitle, back = false, right }: { title: string; subtitle?: string; back?: boolean; right?: React.ReactNode }) {
  const scrolled = useScrolled(back ? 4 : 44);
  const bar = `fixed top-0 inset-x-0 z-30 pt-safe transition-[background-color,box-shadow,border-color,backdrop-filter] duration-300 ${
    scrolled ? 'glass border-x-0 border-t-0 rounded-none' : 'border-b border-transparent'
  }`;

  if (back) {
    return (
      <>
        <header className={bar}>
          <div className="max-w-lg mx-auto px-2 h-12 grid grid-cols-[3rem_1fr_3rem] items-center">
            <BackButton />
            <h1 className="text-[17px] font-semibold text-center truncate tracking-[-0.01em]">{title}</h1>
            <div className="flex justify-end pr-2">{right}</div>
          </div>
        </header>
        <div aria-hidden className="pt-safe"><div className="h-12" /></div>
      </>
    );
  }

  return (
    <>
      {/* Compact title that appears in the glass bar once the large title scrolls away. */}
      <header aria-hidden className={`${bar} ${scrolled ? '' : 'pointer-events-none'}`}>
        <div className="max-w-lg mx-auto px-4 h-12 flex items-center justify-center">
          <p className={`text-[17px] font-semibold tracking-[-0.01em] transition-opacity duration-200 ${scrolled ? 'opacity-100' : 'opacity-0'}`}>{title}</p>
        </div>
      </header>
      <div className="pt-safe">
        <div className="max-w-lg mx-auto px-5 pt-8 pb-5 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[32px] leading-[1.1] font-bold tracking-[-0.025em]">{title}</h1>
            {subtitle && <p className="text-secondary text-[15px] mt-1.5">{subtitle}</p>}
          </div>
          {right}
        </div>
      </div>
    </>
  );
}

export function Content({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <main className={`max-w-lg mx-auto px-4 space-y-7 ${className}`}>{children}</main>;
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`card rounded-[20px] ${className}`}>{children}</div>;
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between px-1 mb-2">
      <h2 className="text-[13px] font-semibold text-secondary uppercase tracking-[0.04em]">{children}</h2>
      {action}
    </div>
  );
}

/** Rounded square holding an icon, tinted by meaning. */
export function IconTile({ children, tone = 'neutral', size = 'md' }: { children: React.ReactNode; tone?: Tone; size?: 'md' | 'lg' }) {
  const dims = size === 'lg' ? 'w-14 h-14 rounded-2xl' : 'w-9 h-9 rounded-[10px]';
  return <span className={`${dims} flex items-center justify-center shrink-0 ${TILE[tone]}`}>{children}</span>;
}

/** Tappable list row with icon, label, optional description and chevron. */
export function ListRow({ href, onClick, icon, tone = 'neutral', label, description, detail, detailTone = 'muted', external }: {
  href?: string; onClick?: () => void; icon: React.ReactNode; tone?: Tone; label: string; description?: string;
  detail?: string; detailTone?: 'muted' | 'warn'; external?: boolean;
}) {
  const inner = (
    <>
      <IconTile tone={tone}>{icon}</IconTile>
      <span className="flex-1 min-w-0">
        <span className="block font-medium text-[15px]">{label}</span>
        {description && <span className="block text-[13px] text-secondary leading-snug mt-0.5">{description}</span>}
      </span>
      {detail && <span className={`text-[15px] shrink-0 ${detailTone === 'warn' ? 'text-warn font-medium' : 'text-tertiary'}`}>{detail}</span>}
      <ChevronRight className="w-4 h-4 text-tertiary shrink-0" />
    </>
  );
  const cls = 'flex items-center gap-3 px-4 py-3 w-full text-left hover:bg-fill active:bg-fill-strong active:scale-100 transition-colors';
  if (href && external) return <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a>;
  if (href) return <Link href={href} className={cls}>{inner}</Link>;
  return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}

/** Group of ListRows in one card, with inset dividers. */
export function ListGroup({ children }: { children: React.ReactNode }) {
  return <Card className="overflow-hidden [&>*+*]:border-t [&>*+*]:border-line">{children}</Card>;
}

type ButtonVariant = 'primary' | 'secondary' | 'sos' | 'safe' | 'danger' | 'plain';

export const buttonStyles: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-on-ink hover:opacity-90',
  secondary: 'chip',
  sos: 'bg-sos text-white hover:brightness-110 shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_8px_20px_-10px_var(--sos)]',
  safe: 'bg-safe text-white hover:brightness-110 shadow-[inset_0_1px_0_rgb(255_255_255/0.22)]',
  danger: 'bg-sos/10 text-sos hover:bg-sos/15',
  plain: 'text-fg hover:bg-fill',
};

export function Button({ children, variant = 'primary', size = 'lg', className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'lg' | 'md' }) {
  const pad = size === 'lg' ? 'py-3.5 px-4 text-[16px] rounded-2xl' : 'py-2.5 px-4 text-[15px] rounded-xl';
  return (
    <button
      {...props}
      className={`w-full ${pad} font-semibold disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${buttonStyles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex items-start gap-3 px-4 py-3.5 cursor-pointer">
      <span className="flex-1">
        <span className="block font-medium text-[15px]">{label}</span>
        {description && <span className="block text-[13px] text-secondary leading-snug mt-0.5">{description}</span>}
      </span>
      <input type="checkbox" className="sr-only peer" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="mt-0.5 w-[51px] h-[31px] rounded-full bg-fill-strong peer-checked:bg-safe relative transition-colors duration-200 shrink-0 after:absolute after:top-[2px] after:left-[2px] after:w-[27px] after:h-[27px] after:rounded-full after:bg-white after:shadow-[0_2px_6px_rgb(0_0_0/0.18),0_0_0_0.5px_rgb(0_0_0/0.04)] after:transition-transform after:duration-300 after:ease-[cubic-bezier(0.32,0.72,0,1)] peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-info peer-focus-visible:outline-offset-2" />
    </label>
  );
}

/**
 * Segmented control with a glass "lens" that slides to the selected option.
 * The lens moves from wherever it is, so tapping quickly between options stays smooth.
 */
export function Segmented<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: React.ReactNode }[]; label: string;
}) {
  const index = Math.max(0, options.findIndex(o => o.value === value));
  const lens = useRef<HTMLSpanElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    // No slide on first render: the lens should simply be there.
    if (first.current && lens.current) { lens.current.style.transition = 'none'; first.current = false; requestAnimationFrame(() => { if (lens.current) lens.current.style.transition = ''; }); }
  }, []);
  return (
    <div role="radiogroup" aria-label={label} className="relative grid p-1 rounded-[14px] bg-fill" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      <span
        ref={lens}
        aria-hidden
        className="absolute top-1 bottom-1 left-1 rounded-[10px] transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${index * 100}%)`, background: 'var(--lens-bg)', boxShadow: 'var(--lens-shadow)' }}
      />
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`relative z-10 flex items-center justify-center gap-1.5 py-2 text-[14px] font-medium rounded-[10px] active:scale-100 transition-colors ${o.value === value ? 'text-fg' : 'text-secondary'}`}
        >
          {o.icon}{o.label}
        </button>
      ))}
    </div>
  );
}

/** Inline message: error, success, warning or info. */
export function Notice({ tone = 'info', children, role }: { tone?: 'sos' | 'safe' | 'warn' | 'info'; children: React.ReactNode; role?: string }) {
  const styles = { sos: 'bg-sos/10 text-sos', safe: 'bg-safe/10 text-safe', warn: 'bg-warn/12 text-warn', info: 'bg-info/10 text-info' }[tone];
  return <div role={role} className={`rounded-2xl px-4 py-3 text-[14px] leading-relaxed ${styles}`}>{children}</div>;
}

/** Text input styling shared by every form. */
export const inputCls = 'w-full field rounded-xl px-4 py-3 text-[16px]';
