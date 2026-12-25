import { tr } from '../i18n';
import { RELIC_CATALOG } from '../rpg/catalog/Relics';
import { SKILL_NODES } from '../rpg/catalog/Skills';
import { SLIME_CLASSES } from '../rpg/catalog/Species';
import { grades } from '../rpg/Grade';
import { saveStore } from '../rpg/SaveStore';
import { type WildBuild, wildBuilds } from '../rpg/WildBuilds';
import { slimeware } from '../slimeware/SlimewareSystem';
import { art, mutationArt } from './Art';

function recipe(w: WildBuild) {
  const d = saveStore.data;
  const count = d.wild?.[w.id] ?? 0;
  const card = SKILL_NODES.find(n => n.id === w.card)!;
  const relic = RELIC_CATALOG.find(n => n.id === w.relic);
  const species = SLIME_CLASSES.find(n => n.id === w.species);
  const gear = w.part && slimeware.getImplant(w.part);
  const tier = grades[w.tier];
  const item = (name: string, ready: boolean) => ready ? `<strong>✓ ${name}</strong>` : name;
  return `<article tabindex="0" data-nav="wild-${w.id}" data-wild="${w.id}" style="--ink:${tier.color}">
    <header>${art(w.part || w.relic)}<div><small>${tier.label}</small>
      <b>${w.name}</b>${count ? `<strong>✓ ${tr`Utlöst × ${count}`}</strong>` : tr`Oupptäckt`}</div></header>
    <div><small>${tr`Före dyket`}</small>${[
      species && item(species.name, d.selectedClass === species.id),
      gear && item(gear.name, slimeware.equipped[gear.slot] === gear.id),
    ].filter(Boolean).join(' + ')}</div>
    <div class="wild-parts"><i style="${mutationArt(card)}"></i><div><small>${tr`Under dyket`}</small>
      ${card.name}${relic ? ' + ' + relic.name : ''}</div></div>
    <p>${w.tip}</p>
  </article>`;
}

export function wildBook() {
  const total = wildBuilds.filter(w => saveStore.data.wild?.[w.id]).length;
  return `<details class="pins wild-book"><summary data-nav="wild">${tr`Vilda byggen`} · ${total}/${wildBuilds.length}</summary>
    <p>${tr`Utlös varje bygge i ett vanligt dyk för en profilpoäng.`}</p>
    <section>${wildBuilds.map(recipe).join('')}</section>
  </details>`;
}
