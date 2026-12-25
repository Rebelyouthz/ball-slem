import { tr } from '../i18n';
import { grades } from '../rpg/Grade';
import { pinBest, pinDepths, pinTier } from '../race/Pin';
import { num } from './html';

/** A little enamel diving bell. Each tier adds a pair of fins, a crown or a spark. */
function emblem(tier:number){
  const fins=Array.from({length:Math.min(tier,3)},(_,i)=>
    `<path transform="translate(0 ${i*10})" d="M22 33L2 25Q3 35 20 40M58 33L78 25Q77 35 60 40" fill="currentColor" stroke="#101c29" stroke-width="2"/>`).join('');
  return `<svg aria-hidden="true" viewBox="0 0 80 84" fill="none">
    ${fins}
    <path d="M16 24L40 9L64 24V56Q62 65 40 80Q18 65 16 56Z" fill="#080f1c" stroke="currentColor" stroke-width="4"/>
    <path d="M22 53L40 70L58 53L40 63Z" fill="currentColor"/>
    <circle cx="40" cy="39" r="20" fill="currentColor"/>
    <path d="M21 39A19 19 0 0 1 59 39Q39 23 21 39" fill="#fff" opacity=".48"/>
    <path d="M23 51Q41 58 57 50Q39 68 23 51" fill="#14243a" opacity=".4"/>
    <path d="M30 37V42M49 37V42M34 46Q39 53 46 45" stroke="#10202b" stroke-linecap="round" stroke-width="4"/>
    ${tier>=4?'<path d="M24 19L19 4L33 11L40 1L47 11L61 4L56 19Z" fill="currentColor" stroke="#142331" stroke-width="2"/>':''}
    ${tier===5?'<path d="M65 20L69 10L72 20L80 23L72 26L69 35L65 26L57 23Z" fill="#fff5c3"/>':''}
    <ellipse cx="32" cy="28" rx="6" ry="3" transform="rotate(-32 32 28)" fill="white" opacity=".8"/>
  </svg>`;
}

export function rushPin(){
  const best=pinBest(), tier=pinTier(best);
  const badge=grades[tier];
  const next=pinDepths[tier+1];
  return `<span class="rush-pin" style="--enamel:${badge?.color??'#97aeb9'}">
    ${emblem(tier)}
    <span><b>${tr`Djupmärke`} · ${badge?.label??tr`Låst`}</b>
      <span>${best?tr`Bästa verifierade dyk · ${num(best)} m`:tr`Nå 1 m i en verifierad tävling.`}${best && next?' · '+tr`Nästa vid ${num(next)} m`:''}</span>
    </span>
  </span>`;
}

export function pinCollection(){
  const best=pinBest();
  return `<details class="pins rush-pins">
    <summary data-nav="rush-pin">${rushPin()}</summary>
    <p>${tr`Ditt bästa verifierade dyk i Djupjakten på denna enhet. Märket är kosmetiskt och följer med till nästa vecka.`}</p>
    <div>${pinDepths.map((depth,i)=>`<span class="pin-item ${best<depth?'locked':''}" style="--enamel:${grades[i].color}">
      ${emblem(i)}<strong>${grades[i].label}</strong>${best>=depth?'✓ ':''}${num(depth)} m</span>`).join('')}</div>
  </details>`;
}
