import { recovered, reunionMerits } from '../rpg/Remains';
import { tr } from '../i18n';
import { lastLooks, lookEntry, type LookResult } from '../rpg/LastLooks';
import { saveStore } from '../rpg/SaveStore';
import { profilePortrait } from './Portraits';
import { icon } from './Icons';
import { num } from './html';

type Look = typeof lastLooks[number];

function print(def:Look) {
  return `<span class="look-print look-${def.id}">
    <img alt="" src="${profilePortrait(def.mood,false)}">
    <i aria-hidden="true"></i>
  </span>`;
}

export function lookReport(result:LookResult, by:string) {
  const def=lastLooks.find(l=>l.id===result.id)!;
  return `<article class="look-note" style="--ink:${def.tint}">
    ${print(def)}
    <div><small>${by || tr`Sista miner`} · ${result.count===1 ? tr`Ny i albumet` : '×'+num(result.count)}</small>
      <b>${def.title}</b><p>${def.lines[(result.count-1)%def.lines.length]}</p>
    </div>
  </article>`;
}

export function favoriteLook() {
  const found=lookEntry(saveStore.data.favoriteLook);
  return found ? `<small class="favorite-look">${tr`Favoritmiss`} · <strong style="color:${found.def.tint}">${found.def.title}</strong></small>` : '';
}

export function lookBook() {
  const saved=reunionMerits();
  const count=lastLooks.filter(def=>lookEntry(def.id)).length;
  return `<details class="pins look-book">
    <summary data-nav="looks">${tr`Sista miner`} · ${count}/${lastLooks.length}</summary>
    <p>${count ? tr`Välj en min för att höra Vex och visa den på profilen. Välj igen för att ta bort den.` : tr`Sista minen från varje vanligt dyk sparas här.`}</p>
    <p class="reunion"><strong>${tr`Återföreningar`} · ${saved}/${lastLooks.length}</strong>
      ${saved===lastLooks.length ? tr`Vila i bitar är upplåst. Välj den under Profilramar.` :
        `${tr`Hämta ditt guld i schaktet. Första gången med varje min ger en profilpoäng.`} ${tr`Alla sex låser upp ramen Vila i bitar.`}`}
    </p>
    <figure class="wild-reel">
      <button type="button" class="btn" data-act="look-reel" data-nav="look-reel">▶ ${tr`Alla miner och Gravfrid störd · 14 s`}</button>
    </figure>
    <div>${lastLooks.map((def,i)=>{
      const got=lookEntry(def.id);
      if (!got) return `<span class="look-fog">${icon('lock')} 0${i+1}</span>`;
      const n=recovered(def.id);
      const waiting=saveStore.data.remains;
      const pinned=def.id===saveStore.data.favoriteLook;
      return `<button type="button" class="look-print-card" style="--ink:${def.tint}" data-nav="look-${def.id}" data-act="pin-look" data-arg="${def.id}" aria-pressed="${pinned}">
        <small>${pinned?'★':'0'+(i+1)} ${icon('sound')} · ${num(got.depth)} m · ×${num(got.count)}</small>
        ${print(def)}<b>${def.title}</b><span>${got.line}</span>
        ${n ? `<small>✓ ${tr`Återföreningar`} ×${num(n)}</small>` : ''}
        ${waiting?.face===def.id ? `<small class="waiting-gold">${icon('coin')} ${num(waiting.gold)} · ${num(waiting.depth)} m</small>` : ''}
      </button>`;
    }).join('')}</div>
  </details>`;
}
