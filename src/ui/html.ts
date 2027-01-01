import { keyHint } from './GelKey';
import { touchKeys } from '../input/TouchLayout';
import { fusionName } from '../rpg/Fusion';
import { grade } from '../rpg/Grade';
import type { LootKind, LootLine } from '../core/EventBus';
import { lang, THOUSANDS, decimals, tr } from '../i18n';
import { input } from '../input/InputManager';
import type { FullPlayerStats } from '../rpg/Progression';
import { saveStore } from '../rpg/SaveStore';
import type { StatLine } from '../rpg/StatLines';
import { slimeware } from '../slimeware/SlimewareSystem';
import { art } from './Art';
import { icon, IconName, say } from './Icons';
import type { Offer, Price } from './LabEconomy';

/** Small pieces of markup shared by the screens. */

export function num(n: number): string {
  return Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, THOUSANDS);
}

export function price(p: Price): string {
  return [
    p.gold ? `${icon('coin')}<span>${num(p.gold)}</span>` : '',
    p.shards ? `${icon('shard')}<span>${num(p.shards)}</span>` : '',
  ].join('');
}

export function pips(on: number, total: number): string {
  let out = '<span class="pips">';
  for (let i = 0; i < total; i++) out += `<i${i < on ? ' class="on"' : ''}></i>`;
  return `${out}</span>`;
}

export function badge(n: number): string {
  return n > 0 ? `<span class="badge num">${n}</span>` : '';
}

export function meter(value: number, cls = ''): string {
  return `<div class="meter ${cls}" style="--v:${Math.max(0, Math.min(1, value)).toFixed(3)}"><i></i></div>`;
}

export function loot(gold: number, shards: number, blueprint = false): string {
  return `<span class="loot num">${gold || !shards ? `<span>${icon('coin')}${num(gold)}</span>` : ''}<span>${icon('shard')}${num(shards)}</span>${
    blueprint ? `<span title="${tr`Ritning`}">${icon('blueprint')}</span>` : ''
  }</span>`;
}

const LOOT: Record<LootKind, { art: string; name: string }> = {
  gold: { art: 'cur_gold', name: tr`guld` },
  shards: { art: 'cur_shards', name: tr`skärvor` },
  gems: { art: 'cur_gems', name: tr`kristaller` },
  keys: { art: 'cur_key', name: tr`nyckel` },
  hp: { art: 'cur_hp', name: 'HP' },
  lives: { art: 'cur_life', name: tr`liv` },
  blueprint: { art: 'blueprint', name: tr`ritning` },
};

/** The same in one short line, for a sign that is only up for a moment. */
export const lootBits = (lines: readonly LootLine[]): string =>
  `<span class="loot num">${lines.slice(0, 3).map((l) => `<span>${art(LOOT[l.kind].art)}${num(l.amount)}</span>`).join('')}</span>`;

export function lootRow(lines: readonly LootLine[]): string {
  return `<ul class="lootrow">${lines
    .map((l, i) => `<li style="--i:${i}">${art(LOOT[l.kind].art)}<b class="num">+${num(l.amount)}</b><span>${LOOT[l.kind].name}</span></li>`)
    .join('')}</ul>`;
}

export function statList(lines: readonly StatLine[]): string {
  const glyph: Record<StatLine['tone'], IconName> = { up: 'up', down: 'down', neutral: 'dot' };
  return `<ul class="stat-diff-list">${lines
    .map((l) => `<li class="stat-line is-${l.tone}">${icon(glyph[l.tone])}<span>${say(l.text)}</span></li>`)
    .join('')}</ul>`;
}

/** The main button of a detail panel, straight from what the economy offers. */
export function offerButton(offer: Offer, act: string, arg: string, nav?: string): string {
  const off = offer.action === 'none' || offer.action === 'blocked' || !offer.affordable;
  const tone = off ? '' : offer.action === 'equip' ? 'btn--go' : 'btn--gold';
  return `<button type="button" class="btn ${tone} btn--wide" data-act="${act}" data-arg="${arg}"${nav ? ` data-nav="${nav}"` : ''}${
    off ? ' aria-disabled="true"' : ''
  }><span>${offer.label}</span>${offer.price ? `<span class="btn__cost">${price(offer.price)}</span>` : ''}</button>`;
}

export function wallet(): string {
  return `<div class="wallet" aria-label="${tr`Plånbok`}">
    <span class="wallet__item" title="${tr`Guld`}">${icon('coin')}<b>${num(saveStore.data.gold)}</b></span>
    <span class="wallet__item" title="${tr`Kärnskärvor`}">${icon('shard')}<b>${num(saveStore.data.coreShards)}</b></span>
  </div>`;
}

export function weaponName(stats: FullPlayerStats): string {
  if (stats.fit.heart) return fusionName(slimeware.equipped.weapon, stats.fit.heart);
  if (stats.sw.weaponKind === 'pistol') {
    return stats.pistolMk >= 5 ? tr`Guldmagnum` : stats.pistolMk >= 3 ? tr`Dubbelpistol` : tr`Gruvpistol`;
  }
  return slimeware.getEquipped('weapon').name;
}

export function weaponMk(stats: FullPlayerStats): number {
  return stats.sw.weaponKind === 'pistol' ? stats.pistolMk : slimeware.getLevel(slimeware.equipped.weapon);
}

/** Everything the stat sheets can show, with one picture and one name each. */
const STATS = {
  hp: { art: 'cur_hp', name: tr`Hälsa` },
  lives: { art: 'cur_life', name: tr`Liv` },
  jump: { art: 'meta_jump', name: tr`Hopphöjd`, unit: '%' },
  speed: { art: 'stat_speed', name: tr`Fart`, unit: '%' },
  dps: { art: 'wpn_pistol', name: tr`Skada per sekund` },
  tolerance: { art: 'meta_chrome', name: tr`Bio-tolerans`, unit: 'MW' },
  damage: { art: 'stat_burst', name: tr`Skada per salva` },
  rate: { art: 'stat_rate', name: tr`Salvor per sekund`, digits: 1 },
  crit: { art: 'stat_crit', name: tr`Kritisk chans`, unit: '%' },
  lift: { art: 'thr_microjets', name: tr`Rekyllyft`, unit: '%' },
} satisfies Record<string, { art: string; name: string; unit?: string; digits?: number }>;

/** "54 → 63" when a value changes, or just the value. */
export function statRow(id: keyof typeof STATS, now: number, next = now): string {
  const s: { art: string; name: string; unit?: string; digits?: number } = STATS[id];
  const f = (v: number) =>
    (s.digits ? decimals(v, s.digits) : num(Math.round(v))) + (s.unit ? (s.unit === '%' && lang === 'en' ? '%' : `\u00a0${s.unit}`) : '');
  const changed = f(now) !== f(next);
  return `<li class="${changed ? (next > now ? 'is-better' : 'is-worse') : ''}">${art(s.art)}<span>${s.name}</span><b class="num">${
    changed ? `<s>${f(now)}</s>${icon('next')}${f(next)}` : f(now)
  }</b></li>`;
}

/** Heading of a list or a section: a painted picture, the title and a quiet note to the right. */
export function heading(picture: string, text: string, note = '', level: 2 | 3 = 3): string {
  return `<h${level} class="section-title">${picture}<span>${text}</span>${note ? `<small>${note}</small>` : ''}</h${level}>`;
}

/** On a touch screen a control is shown as the picture on its button. */
const TOUCH_KEYS: Record<string, string> = {
  move: 'stick_move',
  aim: 'stick_aim',
  fire: 'stick_aim',
  slam: 'btn_stomp',
  pause: 'btn_pause',
};

export function key(name: string): string {
  const g = input.glyph(name);
  if (input.device === 'touch') {
    const id=touchKeys.find(id=>id===name);
    if(id)return `<kbd class="kbd--art" role="img" aria-label="${g}">${keyHint(id)}</kbd>`;
  }
  if (input.device === 'touch' && TOUCH_KEYS[name]) return `<kbd class="kbd--art" role="img" aria-label="${g}">${art(TOUCH_KEYS[name])}</kbd>`;
  return g ? `<kbd>${g}</kbd>` : '';
}

/** The row at the bottom that says what the buttons do. Hidden on touch, where they are visible. */
export function hints(...pairs: readonly (readonly [string, string])[]): string {
  if (input.device === 'touch') return '<footer class="hints"></footer>';
  return `<footer class="hints">${pairs.map(([k, label]) => `<span>${key(k)}${label}</span>`).join('')}</footer>`;
}

export function gradeLabel(id: string): string {
  const g = grade(id);
  return `<span class="grade-label" style="color:${g.color}">${g.label}</span>`;
}
