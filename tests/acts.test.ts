import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? sources(join(dir, f.name)) : f.name.endsWith('.ts') ? [join(dir, f.name)] : []));

describe('buttons', () => {
  it('never share a name with one that the frame around the screens keeps for itself', () => {
    const frame = readFileSync('src/ui/UIController.ts', 'utf8');
    const kept = [...frame.matchAll(/el\.dataset\.act === '([\w-]+)'/g)].map((m) => m[1]);
    expect(kept).toContain('deed');
    const clashes = sources('src/ui/screens').flatMap((file) => {
      const text = readFileSync(file, 'utf8');
      const used = [...text.matchAll(/data-act="([\w-]+)"/g), ...text.matchAll(/offerButton\([^,]+, '([\w-]+)'/g)].map((m) => m[1]);
      return used.filter((act) => kept.includes(act)).map((act) => `${file}: ${act}`);
    });
    expect(clashes).toEqual([]);
  });
});
