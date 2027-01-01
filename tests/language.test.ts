import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { EN } from '../src/i18n/en';

const ROOT = join(__dirname, '..', 'src');
/** The page with the plan is not part of the game. It is written for the one who ordered it, in Swedish only. */
const PLAN = join(ROOT, 'plan');
const I18N = join(ROOT, 'i18n') + sep;
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? (join(dir, f.name) === PLAN ? [] : files(join(dir, f.name))) : f.name.endsWith('.ts') && !f.name.endsWith('.d.ts') && !['en.ts', 'LanguageGate.ts', 'SideTakesSv.ts'].includes(f.name) ? [join(dir, f.name)] : [],
  );

/** Words that name something in the code, and are turned into the other language with word() where they are shown. */
const NAMES = /^(Blixt|Magma|Syra|Krono|Kinetik|Kristall)$/;
/** Swedish without a letter that gives it away. */
const SWEDISH = /[åäöÅÄÖ]|\b(och|eller|inte|till|med|som|din|ditt|guld|kristaller|skada|nyckel|nycklar|ritning|liv|chans|kvar|nivåer|dyk|hopp|fart)\b/;

const used = new Map<string, string>();
const bare: string[] = [];
for (const file of files(ROOT)) {
  const src = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const where = (n: ts.Node) => `${file.slice(ROOT.length + 1)}:${src.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
  const visit = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) || ts.isTypeNode(n)) return;
    if (ts.isTaggedTemplateExpression(n) && n.tag.getText() === 'tr') {
      const t = n.template;
      used.set(ts.isNoSubstitutionTemplateLiteral(t) ? t.text : t.head.text + t.templateSpans.map((s, i) => `{${i}}${s.literal.text}`).join(''), where(n));
      if (!ts.isNoSubstitutionTemplateLiteral(t)) t.templateSpans.forEach((s) => visit(s.expression));
      return;
    }
    const text = ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) ? n.text : '';
    if (!file.startsWith(I18N) && SWEDISH.test(text) && !NAMES.test(text) && !text.includes(' / Language')) bare.push(`${where(n)} ${text.trim()}`);
    ts.forEachChild(n, visit);
  };
  visit(src);
}
const holes = (s: string) => [...s.matchAll(/\{\d+\}/g)].map((m) => m[0]).sort().join();

describe('two languages', () => {
  it('has every text in English', () => {
    expect([...used].filter(([key]) => !(key in EN)).map(([key, at]) => `${at} ${key}`)).toEqual([]);
  });

  it('puts the same values in both', () => {
    expect(Object.entries(EN).filter(([sv, en]) => holes(sv) !== holes(en))).toEqual([]);
  });

  it('keeps no English for a text that is gone', () => {
    expect(Object.keys(EN).filter((key) => !used.has(key) && !NAMES.test(key))).toEqual([]);
  });

  it('leaves no Swedish outside tr', () => {
    expect(bare).toEqual([]);
  });
});
