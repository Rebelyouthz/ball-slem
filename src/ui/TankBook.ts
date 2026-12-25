import { tr } from '../i18n';
import { grade, grades } from '../rpg/Grade';
import { favouriteDue, tankFull, growthOffer, pinTrait, rankOf, RANKS, TRAITS, traitChange, type TraitId } from '../rpg/Growth';
import { saveStore } from '../rpg/SaveStore';
import { art } from './Art';

function favouriteName(): string {
  return TRAITS.find(t => t.id === saveStore.data.growth.favorite)?.name ?? tr`Välj ett kort`;
}

function promiseText() {
  const due=favouriteDue();
  if(due===0)return tr`Din favorit väntar i tanken.`;
  if(due===1)return tr`Garanterad i nästa nya hand.`;
  if(due===2)return tr`Garanterad inom två nya händer.`;
  return tr`Favoriten kommer senast i tredje nya handen. Ett väntande val ändras aldrig.`;
}

export function tankBook(): string {
  const owned = TRAITS.filter(t => rankOf(t.id) > 0).length;
  const offer = growthOffer();
  const full = tankFull();
  const filter = (id: string, label: string, count: number) =>
    `<button type="button" class="btn" data-act="tankFilter" data-arg="${id}" data-nav="tank-${id}" aria-pressed="${id === 'all'}">${label} · ${count}</button>`;
  return `<details class="pins tank-book">
    <summary data-nav="favorites">${tr`Favorit i tanken`} · <span data-tank-choice>${full ? tr`Tanken är full` : favouriteName()}</span></summary>
    ${full ? '' : `<p data-tank-due aria-live="polite">${promiseText()}</p>`}
    <div class="tank-tabs">
      ${filter('all', tr`Alla anlag`, TRAITS.length)}
      ${owned && owned < TRAITS.length ? filter('grown', tr`Odlade`, owned) : ''}
      ${owned && owned<TRAITS.length ? filter('new',tr`Ej odlade`,TRAITS.length-owned) : ''}
      ${offer?.length ? filter('offer', tr`Väntar i tanken`, offer.length) : ''}
    </div>
    <div class="tank-rarities">${grades.map((g,i)=>TRAITS.some(t=>grade(t.id)===g)
      ? `<button type="button" class="btn" data-act="tankTier" data-arg="${i}" data-nav="tank-tier-${i}" style="--tier:${g.color}" aria-pressed="false">${g.label}</button>` : '').join('')}</div>
    <div class="tank-grid">${TRAITS.map(t => {
      const rank = rankOf(t.id);
      const max = rank === RANKS;
      const rarity = grade(t.id);
      const selected = saveStore.data.growth.favorite === t.id;
      return `<button type="button" class="tank-entry" data-nav="pin-${t.id}" data-arg="${t.id}"
          ${max ? 'aria-disabled="true"' : `data-act="pin" aria-pressed="${selected}"`}
          data-tier="${grades.indexOf(rarity)}" data-new="${rank===0}" data-grown="${rank > 0}" data-offer="${!!offer?.includes(t.id)}" style="--tier:${rarity.color}">
        ${art(t.art ?? `gw_${t.id}`)}
        <span class="tank-meta"><span class="grade-label">${rarity.label}</span><span class="num">${rank}/${RANKS}</span></span>
        <b>${t.name}</b>
        <span class="tank-stat">${traitChange(t, rank)}</span>
        <span class="tank-star" aria-hidden="true">${max ? '✓' : selected ? '★' : '☆'}</span>
      </button>`;
    }).join('')}</div>
  </details>`;
}

/** Keep the disclosure open and the selected control in place on touch and gamepad. */
export function updateTankBook(root: HTMLElement, act: 'pin' | 'tankFilter' | 'tankTier', arg: string): void {
  const book = root.querySelector('.tank-book');
  if (!book) return;
  if (act !== 'pin') {
    const tier=act==='tankTier';
    const active=book.querySelector<HTMLElement>('[data-act=tankTier][aria-pressed=true]')?.dataset.arg;
    const selected=tier && active!==arg ? arg : undefined;
    const filter=tier ? (selected===undefined?'all':undefined) : arg;
    book.querySelectorAll<HTMLElement>('[data-act=tankFilter],[data-act=tankTier]').forEach(button => {
      button.setAttribute('aria-pressed',String(button.dataset.arg===(button.dataset.act==='tankTier'?selected:filter)));
    });
    book.querySelectorAll<HTMLElement>('.tank-entry').forEach(button => {
      button.hidden=selected!==undefined ? button.dataset.tier!==selected : !!filter && filter!=='all' && button.dataset[filter]!=='true';
    });
    return;
  }
  pinTrait(saveStore.data.growth.favorite === arg ? undefined : arg as TraitId);
  const due=book.querySelector('[data-tank-due]');
  if(due)due.textContent=promiseText();
  book.querySelector('[data-tank-choice]')!.textContent = favouriteName();
  book.querySelectorAll<HTMLElement>('[data-act=pin]').forEach(button => {
    const selected = button.dataset.arg === saveStore.data.growth.favorite;
    button.setAttribute('aria-pressed', String(selected));
    button.querySelector('.tank-star')!.textContent = selected ? '★' : '☆';
  });
}
