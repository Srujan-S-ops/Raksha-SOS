import React from 'react';
import { t } from '@/lib/i18n';

/**
 * A translated phrase with formatting: tags in the phrase become elements.
 *   tRich('Tap <b>0 five times quickly</b>.', { b: c => <b className="text-fg">{c}</b> })
 * Translations keep the tags, so the bold words move with the grammar of each language.
 */
export function tRich(
  en: string,
  tags: Record<string, (children: React.ReactNode) => React.ReactNode>,
  vars?: Record<string, string | number>,
): React.ReactNode {
  const s = t(en, vars);
  const out: React.ReactNode[] = [];
  const re = /<(\w+)>([\s\S]*?)<\/\1>/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const render = tags[m[1]];
    out.push(<React.Fragment key={m.index}>{render ? render(m[2]) : m[2]}</React.Fragment>);
    last = re.lastIndex;
  }
  if (last < s.length) out.push(s.slice(last));
  return <>{out}</>;
}
