import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readdirSync('src/styles').filter((f) => f.endsWith('.css')).map((f) => [f, readFileSync(`src/styles/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')] as const);

/** The classes that a screen has besides `screen`, out of the code that makes them. */
const kinds = (): string[] => {
  const found = new Set<string>();
  for (const f of readdirSync('src/ui/screens').filter((n) => n.endsWith('.ts'))) {
    const code = readFileSync(`src/ui/screens/${f}`, 'utf8');
    for (const m of code.matchAll(/super\(host, '([\w-]+)'(?:, '([\w -]+)')?/g)) for (const c of (m[2] ?? '').split(' ')) if (c) found.add(c);
    for (const m of code.matchAll(/this\.el\.classList\.add\(([^)]+)\)/g)) for (const c of m[1].matchAll(/'([\w-]+)'/g)) found.add(c[1]);
  }
  return [...found, 'derail-screen', 'detour', 'ceiling'];
};

describe('a screen that is not shown', () => {
  it('is never brought back by a rule of its own, where it would lie over the game and take every press', () => {
    const all = kinds();
    expect(all.length).toBeGreaterThan(3);
    const wrong: string[] = [];
    for (const [file, text] of css) {
      for (const m of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (!/(^|;|\s)display:(?!\s*none)/.test(m[2])) continue;
        for (const s of m[1].split(',').map((x) => x.trim())) {
          // Only rules for the screen itself, not for what is inside it.
          const last = s.split(/[\s>+~]+/).pop()!;
          if (last !== s && !s.startsWith('html')) continue;
          if (/\.show|:not\(/.test(last)) continue;
          if (last === '.screen' || all.some((k) => last.split(/(?=[.:#[])/).includes(`.${k}`))) wrong.push(`${file}: ${s}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('cannot be pressed even so', () => {
    expect(css.find(([f]) => f === 'base.css')![1]).toMatch(/\.screen:not\(\.show\)\s*\{\s*pointer-events:\s*none\s*!important/);
  });

  it('and the pictures of the film never lie over the button that skips it', () => {
    const frame = css.find(([f]) => f === 'film.css')![1].match(/\.film__frame\s*\{([^}]*)\}/)![1];
    expect(frame).toMatch(/isolation:\s*isolate/);
    expect(frame).toMatch(/pointer-events:\s*none/);
  });
});

describe('every screen', () => {
  it('has its box on the page, or the game never starts', () => {
    const page = readFileSync('index.html', 'utf8');
    const src = ['src/ui/UIController.ts', ...readdirSync('src/ui/screens').filter((f) => f.endsWith('.ts')).map((f) => `src/ui/screens/${f}`)].map((f) => readFileSync(f, 'utf8')).join('\n');
    const ids = [...src.matchAll(/(?:super\(host|new \w+Screen\(this), '([\w-]+)'/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(8);
    expect(ids.filter((id) => !page.includes(`id="${id}"`))).toEqual([]);
  });
});
