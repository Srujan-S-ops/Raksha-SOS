import hi from './translations/hi.ts';
import bn from './translations/bn.ts';
import te from './translations/te.ts';
import mr from './translations/mr.ts';
import ta from './translations/ta.ts';
import kn from './translations/kn.ts';

/**
 * Translations. Every phrase on screen is written in English and passed through t(), which looks
 * it up in the chosen language and falls back to English when a phrase has no translation.
 *
 *   t('Send request')                       plain text
 *   t('Request sent to {name}.', { name })  with values; the translation keeps {name}
 *   tk('Home')                              marks a phrase defined outside a component (a list of
 *                                            tabs, say); translate it with t(value) where it's shown
 *
 * Phrases with bold words or links use tRich() from lib/i18nRich.tsx. tests/unit/i18n.test.ts
 * checks that every phrase in the code has a translation in every language.
 *
 * Not translated on purpose: the legal documents (English is the official version) and the alert
 * messages sent to contacts (they may not read the sender's language).
 */
export type AppLanguage = 'en' | 'hi' | 'bn' | 'te' | 'mr' | 'ta' | 'kn';

export const languages: { code: AppLanguage; name: string; english: string }[] = [
  { code: 'en', name: 'English', english: 'English' },
  { code: 'hi', name: 'हिन्दी', english: 'Hindi' },
  { code: 'bn', name: 'বাংলা', english: 'Bengali' },
  { code: 'te', name: 'తెలుగు', english: 'Telugu' },
  { code: 'mr', name: 'मराठी', english: 'Marathi' },
  { code: 'ta', name: 'தமிழ்', english: 'Tamil' },
  { code: 'kn', name: 'ಕನ್ನಡ', english: 'Kannada' },
];

export const DICTIONARIES: Record<Exclude<AppLanguage, 'en'>, Record<string, string>> = { hi, bn, te, mr, ta, kn };

export const isLanguage = (x: unknown): x is AppLanguage => languages.some(l => l.code === x);

let active: AppLanguage = 'en';
/** Set by LangRoot before the app renders, and again whenever the language changes. */
export function setActiveLanguage(lang: string) { active = isLanguage(lang) ? lang : 'en'; }
export const activeLanguage = () => active;

export function t(en: string, vars?: Record<string, string | number>): string {
  const s = active === 'en' ? en : (DICTIONARIES[active][en] ?? en);
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

/** Marks a phrase for translation without translating it yet (see above). */
export const tk = <T extends string>(en: T): T => en;
