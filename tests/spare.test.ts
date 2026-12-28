import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const code = readFileSync('src/rendering/WorldRenderer.ts', 'utf8');
const spare = readFileSync('src/rendering/Spare.ts', 'utf8');

describe('a graphics card that lets go of the picture', () => {
  it('is asked to give it back, and the plain picture is shown until then', () => {
    expect(spare).toContain('webglcontextlost');
    expect(spare).toContain('e.preventDefault()');
    expect(spare).toContain('webglcontextrestored');
    expect(code).toContain('if (this.spare.lost) this.spare.show(this.canvas);');
  });
});
