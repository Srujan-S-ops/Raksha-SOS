"use client";
import { useTheme } from '@/lib/theme';

/** Keeps the theme (and the Android status bar) in step with the saved choice and the phone's setting. */
export default function ThemeSync() {
  useTheme();
  return null;
}
