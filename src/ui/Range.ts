import { tr,decimals } from '../i18n';
import { grown } from '../rpg/Growth';
import { rpg } from '../rpg/Progression';
import { testBurst } from '../rpg/Salvo';
import { readSheet,type VexSheet } from '../rpg/VexSheet';
import { enemyPortrait } from './Portraits';

export function range(next:VexSheet) {
  const run=(s:VexSheet,heat=0)=>testBurst(s.stats,100+grown('core'),rpg.hasSkill('b8'),heat);
  const before=run(readSheet()),cold=run(next),hot=run(next,90);
  return `<details class="burst"><summary data-nav="burst">${tr`Provskjut på dockan`} · 5 s</summary>
    <div class="burst-target" aria-hidden="true">
      <img src="${enemyPortrait('bat')}" alt="">
      ${cold.shots.map(t=>`<i style="animation-delay:${t}s"></i>`).join('')}
    </div>
    <table><thead><tr><th>${tr`Direktträffar`}</th><th>${tr`Nu`}</th><th>${tr`Förhandsvisning`}</th></tr></thead>
    <tbody>${[
      [tr`En salva`,decimals(before.volley,1),decimals(cold.volley,1)],
      [tr`Salvor`,before.shots.length,cold.shots.length],
      [tr`Skada på 5 s`,Math.round(before.total),Math.round(cold.total)],
      [tr`Plasma kvar`,Math.round(before.plasma),Math.round(cold.plasma)]
    ].map(([label,a,b])=>`<tr><th>${label}</th><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>
    <p>${tr`Värme efter 5 s`} · 0 → ${Math.round(cold.heat)} % · 90 → ${Math.round(hot.heat)} %</p>
    ${hot.shorts?`<p class="burst-hot">${tr`Kortslutning vid varm start. Vex tar skada.`}</p>`:''}
    <p>${tr`Full plasma på marken. Alla skott träffar utan kritiska träffar eller följdeffekter. Värme påverkar Vex, inte salvans styrka.`}</p>
  </details>`;
}
