"use client";
import { useEffect } from 'react';
import { MotionConfig } from 'motion/react';
import { useTheme } from '@/lib/theme';
import { installFeel } from '@/lib/feel';

/**
 * Keeps the theme (and the Android status bar) in step with the saved choice and the phone's
 * setting, installs the app-wide press feel, and makes every Motion animation respect the
 * phone's reduced-motion setting.
 */
export default function ThemeSync({ children }: { children?: React.ReactNode }) {
  useTheme();
  useEffect(() => { installFeel(); }, []);
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
