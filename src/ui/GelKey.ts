import type { TouchKey } from '../input/TouchLayout';
import { tr } from '../i18n';

export const keyNames = { jump:tr`Hoppa`, dash:tr`Dasha`, grapple:tr`Lina`, chrono:tr`Parera` };

const ink='#07141f';
const white='#fffcee';
function eye(x:number,y:number,r:number,dx=0,dy=0) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${white}" stroke="${ink}" stroke-width="2.6"/>
    <circle cx="${x+dx}" cy="${y+dy}" r="${r*.52}"/>
    <circle cx="${x+dx-1.6}" cy="${y+dy-1.6}" r="1.45" fill="white"/>`;
}
const line=(d:string,w=3,color=ink)=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const eyes=eye(-8,0,8)+eye(9,-1,9);
const smile=line('M-6 10Q0 17 7 9');
const wink=line('M-15 2Q-9 -5 -4 1',4);
const tongue=`<path d="M-9 8Q1 12 10 6Q9 20 -4 16Z"/><path d="M-3 13Q4 10 8 12C14 23 0 25 -3 13" fill="#ff7095" stroke="${ink}" stroke-width="2"/>`;
const teeth=`<path d="M-11 9Q-1 13 10 7L9 14Q-2 19 -10 15Z" fill="${white}" stroke="${ink}" stroke-width="2.4"/>${line('M-4 12V16M3 11V15',1.8)}`;
// Large silhouettes, only a handful of pixels across on a phone.
const twins=(shape:string)=>[-9,9].map(x=>`<g transform="translate(${x} 0)">${shape}</g>`).join('');
const bigGrin=`<path d="M-11 8Q0 11 11 7Q5 23 -6 16Z"/><path d="M-5 14Q0 10 6 13Q1 19 -5 14" fill="#ff7491"/>`;
const faces={
  coins:twins('<circle r="9" stroke="#3b2411" stroke-width="2.6" fill="#ffdd37"/><path d="M1 -6L5 0L-1 6L-5 0Z" fill="#a55313"/>'+line('M-6 -3L-3 -6',2.4,'white'))+bigGrin,
  gaps:twins(line('M-5 0Q0 -8 5 0',4))+
    '<path d="M-15 5Q0 9 15 4Q13 19 0 19Q-13 18 -15 5"/><path d="M-12 8L-5 9L-6 14L-10 13ZM5 9L12 7L10 13L6 13" fill="#fffdf3"/><ellipse cy="16" rx="5" ry="2.5" fill="#ff7f9a"/>',
  posted:wink+eye(9,-1,8,1,1)+
    '<rect x="-13" y="6" width="26" height="15" rx="2" fill="#fff1be" stroke="#301823" stroke-width="2.4"/>'+
    line('M-12 8L0 15L12 8',2.5)+'<circle cy="14" r="4.3" fill="#ee293e"/>',
  clock:eye(-10,0,8,3,0)+'<circle cx="9" r="11" fill="#ffda59" stroke="#352124" stroke-width="2.8"/><circle cx="9" r="8" fill="#fffbeb"/>'+
    line('M9 -6V0L14 3',3)+line('M-9 10Q-3 18 5 13'),
  spit:eye(-8,-2,7,2,1)+eye(8,-2,7,2,1)+line('M-15 -11L-3 -6M3 -6L15 -11',3.3)+
    '<ellipse cy="8" rx="6" ry="5"/><path d="M1 7Q5 2 14 3C25 5 20 18 11 15Z" fill="#b9ff39" stroke="#102029" stroke-width="2.5"/>'+line('M10 6H14',2.4,'white'),
  skull:'<path d="M-16 0C-16 -17 16 -17 16 0Q16 6 9 7V14H-9V7Q-16 6 -16 0Z" fill="#fff5ce" stroke="#1b1624" stroke-width="3"/><circle cx="-7" cy="-1" r="5"/><circle cx="7" cy="-1" r="5"/><path d="M0 2L3 7H-3Z"/>'+line('M-4 12V15M4 12V15',2),

  panic:eye(-9,-2,10,1,4)+eye(10,-2,9,-1,4)+
    '<ellipse cy="12" rx="8" ry="7"/><path d="M-5 16Q0 10 5 16Q0 20 -5 16" fill="#ff7095"/><path d="M18 -11Q28 -3 21 0Q15 0 18 -11" fill="#fff"/>',
  spin:twins('<circle r="8.6" fill="white" stroke="#07141f" stroke-width="2"/>'+line('M0 0C0 4 6 2 4 -2C2 -8 -7 -5 -5 2Q-4 6 1 6',2.4))+tongue,
  stars:twins('<path d="M0 -12L3 -4L11 -3L5 2L7 10L0 6L-7 10L-5 2L-11 -3L-3 -4Z" fill="#ffeb55" stroke="#271827" stroke-width="2.4" stroke-linejoin="round"/>')+bigGrin,
  smitten:twins('<path d="M0 8C-17 -3 -5 -14 0 -7C6 -14 17 -3 0 8Z" fill="#ff4882" stroke="#28142c" stroke-width="2.4"/><circle cx="-4" cy="-4" r="1.8" fill="#fff"/>')+bigGrin,
  shades:'<path d="M-20 -6H20V-2H18Q15 13 3 6L1 -1H-1L-3 6Q-15 13 -18 -2H-20Z"/>'+line('M-10 -3L-14 1M-5 -3L-11 3M12 -3L7 2',2,'#acffff')+smile,
  alert:eye(-10,0,9,-3,0)+eye(9,-1,9,-3,0)+line('M-18 -9L-4 -5M5 -6L16 -11',4)+'<circle cy="13" r="4.5"/>',
  wired:twins('<path fill="#ffffbf" stroke="#271827" stroke-width="2.5" stroke-linejoin="round" d="M0 -10H8L1 -1H7L-6 10L-3 2H-8Z"/>')+teeth,
  peek:eye(-9,0,8,-3,0)+eye(9,-1,9,-4,0)+line('M-4 12Q4 14 9 10'),
  bubble:line('M-15 1Q-9 5 -4 1M4 1Q9 5 15 1',3.6)+'<circle cy="12" r="4"/><circle cx="7" cy="8" r="10" stroke="#29172f" stroke-width="2.2" fill="#ff87bb"/>'+line('M1 7Q2 3 6 2',2.6,'white'),
  eager:eye(-8,0,8,1,-2)+eye(9,-1,9,-1,-2)+smile,
  cheeky:eye(-8,-1,9,2,0)+eye(9,1,7,2,0)+tongue,
  fierce:eyes+line('M-16 -8L-3 -3M4 -4L15 -10',4)+teeth,
  smug:wink+eye(8,-1,8,1,-2)+line('M-9 10Q-1 16 6 8'),
  yell:eye(-9,-2,10,-2,-2)+eye(10,-2,8,2,-1)+'<ellipse cy="12" rx="6" ry="7"/><ellipse cy="16" rx="3.5" ry="2" fill="#ff7592"/>',
  squish:line('M-14 -5L-4 0L-14 4M14 -5L4 0L14 4',4)+tongue,
  dizzy:line('M-14 -5L-4 5M-4 -5L-14 5M4 -5L14 5M14 -5L4 5',4)+tongue,
  gulp:eye(-9,-1,10,3,2)+eye(10,0,8,-3,1)+'<ellipse cy="12" rx="4" ry="5"/>',
  grit:line('M-14 -4L-4 1L-14 5M14 -4L4 1L14 5',4)+teeth,
  blink:line('M-15 1Q-9 5 -4 1M4 1Q9 5 15 1',3.6)+smile,
  tired:line('M-16 -1L-5 2M5 2L16 -1M-6 13Q-1 8 7 12',4)+'<path fill="#f3ffff" d="M11 3Q19 11 12 12Q7 12 11 3"/>',
};
export type Expression=keyof typeof faces;
type Cap = {
  hi:string; mid:string; dark:string; outline:string; shine:string; detail:string;
  face:string; rest:Expression; tap:Expression; hold:Expression;
};
export const caps:Record<TouchKey,Cap>={
  jump:{
    hi:'#acffe0',mid:'#35f8a5',dark:'#048364',
    outline:'M50 6Q55 6 61 12L84 36Q91 47 79 48L69 48L70 61Q71 71 60 71L39 71Q28 71 30 60L31 48L21 48Q9 46 16 37L41 11Q46 6 50 6Z',
    shine:'M22 38L42 17M47 13L50 12',
    detail:'<path d="M16 52Q23 50 24 61Q14 61 16 52M77 50Q89 55 78 61Z"/>',
    face:'translate(50 42) scale(1.11)',rest:'eager',tap:'yell',hold:'squish',
  },
  dash:{
    hi:'#fff497',mid:'#ffac33',dark:'#d44908',
    outline:'M26 17L56 17Q70 12 81 26Q97 43 79 59Q69 68 51 65L21 65Q14 64 18 58L36 54Q40 51 33 49L10 47Q2 43 10 39L32 35Q39 32 32 30L20 27Q11 19 26 17Z',
    shine:'M23 23L45 22M53 22Q64 18 73 26',
    detail:'<path d="M8 32L27 31Q27 35 8 35ZM9 53L25 52L11 56Z"/>',
    face:'translate(60 39) rotate(-8) scale(1.16)',rest:'fierce',tap:'dizzy',hold:'grit',
  },
  grapple:{
    hi:'#c8faff',mid:'#43dafa',dark:'#1262c0',
    outline:'M25 51Q24 38 39 36L55 20L47 14L77 8L73 38L66 31L53 44Q70 46 72 56Q73 72 46 72Q24 71 25 51Z',
    shine:'M32 46Q35 40 43 40L60 23M62 15L70 14',
    detail:line('M16 65Q7 42 39 28M42 14Q23 14 29 32M67 49Q86 48 84 30',7,'#0a1c30')+
      line('M16 65Q7 42 39 28M42 14Q23 14 29 32M67 49Q86 48 84 30',4,'#9bfcff')+
      '<path fill="#f3ffff" d="M22 30L34 18L38 35ZM68 41L84 42L70 53Z"/>',
    face:'translate(47 50) scale(1.06)',rest:'cheeky',tap:'gulp',hold:'grit',
  },
  chrono:{
    hi:'#ffe2ff',mid:'#c893ff',dark:'#7034d7',
    outline:'M50 7Q63 16 81 17Q86 17 84 27C82 51 71 63 50 74C27 61 19 49 16 24Q15 17 21 17Q38 16 50 7Z',
    shine:'M22 29L22 23Q36 22 49 14M26 40L25 37',
    detail:line('M30 23Q39 22 50 18Q62 24 76 25Q70 51 50 64Q30 53 25 31',2.5,'#fff2fd')+
      '<path fill="#fffbed" d="M74 4L78 15L88 18L78 22L74 33L70 22L59 18L70 15Z"/>',
    face:'translate(50 37) scale(1.15)',rest:'smug',tap:'grit',hold:'dizzy',
  },
};

function mascot(cap:Cap,gel:string){
  return `<path d="${cap.outline}" stroke="${ink}" stroke-width="7" stroke-linejoin="round"/>
    <path d="${cap.outline}" fill="${gel}" stroke="${cap.hi}" stroke-width="2.2" stroke-linejoin="round"/>
    ${line(cap.shine,4,'#ffffffdd')}
    <g fill="${cap.mid}">${cap.detail}</g>
    <g fill="${ink}" transform="${cap.face}"><g class="gel-expression">${faces[cap.rest]}</g></g>`;
}

/** Small matching picture for tutorial prompts. No duplicate SVG IDs in repeated hints. */
export function keyHint(id:TouchKey){
  const c=caps[id];
  return `<svg class="art" viewBox="0 0 100 80" aria-hidden="true">${mascot(c,c.mid)}</svg>`;
}

export function buttonArt(id:TouchKey,editor=false){
  const c=caps[id];
  const ref=(editor?'edit-':'play-')+id;
  return `<span class="gel-key" aria-hidden="true" style="--juice:${c.mid};--gleam:${c.hi};--shade:${c.dark}">
    <svg viewBox="0 0 100 100" class="gel-socket">
      <defs>
        <linearGradient id="${ref}-steel" x2=".28" y2="1">
          <stop stop-color="#b6d2d1"/><stop offset=".18" stop-color="#475966"/><stop offset=".54" stop-color="#16272d"/>
          <stop offset=".87" stop-color="#3d535a"/><stop offset="1" stop-color="#091119"/>
        </linearGradient>
        <radialGradient id="${ref}-well" cy=".87" r=".82">
          <stop stop-color="${c.dark}"/><stop offset=".9" stop-color="#05131b"/>
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48.5" fill="url(#${ref}-steel)" stroke="#07111a" stroke-width="3"/>
      <circle cx="50" cy="49" r="41.5" fill="url(#${ref}-well)" stroke="#061219" stroke-width="4"/>
      <circle class="gel-charge" cx="50" cy="50" r="45" fill="none" stroke="${c.mid}" stroke-width="4" transform="rotate(-90 50 50)"/>
      ${[48,132,228,312].map(a=>`<g transform="rotate(${a} 50 50)"><circle cx="50" cy="5.6" r="4.3" fill="#142029"/><circle cx="50" cy="5" r="2.8" fill="#acc0bb"/><path d="M48 5H52" stroke="#293b45" stroke-width="1.7"/></g>`).join('')}
    </svg>
    <svg viewBox="0 0 100 100" class="gel-cap">
      <defs><linearGradient id="${ref}-gel" x2=".23" y2="1">
        <stop stop-color="${c.hi}"/><stop offset=".42" stop-color="${c.mid}"/><stop offset=".88" stop-color="${c.dark}"/>
        <stop offset="1" stop-color="${c.mid}"/>
      </linearGradient></defs>
      <path d="M8 41Q5 48 9 60Q10 63 12 60Q13 57 14 62Q16 70 19 64L18 59Q14 53 13 43Z" fill="${c.mid}" opacity=".88"/>
      <path d="M88 37Q93 41 92 50L90 63Q89 67 86 65Q84 64 85 60L86 52Q82 55 82 49Z" fill="${c.mid}"/>
      ${mascot(c,'url(#'+ref+'-gel)')}
    </svg>
    <svg viewBox="0 0 100 100" class="gel-name">
      <path fill="${c.mid}" d="M21 86Q24 99 28 93Q31 88 34 99C35 106 44 106 42 98Q41 93 47 93L65 93Q68 93 70 98Q74 103 76 94L80 85Z"/>
      <path d="M36 97L37 100M71 94L72 96" stroke="${c.hi}" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="14" y="67" width="72" height="27" rx="11" fill="#051019" stroke="${c.mid}" stroke-width="2.3"/>
      <text x="50" y="88" text-anchor="middle" fill="#fff">${keyNames[id].toUpperCase()}</text>
    </svg>
    <span class="gel-spray">${'<i></i>'.repeat(9)}</span>
  </span>`;
}

export function showFace(el:HTMLElement,face:Expression){
  el.dataset.face=face;
  el.querySelector('.gel-expression')!.innerHTML=faces[face];
}
