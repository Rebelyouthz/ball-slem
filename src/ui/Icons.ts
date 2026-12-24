import { AND, lang } from '../i18n';
import { artUrl } from '../assets/artFiles';

/**
 * One SVG sprite for the small signs in the interface: arrows, switches, states. Things in the
 * game have painted pictures instead, see `art()`.
 *
 * Icons are drawn on a 24x24 grid. Two-tone icons use `currentColor` plus an opacity layer.
 */

const SYMBOLS = {
  // --- Currencies and loot (own colours) ---
  coin: `<circle cx="12" cy="12" r="9.2" fill="#b86a10"/><circle cx="12" cy="11.4" r="8.8" fill="#ffc53d"/><circle cx="12" cy="11.4" r="6.4" fill="#e8960f"/><circle cx="12" cy="11.9" r="6" fill="#ffd566"/><path d="M12 7.6l3.6 4.1-3.6 4.1-3.6-4.1z" fill="#b86a10"/><path d="M5.6 8.4a7.4 7.4 0 0 1 5-3.9" stroke="#fff3c4" stroke-width="1.3" stroke-linecap="round" fill="none"/>`,
  gem: `<path d="M6.5 3.8h11L22 9.4 12 21.4 2 9.4z" fill="#0e7490"/><path d="M6.5 3.8L8.6 9.4H2z" fill="#a5f3fc"/><path d="M17.5 3.8L15.4 9.4H22z" fill="#38bdf8"/><path d="M6.5 3.8h11l-2.1 5.6H8.6z" fill="#cffafe"/><path d="M8.6 9.4h6.8L12 21.4z" fill="#5fd9f5"/><path d="M2 9.4h6.6L12 21.4z" fill="#22b8da"/>`,
  key: `<circle cx="7.6" cy="8" r="5.6" fill="#8a4b08"/><circle cx="7.6" cy="7.5" r="5.4" fill="#ffd34d"/><circle cx="7.6" cy="7.5" r="2.2" fill="#3a2205"/><path d="M11.2 11.2l9.2 9.2M17 17l2.6-2.6M13.9 13.9l2.3-2.3" stroke="#8a4b08" stroke-width="3.6" stroke-linecap="round"/><path d="M11.2 10.8l9.2 9.2M17 16.6l2.6-2.6M13.9 13.5l2.3-2.3" stroke="#ffd34d" stroke-width="2.2" stroke-linecap="round"/>`,
  shard: `<path d="M12.6 1.6l6 7.6-3.4 13.2-6.4-3.2L5 9.8z" fill="#5b21b6"/><path d="M12.6 1.6l-1.4 9.2L5 9.8z" fill="#e2d1ff"/><path d="M12.6 1.6l6 7.6-7.4 1.6z" fill="#c8a4ff"/><path d="M11.2 10.8l7.4-1.6-3.4 13.2z" fill="#9b5cf6"/><path d="M5 9.8l6.2 1 4 11.6-6.4-3.2z" fill="#b98cff"/>`,
  blueprint: `<path d="M4 4.5h13.2a2.6 2.6 0 0 1 2.6 2.6v12.4H6.6A2.6 2.6 0 0 1 4 16.9z" fill="#0b4a6b"/><path d="M4 4.5h13.2a2.6 2.6 0 0 1 2.6 2.6v12.4H6.6A2.6 2.6 0 0 1 4 16.9z" fill="none" stroke="#5fd9f5" stroke-width="1.5"/><path d="M7.4 15.8V9.6h4.2v6.2M11.6 12.4h4.8v3.4H7.4M7.4 7.4h9" stroke="#bff0ff" stroke-width="1.3" fill="none"/>`,
  chest: `<path d="M3 11h18v8.4a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 19.4z" fill="#8a4b1c"/><path d="M3 11V9.4A5.4 5.4 0 0 1 8.4 4h7.2A5.4 5.4 0 0 1 21 9.4V11z" fill="#b3682b"/><path d="M3 10.2h18v2H3zM6 4.6v16.2M18 4.6v16.2" stroke="#ffc53d" stroke-width="1.6" fill="none"/><rect x="9.8" y="9.2" width="4.4" height="5" rx="1" fill="#ffd566" stroke="#7a3f08" stroke-width=".8"/><circle cx="12" cy="11.4" r=".9" fill="#3a2205"/>`,
  heart: `<path d="M12 21C5.4 16.2 2.4 12.7 2.4 8.7A5.1 5.1 0 0 1 12 6.4a5.1 5.1 0 0 1 9.6 2.3c0 4-3 7.5-9.6 12.3z" fill="#ff4f62"/><path d="M5 8.6a2.8 2.8 0 0 1 2.7-2.7" stroke="#ffd0d6" stroke-width="1.6" stroke-linecap="round" fill="none"/>`,

  // --- Navigation and state ---
  play: `<path d="M6 3.6l14.4 8.4L6 20.4z" fill="currentColor"/>`,
  pause: `<rect x="5.4" y="4" width="4.6" height="16" rx="1" fill="currentColor"/><rect x="14" y="4" width="4.6" height="16" rx="1" fill="currentColor"/>`,
  back: `<path d="M14.6 4.4L7 12l7.6 7.6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="square"/>`,
  next: `<path d="M9.4 4.4L17 12l-7.6 7.6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="square"/>`,
  close: `<path d="M5.4 5.4l13.2 13.2M18.6 5.4L5.4 18.6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/>`,
  talk: `<path d="M3 4.4h18v11.8h-8.2L7.4 21v-4.800H3z" fill="currentColor"/><path d="M7 8.600h10M7 12h6.400" stroke="#0a1015" stroke-width="1.800"/>`,
  up: `<path d="M12 5l8 10.6h-5V20H9v-4.4H4z" fill="currentColor"/>`,
  down: `<path d="M12 19L4 8.4h5V4h6v4.4h5z" fill="currentColor"/>`,
  dot: `<rect x="8.6" y="8.6" width="6.8" height="6.8" transform="rotate(45 12 12)" fill="currentColor"/>`,
  check: `<path d="M4 12.6l5.2 5.2L20 6.6" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="square"/>`,
  lock: `<path d="M7 10V7.6a5 5 0 0 1 10 0V10" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="4.4" y="10" width="15.2" height="11" rx="1.6" fill="currentColor"/><path d="M12 13.6v3.6" stroke="#0a1015" stroke-width="2.4" stroke-linecap="round"/>`,
  unlock: `<path d="M7 10V7.6a5 5 0 0 1 9.6-2" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="4.4" y="10" width="15.2" height="11" rx="1.6" fill="currentColor"/><path d="M12 13.6v3.6" stroke="#0a1015" stroke-width="2.4" stroke-linecap="round"/>`,
  sound: `<path d="M3 9h4.4L13 4.4v15.2L7.4 15H3z" fill="currentColor"/><path d="M16 8.4a5 5 0 0 1 0 7.2M18.6 5.8a8.6 8.6 0 0 1 0 12.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  mute: `<path d="M3 9h4.4L13 4.4v15.2L7.4 15H3z" fill="currentColor"/><path d="M16.4 9.4l5 5.2M21.4 9.4l-5 5.2" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`,
  settings: `<path d="M4 7h7M17 7h3M4 17h3M13 17h7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="14" cy="7" r="2.8" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="10" cy="17" r="2.8" fill="none" stroke="currentColor" stroke-width="2.4"/>`,
  reroll: `<path d="M19.4 9A8 8 0 0 0 5.2 7.6L3.4 9.8M4.6 15a8 8 0 0 0 14.2 1.4l1.8-2.2" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M3 4.6v5.6h5.6zM21 19.4v-5.6h-5.6z" fill="currentColor"/>`,
  info: `<circle cx="12" cy="12" r="9.6" fill="currentColor" opacity=".25"/><path d="M12 10.8v6M12 7v.4" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>`,
  star: `<path d="M12 2.2l2.9 6.4 7 .8-5.2 4.7 1.5 6.9L12 17.5 5.8 21l1.5-6.9L2.1 9.4l7-.8z" fill="currentColor"/>`,
  touch: `<path d="M9 11.400V5.200a1.900 1.900 0 0 1 3.800 0v5l5 1.200c1.400.3 2 1.300 1.800 2.700l-.8 5.300c-.2 1.200-1 1.800-2.200 1.800h-5.200c-1 0-1.700-.4-2.300-1.200l-4-5.600c-1.200-1.800 1-3.300 2.300-2z" fill="currentColor"/><path d="M5.800 7.800a5.200 5.200 0 1 1 10.200 0" fill="none" stroke="currentColor" stroke-width="1.600" opacity=".55"/>`,

  // --- Sections ---
  home: `<path d="M2.400 11.600L12 3.400l9.600 8.200v1.600h-2V21H4.400v-7.800h-2z" fill="currentColor"/><rect x="9.600" y="13.400" width="4.800" height="7.600" fill="#0a1015"/>`,
  dna: `<path d="M7 2.600c0 6 10 6.800 10 9.400s-10 3.400-10 9.400" fill="none" stroke="currentColor" stroke-width="2.200"/><path d="M17 2.600c0 6-10 6.800-10 9.400s10 3.400 10 9.400" fill="none" stroke="currentColor" stroke-width="2.200" opacity=".6"/><path d="M8.400 5.200h7.200M9.400 9h5.200M9.400 15h5.200M8.400 18.800h7.200" stroke="currentColor" stroke-width="1.700"/>`,
  gun: `<path d="M2 6.600h17.400l1.200 1.400h1.400v4h-9.200l-1 3.200H9.400L8 20.600H2.800l1.700-8.200H2z" fill="currentColor"/><path d="M5 9.400h9" stroke="#0a1015" stroke-width="1.500"/>`,
  chip: `<rect x="6" y="6" width="12" height="12" rx="1.600" fill="currentColor"/><path d="M9 6V2.600M15 6V2.600M9 21.400V18M15 21.400V18M6 9H2.600M6 15H2.600M21.400 9H18M21.400 15H18" stroke="currentColor" stroke-width="2"/><rect x="9.400" y="9.400" width="5.200" height="5.200" fill="#0a1015"/>`,
  quest: `<path d="M5 3h11.400L20 6.600V21H5z" fill="currentColor"/><path d="M8.400 9.400h7.600M8.400 13h7.600M8.400 16.600h4.600" stroke="#0a1015" stroke-width="1.800"/>`,
  vault: `<rect x="2.600" y="3.600" width="18.800" height="16" rx="1.800" fill="currentColor"/><circle cx="12" cy="11.600" r="5" fill="#0a1015"/><circle cx="12" cy="11.600" r="2" fill="currentColor"/><path d="M12 5.600v2.600M12 15v2.600M6 11.600h2.600M15.400 11.600H18" stroke="currentColor" stroke-width="1.700"/><path d="M5.400 19.600V22M18.600 19.600V22" stroke="currentColor" stroke-width="2.600"/>`,
  capsule: `<path d="M6.400 8a5.600 5.600 0 0 1 11.200 0v8H6.400z" fill="currentColor" opacity=".35"/><path d="M6.400 16V8a5.600 5.600 0 0 1 11.200 0v8" fill="none" stroke="currentColor" stroke-width="2"/><rect x="4" y="16" width="16" height="5" rx="1.200" fill="currentColor"/><circle cx="12" cy="11.400" r="3" fill="currentColor"/>`,
  trophy: `<path d="M7 3h10v7.400a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 5H3.600c0 4 1.400 5.800 4 6.200M17 5h3.400c0 4-1.400 5.800-4 6.200" fill="none" stroke="currentColor" stroke-width="1.900"/><path d="M10.800 15h2.400v3h3v3H7.800v-3h3z" fill="currentColor"/>`,
  calendar: `<path d="M3.600 5h16.800v15.400H3.600z" fill="currentColor"/><path d="M3.600 9.600h16.800" stroke="#0a1015" stroke-width="1.500"/><path d="M8 2.600v4M16 2.600v4" stroke="currentColor" stroke-width="2.400"/><path d="M7 13h2.600M11 13h2.600M15 13h2M7 16.800h2.600M11 16.800h2.600" stroke="#0a1015" stroke-width="2.200"/>`,
  camp: `<path d="M12 3.200L22.400 20H1.600z" fill="currentColor"/><path d="M12 10.400L16.600 20H7.400z" fill="#0a1015"/><path d="M12 3.200l-1.800-2M12 3.200l1.800-2" stroke="currentColor" stroke-width="1.800"/>`,
  skull: `<path d="M12 2.400c-5.400 0-9 3.600-9 8.400 0 3 1.400 5 3.600 6.200V21h10.800v-4c2.200-1.200 3.600-3.200 3.600-6.200 0-4.800-3.600-8.400-9-8.400z" fill="currentColor"/><circle cx="8.400" cy="11.200" r="2.300" fill="#0a1015"/><circle cx="15.600" cy="11.200" r="2.300" fill="#0a1015"/><path d="M12 14.200l-1.200 2.400h2.400zM10 18.200V21M14 18.200V21" stroke="#0a1015" stroke-width="1.300" fill="#0a1015"/>`,

  // --- Abilities, elements and base buildings ---
  fire: `<path d="M12.600 1.800c.8 4-4.600 6.200-6.400 10.200C4.200 17 7.400 22.200 12 22.200s8-3.800 7-8.800c-.5-2.600-2-4-2.600-6.200-1 .8-1.600 2-1.800 3.200-1.800-2-2.600-5.200-2-8.600z" fill="currentColor"/><path d="M12.200 12.400c-1.800 2-3 3-3 5a3 3 0 0 0 6 .2c0-2-1.800-2.800-3-5.200z" fill="#0a1015" opacity=".55"/>`,
  hammer: `<path d="M8 2.600h9.400l3 3.600v2.600H8.600L6.800 7 3 7.600V4z" fill="currentColor"/><path d="M11.200 9h3.600l.6 13h-4.800z" fill="currentColor" opacity=".6"/>`,
  shield: `<path d="M12 2l8.600 3v6.200c0 5.200-3.400 8.800-8.600 10.800-5.200-2-8.600-5.600-8.600-10.800V5z" fill="currentColor"/><path d="M12 5.400v13.200c3.400-1.600 5.600-4 5.600-7.400V7.400z" fill="#0a1015" opacity=".4"/>`,
  eye: `<path d="M1.600 12C4.800 7 8.200 5 12 5s7.200 2 10.400 7c-3.200 5-6.600 7-10.400 7S4.800 17 1.600 12z" fill="currentColor"/><circle cx="12" cy="12" r="4.200" fill="#0a1015"/><circle cx="12" cy="12" r="1.800" fill="currentColor"/>`,
  magnet: `<path d="M4 3h5v8.600a3 3 0 0 0 6 0V3h5v8.600a8 8 0 0 1-16 0z" fill="currentColor"/><path d="M4 7.400h5M15 7.400h5" stroke="#0a1015" stroke-width="1.600"/>`,
  jump: `<path d="M12 2l6.600 7.400h-4V14H9.400V9.400h-4z" fill="currentColor"/><path d="M5 17.200c2-1.600 4.400-2.200 7-2.200s5 .6 7 2.200M7.200 21c1.400-1 3-1.400 4.800-1.400s3.400.4 4.800 1.400" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>`,
  meteor: `<circle cx="9" cy="15" r="6.600" fill="currentColor"/><path d="M12.600 8.200L21 2M16.200 12l5.600-4M9.600 6.600L14 2.600" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/><circle cx="7.400" cy="14" r="1.600" fill="#0a1015" opacity=".6"/><circle cx="11" cy="17.200" r="1.200" fill="#0a1015" opacity=".6"/>`,
  crown: `<path d="M2.600 6.400l5 4.400L12 3.600l4.400 7.200 5-4.400-1.800 11H4.400z" fill="currentColor"/><path d="M4.400 20.200h15.200" stroke="currentColor" stroke-width="2.200"/>`,
  hazard: `<circle cx="12" cy="12" r="2.200" fill="currentColor"/><path d="M12 1.800a10.200 10.200 0 0 0-5.100 1.400l3.400 5.900a3.400 3.400 0 0 1 3.400 0l3.400-5.900A10.200 10.200 0 0 0 12 1.800zM1.800 12c0 3.800 2 7 5.100 8.800l3.400-5.900A3.400 3.400 0 0 1 8.600 12zM22.200 12c0 3.800-2 7-5.100 8.800l-3.400-5.900a3.400 3.400 0 0 0 1.700-2.900z" fill="currentColor"/>`,
  orb: `<circle cx="12" cy="12" r="8.800" fill="currentColor" opacity=".3"/><circle cx="12" cy="12" r="8.800" fill="none" stroke="currentColor" stroke-width="1.800"/><path d="M8 7.800c2-2 5-2 7 0-1 2.600-6 2.600-7 0z" fill="currentColor"/><circle cx="12" cy="13.800" r="3" fill="currentColor"/>`,
  tnt: `<rect x="3" y="9" width="5" height="12" rx="1" fill="currentColor"/><rect x="9.500" y="9" width="5" height="12" rx="1" fill="currentColor"/><rect x="16" y="9" width="5" height="12" rx="1" fill="currentColor"/><path d="M3 14.600h18" stroke="#0a1015" stroke-width="2.400"/><path d="M12 9c0-4 2-5.600 5.400-5.600" fill="none" stroke="currentColor" stroke-width="1.800"/><circle cx="18.800" cy="3.400" r="1.900" fill="currentColor"/>`,
  relic: `<path d="M8 2.600h8v2.600l-1.600 1.600c3 1.200 5 3.800 5 7.200 0 4.400-3.200 7.400-7.400 7.400S4.600 18.400 4.600 14c0-3.400 2-6 5-7.200L8 5.200z" fill="currentColor"/><path d="M12 10.200l3 3.800-3 3.800L9 14z" fill="#0a1015"/>`,
  refinery: `<path d="M2.600 21V11l5 3v-3l5 3V8.400l3 1.600L16.400 2.600h3L20.400 21z" fill="currentColor"/><path d="M6 17.200h2.400M10.600 17.200H13M15.200 17.200h2.400" stroke="#0a1015" stroke-width="1.900"/>`,
  radio: `<path d="M12 11v11M8.600 22h6.800" stroke="currentColor" stroke-width="2.400"/><circle cx="12" cy="8.600" r="2.600" fill="currentColor"/><path d="M7.400 13.200a6.400 6.400 0 0 1 0-9.200M16.600 13.200a6.400 6.400 0 0 0 0-9.200M4.400 16a10.400 10.400 0 0 1 0-14.800M19.600 16a10.400 10.400 0 0 0 0-14.800" fill="none" stroke="currentColor" stroke-width="1.900"/>`,
} as const;

export type IconName = keyof typeof SYMBOLS;

/** Loot is always shown with its painted picture, also at text size. */
const PAINTED: Partial<Record<IconName, string>> = {
  coin: 'cur_gold',
  gem: 'cur_gems',
  shard: 'cur_shards',
  key: 'cur_key',
  heart: 'cur_hp',
  chest: 'chest_gold',
  blueprint: 'blueprint',
};

export function icon(name: IconName, cls = ''): string {
  const picture = PAINTED[name] && artUrl(PAINTED[name]);
  if (picture) return `<img class="ico ico--art${cls ? ` ${cls}` : ''}" src="${picture}" alt="" draggable="false">`;
  return `<svg class="ico ico-${name}${cls ? ` ${cls}` : ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}

/** Game text for the interface: calm punctuation and percent signs the way the language writes them. */
export function say(text: string): string {
  return text
    .replace(/!+(?=\s|$)/g, '.')
    .replace(/\.$/, '')
    .replace(/(\d)[ \u00a0]?%/g, lang === 'en' ? '$1%' : '$1\u00a0%')
    .replace(/ & /g, AND);
}

/** Strings from outside the game (controller names) must never reach innerHTML unescaped. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Adds the sprite to the page. Call once before anything renders icons. */
export function installIcons(): void {
  if (document.getElementById('icon-sprite')) return;
  const holder = document.createElement('div');
  holder.id = 'icon-sprite';
  holder.hidden = true;
  holder.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg">${Object.entries(SYMBOLS)
    .map(([id, body]) => `<symbol id="i-${id}" viewBox="0 0 24 24">${body}</symbol>`)
    .join('')}</svg>`;
  document.body.prepend(holder);
}
