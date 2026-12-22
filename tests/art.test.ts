import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BUILDINGS } from '../src/rpg/Settlement';
import { META_UPGRADES } from '../src/rpg/catalog/MetaUpgrades';
import { RELIC_CATALOG } from '../src/rpg/catalog/Relics';
import { SKILL_NODES } from '../src/rpg/catalog/Skills';
import { IMPLANT_CATALOG } from '../src/slimeware/Implants';
import { BOSS_ROSTER, ENEMY_INFO } from '../src/world/Entities';

/** A missing picture shows up as a grey symbol, which nobody notices until a player does. */
const have = new Set(
  ['items', 'cards', 'world'].flatMap((dir) => readdirSync(join('src/assets/art', dir)).map((f) => f.replace(/\.webp$/, '')))
);
const missing = (ids: readonly string[]) => ids.filter((id) => !have.has(id));

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(join(dir, e.name)) : e.name.endsWith('.ts') ? [readFileSync(join(dir, e.name), 'utf8')] : []
  );
}

describe('painted pictures', () => {
  it('exist for everything that can be found, bought or built', () => {
    expect(missing([...META_UPGRADES, ...RELIC_CATALOG, ...SKILL_NODES, ...IMPLANT_CATALOG].map((d) => d.id))).toEqual([]);
    expect(missing(BUILDINGS.map((b) => `bld_${b.id}`))).toEqual([]);
  });

  it('exist for every enemy and boss', () => {
    expect(missing(Object.keys(ENEMY_INFO).map((t) => `en_${t}`))).toEqual([]);
    expect(missing(BOSS_ROSTER.map((_, i) => `bo_${i}`))).toEqual([]);
  });

  it('exist for every picture the menus ask for by name', () => {
    const asked = new Set<string>();
    for (const text of sources('src/ui')) {
      for (const [, id] of text.matchAll(/\bart\('([a-z0-9_]+)'/g)) asked.add(id);
      for (const [, id] of text.matchAll(/\bart: '([a-z0-9_]+)'/g)) asked.add(id);
      for (const [, id] of text.matchAll(/\bach_\w+: '([a-z0-9_]+)'/g)) asked.add(id);
    }
    expect(asked.size).toBeGreaterThan(30);
    expect(missing([...asked].filter((id) => !(id in ENEMY_INFO)))).toEqual([]);
  });
});
