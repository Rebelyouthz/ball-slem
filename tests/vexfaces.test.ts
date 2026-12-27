import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { VEX, VEX_CELLS, VEX_LOOKS } from '../src/ui/face/Mouths';
import { VEX_MOOD, vexScripted } from '../src/ui/Mood';
import repliker from '../docs/masterplan/repliker.json';

describe("Vex's thirty-two faces", () => {
  it('are on one sheet, and every one of them is used by somebody', () => {
    expect(existsSync('src/assets/art/cards/faces_vex.webp')).toBe(true);
    expect(VEX_CELLS).toHaveLength(32);
    expect(VEX.grid![0] * VEX.grid![1]).toBe(32);
    const used = new Set(Object.values(VEX_LOOKS).flat());
    // The one with closed eyes is what he blinks with.
    used.add(VEX.shut!);
    expect(VEX_CELLS.filter((_, i) => !used.has(i))).toEqual([]);
  });

  it('answer to every mood of a line and to every word in the script', () => {
    for (const tone of Object.keys(VEX_MOOD)) expect(VEX_LOOKS[tone], tone).toBeTruthy();
    for (const cell of VEX_CELLS) expect(VEX_LOOKS[cell], cell).toBeTruthy();
    const words = new Set((repliker as { who: string; mood?: string }[]).filter((r) => r.who === 'vex' && r.mood).map((r) => r.mood!));
    expect(words.size).toBeGreaterThan(5);
    for (const w of words) {
      expect(VEX_LOOKS[w], w).toBeTruthy();
      expect(vexScripted(w), w).toBeTruthy();
    }
  });

  it('have their mouths in the lower half of the face, and closed is never upside down', () => {
    for (const [cell, [lx, , rx, , top, bottom, , chin]] of Object.entries(VEX.mouths)) {
      expect(rx - lx, cell).toBeGreaterThan(0.08);
      expect(top, cell).toBeGreaterThan(0.5);
      expect(bottom, cell).toBeGreaterThan(top);
      expect(chin, cell).toBeGreaterThan(bottom);
    }
  });
});
