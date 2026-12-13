"use client";
import React, { useEffect } from 'react';
import { useAppStore } from '@/lib/Store';
import { setActiveLanguage } from '@/lib/i18n';

/**
 * Applies the chosen language to everything below it. Changing language redraws the app once
 * (the key changes), so every screen picks up the new phrases, not only the ones that happen to
 * re-render.
 */
export default function LangRoot({ children }: { children: React.ReactNode }) {
  const { language } = useAppStore();
  setActiveLanguage(language);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  return <React.Fragment key={language}>{children}</React.Fragment>;
}
