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
const faces={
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
    <g fill="${ink}" transform="${cap.face}" class="gel-expression">${faces[cap.rest]}</g>`;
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
  el.querySelector('.gel-expression')!.innerHTML=faces[face];
}
