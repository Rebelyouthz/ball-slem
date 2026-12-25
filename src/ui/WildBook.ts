import type { GameSimulation } from '../game/GameSimulation';
import { wildGoal, buildPath } from '../rpg/Build';
import { rpg } from '../rpg/Progression';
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
  const tracked = w === wildGoal();
  const count = d.wild?.[w.id] ?? 0;
  const card = SKILL_NODES.find(n => n.id === w.card)!;
  const relic = RELIC_CATALOG.find(n => n.id === w.relic);
  const species = SLIME_CLASSES.find(n => n.id === w.species);
  const gear = w.part && slimeware.getImplant(w.part);
  const tier = grades[w.tier];
  const item = (name: string, ready: boolean) => ready ? `<strong>✓ ${name}</strong>` : name;
  return `<article data-wild="${w.id}" style="--ink:${tier.color}">
    <header>${art(w.part || w.relic)}<div><small>${tier.label}</small>
      <b>${w.name}</b>${count ? `<strong>✓ ${tr`Utlöst × ${count}`}</strong>` : tr`Oupptäckt`}</div></header>
    <div><small>${tr`Före dyket`}</small>${[
      species && item(species.name, d.selectedClass === species.id),
      gear && item(gear.name, slimeware.equipped[gear.slot] === gear.id),
    ].filter(Boolean).join(' + ')}</div>
    <div class="wild-parts"><i style="${mutationArt(card)}"></i><div><small>${tr`Under dyket`}</small>
      ${card.name}${relic ? ' + ' + relic.name : ''}</div></div>
    <p>${w.tip}</p>
    ${tracked && card.req.length ? `<div class="wild-route">${tr`Välj i ordning`} · ${buildPath([w.card]).map(n => n.name).join(' → ')}</div>` : ''}
    <button type="button" class="btn" aria-pressed="${tracked}" data-act="wild-track" data-nav="wild-${w.id}" data-arg="${w.id}">
      ★ ${tracked ? tr`Sluta följa bygget` : d.buildGoal?.length ? tr`Byt till bygget` : tr`Följ bygget`}
    </button>
  </article>`;
}

export function wildBook() {
  const total = wildBuilds.filter(w => saveStore.data.wild?.[w.id]).length;
  return `<details class="pins wild-book"><summary data-nav="wild">${tr`Vilda byggen`} · ${total}/${wildBuilds.length}</summary>
    <p>${tr`Utlös varje bygge i ett vanligt dyk för en profilpoäng.`} ${tr`Välj ett bygge för att markera delar med en stjärna. Det ersätter ditt kortmål.`}</p>
    <figure class="wild-reel">
      <button type="button" class="btn" data-act="wild-reel" data-nav="wild-reel">▶ ${tr`Se alla sex · 19 s`}</button>
    </figure>
    <section>${wildBuilds.map(recipe).join('')}</section>
  </details>`;
}

export function refreshWild(root: HTMLElement) {
  const old = root.querySelector<HTMLDetailsElement>('.wild-book');
  if (!old) return;
  const open = old.open;
  old.outerHTML = wildBook();
  root.querySelector<HTMLDetailsElement>('.wild-book')!.open = open;
}

export function wildStatus(sim: GameSimulation) {
  const w = wildGoal();
  if (!w || sim.race || sim.isDailyRun) return '';
  const parts: string[] = [];
  let ready = true;
  function check(name: string, owned: boolean) {
    if (!owned) ready = false;
    parts.push(`<span class="${owned ? 'is-ready' : ''}">${owned ? '✓' : '○'} ${name}</span>`);
  }
  if (w.species) check(SLIME_CLASSES.find(c => c.id === w.species)!.name, saveStore.data.selectedClass === w.species);
  if (w.part) {
    const gear = slimeware.getImplant(w.part);
    check(gear.name, slimeware.equipped[gear.slot] === gear.id);
  }
  if (w.relic) check(RELIC_CATALOG.find(r => r.id === w.relic)!.name, rpg.hasRelic(w.relic));
  check(SKILL_NODES.find(n => n.id === w.card)!.name, rpg.hasSkill(w.card));
  const live = w.id === 'hearse' ? tr`Skrot ${sim.player.katamariStacks}/8` :
    w.id === 'will' && sim.gear.urn ? tr`Urna · ${sim.gear.urnLeft.toFixed(1)} s` :
    w.id === 'future' && sim.chains.armed && sim.chains.shot ? tr`Laddat eko` : '';
  return `<div class="wild-status" style="--ink:${grades[w.tier].color}">
    <b>★ ${w.name}</b> · ${ready ? tr`Alla delar klara` : tr`Delar saknas`}
    <div>${parts.join('')}${ready && live ? `<strong>${live}</strong>` : ''}</div>
    ${w.tip}</div>`;
}
