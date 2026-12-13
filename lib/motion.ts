/**
 * Motion presets: one place for every spring and transition in Raksha.
 *
 * Springs are described the way Apple describes them: `bounce` (0 = critically damped, no
 * overshoot) and `duration` (the perceived response, in seconds). Default to bounce 0, and add
 * bounce only where a gesture carried momentum or a control "lands" (toggle thumb, tab lens).
 * Springs start from the current on-screen value, so every animation can be interrupted.
 *
 * MotionRoot sets reducedMotion="user": people who ask for reduced motion get instant
 * transforms with the opacity changes kept, so state changes stay readable.
 */
import type { Transition, Variants } from 'motion/react';

export const spring = {
  /** Default UI movement: quick, no overshoot. */
  snappy: { type: 'spring', bounce: 0, duration: 0.32 } satisfies Transition,
  /** Larger surfaces (sheets, cards rearranging): calm settle. */
  gentle: { type: 'spring', bounce: 0, duration: 0.5 } satisfies Transition,
  /** Things that land: toggle thumbs, the tab lens. A little overshoot reads as physical. */
  lively: { type: 'spring', bounce: 0.28, duration: 0.45 } satisfies Transition,
  /** Sheets released after a drag: momentum-driven, so a touch of bounce. */
  sheet: { type: 'spring', bounce: 0.12, duration: 0.42 } satisfies Transition,
  /** Press and release of a control. */
  press: { type: 'spring', bounce: 0.35, duration: 0.3 } satisfies Transition,
} as const;

/** Scale a control compresses to while pressed. */
export const PRESSED_SCALE = 0.96;

/** Press feel for any motion element: compress on touch, spring back with slight overshoot. */
export const pressable = {
  whileTap: { scale: PRESSED_SCALE },
  transition: spring.press,
} as const;

/** Lists: items rise in one after another, quickly (the whole list settles in ~0.4 s). */
export const list: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.035, delayChildren: 0.02 } },
};
export const listItem: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: spring.gentle },
  exit: { opacity: 0, scale: 0.97, transition: { duration: 0.16 } },
};

/** Content that appears or disappears in place (banners, status changes, expanding rows). */
export const appear: Variants = {
  hidden: { opacity: 0, y: 6, filter: 'blur(4px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: spring.gentle },
  exit: { opacity: 0, y: -4, filter: 'blur(4px)', transition: { duration: 0.15 } },
};

/** Expand / collapse. */
export const collapse: Variants = {
  closed: { height: 0, opacity: 0 },
  open: { height: 'auto', opacity: 1, transition: spring.gentle },
};
