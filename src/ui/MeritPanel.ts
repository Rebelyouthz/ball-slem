import { framedPortrait } from './ProfileFrame';
import { tr } from '../i18n';
import { diveProgress, type Merits } from '../rpg/Profile';
import { profilePortrait } from './Portraits';
import { icon } from './Icons';

const names:Record<keyof Merits,string> = {
  chapters:tr`Kapitel`, contracts:tr`Kontrakt`, quests:tr`Uppdrag`,
  trophies:tr`Troféer`, tricks:tr`Trick`, memories:tr`Minnen`, stunts:tr`Stunt`,
  reunions:tr`Återföreningar`, scenes:tr`Brevscener`,
  branches:tr`Kortgrenar`, pairs:tr`Kortpar`, wild:tr`Vilda byggen`, eyes:tr`Ögonalbum`, faces:tr`Bortklippta miner`,
};

export function meritPanel(start:Merits, dive:number, slime:number, tankAt:number) {
  const d=diveProgress(start);
  const pic=d.portrait;
  const levelled=d.level>d.oldLevel;
  const gainKeys=(Object.keys(names) as (keyof Merits)[]).filter(k=>d.gains[k]);
  return `<details class="merit-panel${levelled?' levelled':''}">
    <summary data-nav="merit-panel">
      <span class="merit-photo">${framedPortrait(pic)}</span>
      <span class="merit-level">
        <b>${tr`Profil`} ${levelled ? d.oldLevel+' → ' : ''}${d.level} · ${d.name}</b>
        <span class="merit-meter" role="meter" aria-label="${tr`Profilpoäng`}" aria-valuenow="${d.merit%4}" aria-valuemin="0" aria-valuemax="4">
          ${[0,1,2,3].map(i=>`<i class="${i<d.merit%4?'lit':''}" style="--step:${i}"></i>`).join('')} ${d.merit%4}/4
        </span>
        <small>${tr`Slem`} ${slime} · ${tr`Dyk`} ${dive}${tankAt?' · '+tr`Nästa tankval vid ${tankAt} m`:''}</small>
      </span>
      ${d.earned ? `<strong>+${d.earned}</strong>`:''}${icon('down')}
    </summary>
    <div class="merit-body">
      <b>${tr`Profilpoäng i dyket`} · +${d.earned}</b>
      ${d.earned ? `<div class="merit-gains">${gainKeys.map(k=>`<span>${names[k]} <b>+${d.gains[k]}</b></span>`).join('')}</div>` :
        `<p>${tr`Upptäck nya trick, stunt eller kortpar för att få profilpoäng.`}</p>`}
      ${d.poseGained ? `<b>✓ ${tr`Ny pose`}</b>` : ''}
      ${d.rankGained ? `<b>✓ ${tr`Ny rang`} · ${d.rank}</b>` : ''}
      <div class="merit-next">
        <span>${tr`${d.merit} meriter`} · ${d.next?tr`${32-d.merit%32} kvar till ${d.next}`:tr`Högsta rang`}</span>
        ${pic.next ? `<span>${tr`Nästa pose`} · ${tr`Nivå`} ${pic.next}</span><img src="${profilePortrait(d.nextMood,false)}" alt="">` : `<span>${tr`Alla poser upplåsta`}</span>`}
      </div>
    </div>
  </details>`;
}
