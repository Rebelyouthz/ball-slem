import type { TouchKey } from '../input/TouchLayout';
import { tr } from '../i18n';
import jump from '../assets/controls/jump.webp';
import dash from '../assets/controls/dash.webp';
import grapple from '../assets/controls/grapple.webp';
import chrono from '../assets/controls/chrono.webp';

export const keyNames = { jump:tr`Hoppa`, dash:tr`Dasha`, grapple:tr`Lina`, chrono:tr`Parera` };

// The large painted symbol always stays in place. Only short gameplay cues get a rim pin.
const pins = {
  stars: '<path fill="#fff394" d="M0 -16L5 -6L16 -5L8 3L10 15L0 9L-10 15L-8 3L-16 -5L-5 -6Z"/>',
  alert: '<path fill="#fff478" d="M-5 -15H5L3 4H-3Z"/><circle cy="11" r="5" fill="#fff478"/>',
  panic: '<path fill="#ff7356" d="M-5 -15H5L3 4H-3Z"/><circle cy="11" r="5" fill="#ff7356"/>',
  wired: '<path fill="#ffed70" d="M-1 -16H11L3 -4H12L-7 16L-3 3H-12Z"/>',
  smitten: '<path fill="#ff7497" d="M0 14C-28 -5 -9 -20 0 -9C9 -20 28 -5 0 14"/>',
  clock: '<circle r="14" fill="#ffda59"/><path d="M0 -9V0L7 5" fill="none" stroke="#351f29" stroke-width="4" stroke-linecap="round"/>',
  coins: '<circle r="14" fill="#ffdc3f"/><path d="M0 -10L7 0L0 10L-7 0Z" fill="#a55211"/>',
  posted: '<rect x="-15" y="-11" width="30" height="22" rx="3" fill="#fff0ba"/><path d="M-14 -9L0 2L14 -9" fill="none" stroke="#271e21" stroke-width="3"/><circle cy="2" r="5" fill="#ed3646"/>',
  gaps: '<path fill="#fff6d8" d="M0 -11C-20 -21 -13 9 -7 15C-3 18 -4 3 0 3S3 18 7 15C13 9 20 -21 0 -11"/>',
  skull: '<path fill="#fff5ce" d="M-15 0C-15 -20 15 -20 15 0Q15 6 8 7V14H-8V7Q-15 6 -15 0Z"/><circle cx="-6" cy="-1" r="4.6"/><circle cx="6" cy="-1" r="4.6"/>',
  spit: '<path d="M-15 9Q-13 -2 1 -11C18 -21 20 7 3 8L-11 13L-7 7Z" fill="#b9ff39"/><circle cx="6" cy="-5" r="4"/>',
  shades: '<path d="M-13 0L-4 9L14 -10" fill="none" stroke="#88ffb6" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
};
export type Expression = keyof typeof pins | 'eager' | 'yell' | 'squish' | 'fierce' | 'dizzy' | 'grit' |
  'cheeky' | 'gulp' | 'smug' | 'blink' | 'tired' | 'bubble' | 'peek' | 'spin';

type Cap = {
  image: string;
  hi: string;
  mid: string;
  dark: string;
  rest: Expression;
  tap: Expression;
  hold: Expression;
};

export const caps: Record<TouchKey, Cap> = {
  jump: { image: jump, hi:'#eeffbd', mid:'#b2f439', dark:'#487518', rest:'eager', tap:'yell', hold:'squish' },
  dash: { image: dash, hi:'#fff497', mid:'#ffac33', dark:'#9d3e09', rest:'fierce', tap:'dizzy', hold:'grit' },
  grapple: { image: grapple, hi:'#c8fffa', mid:'#39eadb', dark:'#086778', rest:'cheeky', tap:'gulp', hold:'grit' },
  chrono: { image: chrono, hi:'#ffe2ff', mid:'#db83ff', dark:'#6924a3', rest:'smug', tap:'grit', hold:'dizzy' },
};

export function keyHint(id: TouchKey) {
  return `<img class="art" alt="" draggable="false" src="${caps[id].image}">`;
}

const chargeRadius = 48;
export const chargeLength = 2 * Math.PI * chargeRadius;

export function buttonArt(id: TouchKey, editor = false) {
  const c = caps[id];
  const pinX = id === 'jump' ? 84 : 16;
  const ref = (editor ? 'edit-' : 'play-') + id;
  return `<span class="gel-key" aria-hidden="true" style="--juice:${c.mid};--gleam:${c.hi};--shade:${c.dark}">
    <span class="gel-housing">
      <span class="gel-window"><span class="gel-cap"><img src="${c.image}" alt="" draggable="false"></span></span>
      <img class="gel-brass" src="${c.image}" alt="" draggable="false">
    </span>
    <svg viewBox="0 0 100 100" class="gel-socket">
      <circle class="gel-track" cx="50" cy="50" r="${chargeRadius}" fill="none" stroke="#080611" stroke-width="6"/>
      <circle class="gel-charge" stroke-dasharray="${chargeLength}" cx="50" cy="50" r="${chargeRadius}" fill="none" stroke="${c.mid}" stroke-width="4" transform="rotate(-90 50 50)"/>
    </svg>
    <svg viewBox="0 0 100 100" class="gel-name">
      <defs>
        <linearGradient id="${ref}-ink" x2="0" y2="1">
          <stop offset=".44" stop-color="#fff"/><stop offset="1" stop-color="${c.hi}"/>
        </linearGradient>
      </defs>
      <text x="50" y="98" text-anchor="middle" fill="url(#${ref}-ink)">${keyNames[id].toUpperCase()}</text>
    </svg>
    <svg viewBox="0 0 100 100" class="gel-signal"><g transform="translate(${pinX} 15) scale(.74)"><g class="gel-expression"></g></g></svg>
    <span class="gel-spray">${'<i></i>'.repeat(9)}</span>
  </span>`;
}

function isPin(face: Expression): face is keyof typeof pins {
  return Object.hasOwn(pins, face);
}

export function showFace(el: HTMLElement, face: Expression) {
  el.dataset.face = face;
  const pin = el.querySelector('.gel-expression')!;
  if (isPin(face)) {
    pin.innerHTML = `<circle r="19" fill="#07121f" stroke="#ffe0a2" stroke-width="2.6"/>${pins[face]}`;
  } else if (pin.firstChild) pin.replaceChildren();
}
