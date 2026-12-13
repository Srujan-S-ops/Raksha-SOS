"use client";
/**
 * Raksha component kit ("Midnight Glass"). Every screen builds from these, so a change here
 * changes the whole app consistently. Materials and tokens live in app/globals.css; springs in
 * lib/motion.ts; haptics in lib/haptics.ts.
 */
import React, { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, Loader2 } from 'lucide-react';
import BackButton from '@/components/BackButton';
import { spring, appear } from '@/lib/motion';
import { haptic } from '@/lib/haptics';

/** Semantic colour for icons, badges and tinted tiles. */
export type Tone = 'neutral' | 'sos' | 'safe' | 'warn' | 'info';

const TONE_VAR: Record<Tone, string> = {
  neutral: 'var(--fg-2)', sos: 'var(--sos)', safe: 'var(--safe)', warn: 'var(--warn)', info: 'var(--info)',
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
  return <div className={`min-h-screen pb-page ${className}`}>{children}</div>;
}

/**
 * Top bar. Sub-pages (`back`) get a compact bar; tab pages get a large title.
 * The bar is clear at the top and turns to liquid glass once content scrolls under it, so
 * there is no hard divider sitting over the page. On tab pages the large title hands over to
 * a compact one in the bar, like iOS.
 */
export function PageHeader({ title, subtitle, back = false, right }: { title: string; subtitle?: string; back?: boolean; right?: React.ReactNode }) {
  const scrolled = useScrolled(back ? 4 : 52);
  const bar = `fixed top-0 inset-x-0 z-30 pt-safe transition-[background-color,box-shadow,border-color,backdrop-filter] duration-300 ${
    scrolled ? 'glass border-x-0 border-t-0 rounded-none' : 'border-b border-transparent'
  }`;

  if (back) {
    return (
      <>
        <header className={bar}>
          <div className="max-w-lg mx-auto px-2 h-14 grid grid-cols-[3rem_1fr_3rem] items-center">
            <BackButton />
            <h1 className="text-[17px] font-bold text-center truncate tracking-[-0.015em]">{title}</h1>
            <div className="flex justify-end pr-2">{right}</div>
          </div>
        </header>
        <div aria-hidden className="pt-safe"><div className="h-14" /></div>
      </>
    );
  }

  return (
    <>
      {/* Compact title that appears in the glass bar once the large title scrolls away. */}
      <header aria-hidden className={`${bar} ${scrolled ? '' : 'pointer-events-none'}`}>
        <div className="max-w-lg mx-auto px-4 h-12 flex items-center justify-center">
          <p className={`text-[17px] font-bold tracking-[-0.015em] transition-[opacity,translate] duration-300 ${scrolled ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'}`}>{title}</p>
        </div>
      </header>
      <div className="pt-safe">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring.gentle}
          className="max-w-lg mx-auto px-5 pt-9 pb-6 flex items-end justify-between gap-3"
        >
          <div className="min-w-0">
            <h1 className="t-title">{title}</h1>
            {subtitle && <p className="text-secondary text-[15px] mt-2 leading-snug">{subtitle}</p>}
          </div>
          {right}
        </motion.div>
      </div>
    </>
  );
}

export function Content({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <main className={`stagger max-w-lg mx-auto px-4 space-y-8 ${className}`}>{children}</main>;
}

/** Solid content card. Text-heavy content lives here, not on glass, so it stays readable. */
export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`card rounded-[24px] ${className}`}>{children}</div>;
}

/** A floating glass panel, for summary/status surfaces that sit above content. */
export function GlassCard({ children, className = '', material = 'glass' }: { children: React.ReactNode; className?: string; material?: 'glass' | 'glass-elevated' | 'glass-tinted' | 'glass-sos' | 'glass-dark' }) {
  return <div className={`${material} rounded-[24px] ${className}`}>{children}</div>;
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between px-1.5 mb-2.5">
      <h2 className="t-label text-tertiary">{children}</h2>
      {action}
    </div>
  );
}

/**
 * Rounded square holding an icon, tinted by meaning: a coloured glass tile with a lit top edge.
 * The icon keeps the tone's colour so status never depends on the tile alone.
 */
export function IconTile({ children, tone = 'neutral', size = 'md' }: { children: React.ReactNode; tone?: Tone; size?: 'md' | 'lg' }) {
  const dims = size === 'lg' ? 'w-14 h-14 rounded-[18px]' : 'w-9 h-9 rounded-[11px]';
  const c = TONE_VAR[tone];
  return (
    <span
      className={`${dims} flex items-center justify-center shrink-0`}
      style={{
        color: tone === 'neutral' ? 'var(--fg)' : c,
        background: `linear-gradient(180deg, color-mix(in srgb, ${c} 18%, transparent), color-mix(in srgb, ${c} 9%, transparent))`,
        boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.28), inset 0 0 0 1px color-mix(in srgb, ${c} 14%, transparent)`,
      }}
    >
      {children}
    </span>
  );
}

/** Tappable list row with icon, label, optional description and chevron. */
export function ListRow({ href, onClick, icon, tone = 'neutral', label, description, detail, detailTone = 'muted', external, destructive }: {
  href?: string; onClick?: () => void; icon: React.ReactNode; tone?: Tone; label: string; description?: string;
  detail?: string; detailTone?: 'muted' | 'warn'; external?: boolean;
  /** Red label, for an action that removes something for good (deleting the account). */
  destructive?: boolean;
}) {
  const inner = (
    <>
      <IconTile tone={tone}>{icon}</IconTile>
      <span className="flex-1 min-w-0">
        <span className={`block font-semibold text-[15px] tracking-[-0.005em] ${destructive ? 'text-sos' : ''}`}>{label}</span>
        {description && <span className="block t-caption text-secondary mt-0.5">{description}</span>}
      </span>
      {detail && <span className={`text-[15px] shrink-0 ${detailTone === 'warn' ? 'text-warn font-semibold' : 'text-tertiary'}`}>{detail}</span>}
      <ChevronRight className="w-4 h-4 text-tertiary shrink-0" strokeWidth={2.4} />
    </>
  );
  const cls = 'flex items-center gap-3.5 px-4 min-h-[60px] py-3 w-full text-left hover:bg-fill active:bg-fill-strong data-[pressed]:bg-fill-strong transition-colors';
  if (href && external) return <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a>;
  if (href) return <Link href={href} className={cls}>{inner}</Link>;
  return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}

/** Group of ListRows in one card, with inset dividers (iOS grouped-list style). */
export function ListGroup({ children }: { children: React.ReactNode }) {
  return <Card className="overflow-hidden [&>*+*]:border-t [&>*+*]:border-line">{children}</Card>;
}

type ButtonVariant = 'primary' | 'secondary' | 'sos' | 'safe' | 'danger' | 'plain' | 'glass';

/*
 * Button materials. Each has a lit top edge (inset highlight) and, where it carries weight, a
 * coloured shadow so it reads as lifted. All are glass-interactive: a highlight follows the finger.
 */
export const buttonStyles: Record<ButtonVariant, string> = {
  primary: 'glass-interactive bg-ink text-on-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.18),inset_0_-1px_0_rgb(0_0_0/0.2),0_10px_24px_-14px_rgb(14_18_48/0.7)] hover:opacity-95',
  secondary: 'glass-interactive chip',
  sos: 'glass-interactive glass-sos hover:brightness-110',
  safe: 'glass-interactive bg-safe-fill text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),inset_0_-6px_14px_rgb(0_0_0/0.12),0_12px_26px_-14px_var(--safe)] hover:brightness-110',
  danger: 'glass-interactive bg-sos-fill text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),inset_0_-6px_14px_rgb(0_0_0/0.12),0_12px_26px_-14px_var(--sos)] hover:brightness-110',
  plain: 'text-fg hover:bg-fill',
  glass: 'glass glass-interactive text-fg',
};

/**
 * The app's button. `loading` shows a spinner and blocks repeat taps without changing the
 * label's width. The click handler runs immediately: animation never delays an action.
 */
export function Button({ children, variant = 'primary', size = 'lg', loading = false, className = '', disabled, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'lg' | 'md'; loading?: boolean }) {
  const pad = size === 'lg' ? 'min-h-[54px] py-3.5 px-5 text-[16px] rounded-[18px]' : 'min-h-[46px] py-2.5 px-4 text-[15px] rounded-[14px]';
  return (
    <button
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`relative overflow-hidden w-full ${pad} font-bold tracking-[-0.01em] disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none flex items-center justify-center gap-2 ${buttonStyles[variant]} ${className}`}
    >
      {loading && <Loader2 aria-hidden className="w-[18px] h-[18px] animate-spin shrink-0" />}
      {children}
    </button>
  );
}

/** Round glass icon button (header actions, floating controls). Always has an accessible label. */
export function IconButton({ label, children, className = '', material = 'glass', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; material?: 'glass' | 'glass-clear' | 'glass-dark' | 'plain' }) {
  const m = material === 'plain' ? 'hover:bg-fill' : `${material} glass-interactive`;
  return (
    <button type="button" aria-label={label} {...props} className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${m} ${className}`}>
      {children}
    </button>
  );
}

/**
 * iOS-style switch. A real checkbox (role="switch") covers the track, so it works with screen
 * readers, keyboards and automation; the thumb springs across and stretches slightly while
 * pressed, like the iOS 26 control.
 */
export function Toggle({ checked, onChange, label, description, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; id?: string }) {
  const auto = useId();
  const inputId = id ?? auto;
  const [pressed, setPressed] = useState(false);
  return (
    <div className="flex items-start gap-3 px-4 py-3.5">
      <label htmlFor={inputId} className="flex-1 cursor-pointer">
        <span className="block font-semibold text-[15px] tracking-[-0.005em]">{label}</span>
        {description && <span className="block t-caption text-secondary mt-0.5">{description}</span>}
      </label>
      <Switch id={inputId} checked={checked} onChange={onChange} pressed={pressed} setPressed={setPressed} label={label} />
    </div>
  );
}

/** The switch control on its own (for custom rows). */
export function Switch({ id, checked, onChange, label, pressed: pressedProp, setPressed: setPressedProp }: {
  id?: string; checked: boolean; onChange: (v: boolean) => void; label: string; pressed?: boolean; setPressed?: (v: boolean) => void;
}) {
  const [pressedLocal, setPressedLocal] = useState(false);
  const pressed = pressedProp ?? pressedLocal;
  const setPressed = setPressedProp ?? setPressedLocal;
  return (
    <span className="relative mt-0.5 w-[52px] h-[32px] shrink-0" data-haptic="none">
      <motion.span
        aria-hidden
        className="absolute inset-0 rounded-full"
        animate={{ backgroundColor: checked ? 'var(--safe)' : 'var(--fill-2)' }}
        transition={{ duration: 0.25 }}
        style={{ boxShadow: 'inset 0 1px 2px rgb(0 0 0 / 0.08)' }}
      />
      <motion.span
        aria-hidden
        className="absolute top-[2px] h-[28px] rounded-full bg-white"
        initial={false}
        animate={{ left: checked ? (pressed ? 18 : 22) : 2, width: pressed ? 32 : 28 }}
        transition={spring.lively}
        style={{ boxShadow: '0 3px 8px rgb(0 0 0 / 0.16), 0 1px 1px rgb(0 0 0 / 0.06), inset 0 -1px 0 rgb(0 0 0 / 0.04)' }}
      />
      <input
        id={id}
        type="checkbox"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        checked={checked}
        onChange={(e) => { haptic.selection(); onChange(e.target.checked); }}
        onPointerDown={() => setPressed(true)}
        onPointerUp={() => setPressed(false)}
        onPointerCancel={() => setPressed(false)}
        onPointerLeave={() => setPressed(false)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer m-0 peer"
      />
      <span aria-hidden className="pointer-events-none absolute -inset-1 rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-info" />
    </span>
  );
}

/**
 * Segmented control with a glass "lens" that glides to the selected option (a shared-layout
 * animation, so it moves from wherever it is and stays smooth when tapped quickly).
 */
export function Segmented<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: React.ReactNode }[]; label: string;
}) {
  const group = useId();
  return (
    <div role="radiogroup" aria-label={label} data-haptic="none" className="relative grid p-1 rounded-[16px] bg-fill shadow-[inset_0_1px_2px_rgb(0_0_0/0.05)]" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map(o => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => { if (!on) haptic.selection(); onChange(o.value); }}
            className={`relative flex items-center justify-center gap-1.5 min-h-[40px] py-2 text-[14px] font-semibold rounded-[12px] transition-colors ${on ? 'text-fg' : 'text-secondary'}`}
          >
            {on && (
              <motion.span
                layoutId={`seg-${group}`}
                aria-hidden
                className="absolute inset-0 rounded-[12px]"
                style={{ background: 'var(--lens-bg)', boxShadow: 'var(--lens-shadow)' }}
                transition={spring.lively}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">{o.icon}{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Inline message: error, success, warning or info. Icon-free text keeps the colour meaning in words too. */
export function Notice({ tone = 'info', children, role }: { tone?: 'sos' | 'safe' | 'warn' | 'info'; children: React.ReactNode; role?: string }) {
  const c = TONE_VAR[tone];
  return (
    <motion.div
      role={role}
      variants={appear}
      initial="hidden"
      animate="show"
      className="rounded-[18px] px-4 py-3 text-[14px] leading-relaxed font-medium"
      style={{
        color: c,
        background: `color-mix(in srgb, ${c} 10%, transparent)`,
        boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${c} 16%, transparent)`,
      }}
    >
      {children}
    </motion.div>
  );
}

/** Small status pill: coloured dot + text, so status never relies on colour alone. */
export function StatusBadge({ tone = 'neutral', children, live = false }: { tone?: Tone; children: React.ReactNode; live?: boolean }) {
  const c = TONE_VAR[tone];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-bold tracking-[0.01em]"
      style={{ color: c, background: `color-mix(in srgb, ${c} 12%, transparent)` }}
    >
      <span className="relative flex w-1.5 h-1.5">
        {live && <span className="absolute inset-0 rounded-full opacity-60 animate-ping ambient-loop" style={{ background: c }} />}
        <span className="relative w-1.5 h-1.5 rounded-full" style={{ background: c }} />
      </span>
      {children}
    </span>
  );
}

/** Placeholder block while real content loads (never used to fake a delay). */
export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`block skeleton rounded-[12px] ${className}`} />;
}

/**
 * Circular progress ring. `value` is 0..1 and comes from real state (a timer, a hold); the ring
 * springs to it so updates look continuous.
 */
export function ProgressRing({ value, size = 240, stroke = 10, color = 'var(--info)', track = 'var(--fill-2)', children }: {
  value: number; size?: number; stroke?: number; color?: string; track?: string; children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={circ}
          initial={false}
          animate={{ strokeDashoffset: circ * (1 - v) }}
          transition={spring.gentle}
          style={{ filter: `drop-shadow(0 0 8px color-mix(in srgb, ${color} 45%, transparent))` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

/**
 * Bottom sheet / centred dialog with liquid-glass material, spring entrance, and the same path
 * out as in. `dismissible` allows tap-outside and swipe-down; emergency confirmations pass
 * false so a stray gesture can never dismiss them.
 */
export function Sheet({ open, onClose, children, dismissible = true, labelledBy, className = '' }: {
  open: boolean; onClose?: () => void; children: React.ReactNode; dismissible?: boolean; labelledBy?: string; className?: string;
}) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[900] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
          <motion.div
            className="absolute inset-0"
            style={{ background: 'var(--scrim)' }}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={dismissible ? onClose : undefined}
          />
          <motion.div
            className={`relative w-full sm:max-w-sm glass-elevated rounded-t-[30px] sm:rounded-[30px] px-5 pt-3 pb-safe ${className}`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={spring.sheet}
            drag={dismissible ? 'y' : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.6 }}
            onDragEnd={(_, info) => { if (dismissible && (info.offset.y > 110 || info.velocity.y > 600)) onClose?.(); }}
          >
            <div aria-hidden className="mx-auto mb-3 w-10 h-[5px] rounded-full bg-fill-strong" />
            <div className="pb-4">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Text input styling shared by every form. */
export const inputCls = 'w-full field rounded-[14px] px-4 min-h-[52px] py-3 text-[16px] font-medium';
