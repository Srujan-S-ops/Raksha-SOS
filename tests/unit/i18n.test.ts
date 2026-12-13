import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import hi from '../../lib/translations/hi.ts';
import bn from '../../lib/translations/bn.ts';
import te from '../../lib/translations/te.ts';
import mr from '../../lib/translations/mr.ts';
import ta from '../../lib/translations/ta.ts';
import kn from '../../lib/translations/kn.ts';

const DICTS: Record<string, Record<string, string>> = { hi, bn, te, mr, ta, kn };
const ROOTS = ['app', 'components', 'lib', 'hooks'];

/** Every English phrase the code passes to t(), tk() or tRich(). */
export function phrasesInCode(): Set<string> {
  const found = new Set<string>();
  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir)) {
      const p = path.join(dir, name);
      if (fs.statSync(p).isDirectory()) { walk(p); continue; }
      if (!/\.tsx?$/.test(name) || p.includes('translations')) continue;
      const sf = ts.createSourceFile(p, fs.readFileSync(p, 'utf8'), ts.ScriptTarget.Latest, true,
        name.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      const visit = (n: ts.Node) => {
        if (ts.isCallExpression(n) && /^(t|tk|tRich)$/.test(n.expression.getText(sf))) {
          const arg = n.arguments[0];
          if (arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg))) found.add(arg.text);
        }
        ts.forEachChild(n, visit);
      };
      visit(sf);
    }
  };
  ROOTS.forEach(walk);
  return found;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
const tags = (s: string) => [...s.matchAll(/<(\/?\w+)>/g)].map(m => m[1]).sort();

describe('translations', () => {
  const phrases = phrasesInCode();

  it('finds the phrases in the code', () => {
    assert.ok(phrases.size > 400, `only ${phrases.size} phrases found`);
    assert.ok(phrases.has('Send request') || phrases.has('SOS'));
  });

  for (const [lang, dict] of Object.entries(DICTS)) {
    it(`${lang}: every phrase on screen has a translation`, () => {
      const missing = [...phrases].filter(p => !dict[p]?.trim());
      assert.deepEqual(missing, [], `${missing.length} phrases have no ${lang} translation`);
    });

    it(`${lang}: translations keep every {value} and <tag>`, () => {
      const broken = Object.entries(dict)
        .filter(([en, tr]) => placeholders(en).join() !== placeholders(tr).join() || tags(en).join() !== tags(tr).join())
        .map(([en]) => en);
      assert.deepEqual(broken, []);
    });

    it(`${lang}: holds no phrases the code no longer uses`, () => {
      const stale = Object.keys(dict).filter(en => !phrases.has(en));
      assert.deepEqual(stale, []);
    });
  }
});
