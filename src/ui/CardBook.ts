import { icon } from './Icons';
import { pairs } from '../rpg/CardPairs';
import { tr } from '../i18n';
import { branches } from '../rpg/CardAlbum';
import { buildPath, trackBuild } from '../rpg/Build';
import { SKILL_NODES } from '../rpg/catalog/Skills';
import { baseGrades, grade, grades } from '../rpg/Grade';
import { saveStore } from '../rpg/SaveStore';
import { getSkillStatLines } from '../rpg/StatLines';
import { canRefine } from '../rpg/Variants';
import { mutationArt } from './Art';
import { buildTracker } from './BuildTracker';
import { statList } from './html';

const byId = new Map(SKILL_NODES.map(n => [n.id, n]));

function tracking(...ids: string[]) {
  const goal = buildPath(saveStore.data.buildGoal ?? []);
  const path = buildPath(ids);
  return path.length === goal.length && path.every(n => goal.includes(n));
}

/** The preview lives in this panel, independent of the current draft and the player's best grade. */
export function cardBook(selected?: string, tier?: number) {
  const d = saveStore.data;
  const count = SKILL_NODES.filter(n => d.cardAlbum?.[n.id] !== undefined).length;
  const first = byId.get(selected ?? '') ?? byId.get(d.buildGoal?.at(-1) ?? '') ?? SKILL_NODES[0];
  return `<details class="pins card-book"><summary data-nav="card-book">${tr`Kortboken`} · ${count}/${SKILL_NODES.length}</summary>
    <p>${tr`Välj kort i vanliga dyk. En hel gren ger en profilmerit.`}</p>
    <section class="book-page">${page(first.id,tier)}</section>
  </details>`;
}

function page(id: string, preview?: number) {
  const card = byId.get(id)!;
  const list = branches.find(group => group.name === card.branch)!.cards;
  const d = saveStore.data;
  const album = d.cardAlbum ?? {};
  const best = album[id];
  const base = baseGrades.get(id) ?? 0;
  const tier = preview ?? best ?? base;
  const g = grade(id, tier);
  const path = buildPath([id]);
  const pinned = tracking(id);
  const actions = pinned ? tr`Sluta följa kort` : d.buildGoal?.length ? tr`Byt till kortvägen` : tr`Följ kortvägen`;
  return `<div class="book-tabs">${branches.map(({name,cards})=>`
    <button type="button" data-nav="branch-${cards[0].id}" data-act="book-select" data-arg="${cards[0].id}" aria-pressed="${name===card.branch}">
      ${name}<small>${cards.filter(n => album[n.id] !== undefined).length}/${cards.length}</small>
    </button>`).join('')}</div>
    <div class="book-grid">${list.map(n=>`<button type="button" data-nav="book-${n.id}" data-act="book-select" data-arg="${n.id}"
        aria-label="${n.name}" title="${n.name}" aria-pressed="${id===n.id}" style="--tier:${grade(n.id,album[n.id]).color};${mutationArt(n)}">
        ${album[n.id] !== undefined ? '<i>✓</i>' : ''}${d.buildGoal?.includes(n.id) ? '<em>★</em>' : ''}
      </button>`).join('')}</div>
    <article class="book-focus" style="--tier:${g.color}" data-id="${id}">
      <div class="book-art" style="${mutationArt(card)}"></div>
      <div class="book-info" aria-live="polite">
        <h3>${card.name}</h3>
        <span class="grade-label">${g.label}</span>
        ${statList(getSkillStatLines(card,tier))}
        <small>${best === undefined ? tr`Inte valt än` : tr`Högsta valda grad`+' · '+grade(id,best).label}</small>
      </div>
      ${canRefine(id) ? `<div class="book-tiers"><span>${tr`Förhandsvisa grad`}</span>${grades.map((r,i)=>i<base?'':`
        <button type="button" data-nav="tier-${i}" data-act="book-tier" data-arg="${i}" aria-label="${r.label}"
          aria-pressed="${i===tier}" style="--ink:${r.color}">${r.label.split(' ')[0]}</button>`).join('')}</div>` : ''}
      <div class="book-route">${path.length > 1 ? tr`Välj i ordning`+' · '+path.map(n=>n.name).join(' → ') : tr`Öppet från början`}</div>
      <button type="button" class="btn" data-act="book-track" data-nav="book-track" aria-pressed="${pinned}">★ ${actions}</button>
    </article>`;
}

export function useBook(root: HTMLElement, act: string, arg: string) {
  const body = root.querySelector<HTMLElement>('.book-page')!;
  const current = body.querySelector<HTMLElement>('.book-focus')!.dataset.id!;
  const id = act === 'book-select' ? arg : current;
  if (!byId.has(id)) return;
  let tier: number | undefined;
  if (act === 'book-tier') {
    tier = Number(arg);
    if (!canRefine(id) || !grades[tier] || tier < (baseGrades.get(id) ?? 0)) return;
  }
  if (act === 'book-track') {
    trackBuild(tracking(id) ? [] : [id]);
    refreshPairs(root);
    const tracker = root.querySelector('.archive-build')!;
    tracker.innerHTML = buildTracker(saveStore.data.recentDive?.cards ?? []);
    tier = Number(body.querySelector<HTMLElement>('[data-act=book-tier][aria-pressed=true]')?.dataset.arg ?? 0);
  }
  body.innerHTML = page(id, tier);
}

export function pairBook() {
  const d = saveStore.data;
  const found = pairs.filter(p => d.pairs?.[p.id]).length;
  return `<details class="pins pair-book">
    <summary data-nav="pairs">${tr`Kortpar`} · ${found}/${pairs.length}</summary>
    <p>${tr`Välj båda korten i ett vanligt dyk. Första träffen, returen eller lagningen med varje par ger en profilmerit.`}</p>
    ${pairs.map(p=>{
      const pinned = tracking(...p.cards);
      const [a,b] = p.cards.map(id=>byId.get(id)!);
      return `<article data-pair="${p.id}" style="--ink:${p.color}">
        <div class="pair-art">${[a,b].map(n=>`<i class="mini--card" style="--accent:${n.color};${mutationArt(n)}"></i>`).join('')}</div>
        <div><h3>${d.pairs?.[p.id]?'✓ ':''}${p.name}</h3><b>${a.name} + ${b.name}</b></div>
        <p>${p.effect}</p>
        <div class="pair-actions">
        <button type="button" class="btn" data-act="pair-track" data-nav="pair-${p.id}" data-arg="${p.id}" aria-pressed="${pinned}">
          ★ ${pinned ? tr`Sluta följa kort` : d.buildGoal?.length ? tr`Byt till kortparet` : tr`Följ kortparet`}
        </button>
        <button type="button" class="btn pair-demo" data-act="pair-demo" data-nav="demo-${p.id}" data-arg="${p.id}" aria-label="${tr`Visa kortparet`} · ${p.name}">${icon('play')} ${tr`Demo`}</button>
        </div>
      </article>`;
    }).join('')}
  </details>`;
}

export function refreshPairs(root:HTMLElement) {
  const old = root.querySelector<HTMLDetailsElement>('.pair-book')!;
  const open = old.open;
  old.outerHTML = pairBook();
  root.querySelector<HTMLDetailsElement>('.pair-book')!.open = open;
}

export function selectPair(root:HTMLElement, id:string) {
  const pair = pairs.find(p => p.id===id);
  if (!pair) return;
  trackBuild(tracking(...pair.cards) ? [] : pair.cards);
  const old = root.querySelector<HTMLDetailsElement>('.card-book')!;
  const open = old.open;
  old.outerHTML = cardBook();
  root.querySelector<HTMLDetailsElement>('.card-book')!.open = open;
  root.querySelector('.archive-build')!.innerHTML = buildTracker(saveStore.data.recentDive?.cards ?? []);
  refreshPairs(root);
}
