import { tr } from '../i18n';
import { grade } from '../rpg/Grade';
import { growthOffer, pinTrait, rankOf, RANKS, TRAITS, traitChange, type TraitId } from '../rpg/Growth';
import { saveStore } from '../rpg/SaveStore';
import { art } from './Art';

function favouriteName(): string {
  return TRAITS.find(t => t.id === saveStore.data.growth.favorite)?.name ?? tr`Välj ett kort`;
}

export function tankBook(): string {
  const owned = TRAITS.filter(t => rankOf(t.id) > 0).length;
  const offer = growthOffer();
  const full = TRAITS.every(t => rankOf(t.id) === RANKS);
  const filter = (id: string, label: string, count: number) =>
    `<button type="button" class="btn" data-act="tankFilter" data-arg="${id}" data-nav="tank-${id}" aria-pressed="${id === 'all'}">${label} · ${count}</button>`;
  return `<details class="pins tank-book">
    <summary data-nav="favorites">${tr`Favorit i tanken`} · <span data-tank-choice>${full ? tr`Tanken är full` : favouriteName()}</span></summary>
    ${full ? '' : `<p>${tr`Favoriten kommer senast i tredje nya handen. Ett väntande val ändras aldrig.`}</p>`}
    <div class="tank-tabs">
      ${filter('all', tr`Alla anlag`, TRAITS.length)}
      ${owned && owned < TRAITS.length ? filter('grown', tr`Odlade`, owned) : ''}
      ${offer?.length ? filter('offer', tr`Väntar i tanken`, offer.length) : ''}
    </div>
    <div class="tank-grid">${TRAITS.map(t => {
      const rank = rankOf(t.id);
      const max = rank === RANKS;
      const rarity = grade(t.id);
      const selected = saveStore.data.growth.favorite === t.id;
      return `<button type="button" class="tank-entry" data-nav="pin-${t.id}" data-arg="${t.id}"
          ${max ? 'aria-disabled="true"' : `data-act="pin" aria-pressed="${selected}"`}
          data-grown="${rank > 0}" data-offer="${!!offer?.includes(t.id)}" style="--tier:${rarity.color}">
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
export function updateTankBook(root: HTMLElement, act: 'pin' | 'tankFilter', arg: string): void {
  const book = root.querySelector('.tank-book');
  if (!book) return;
  if (act === 'tankFilter') {
    book.querySelectorAll<HTMLElement>('[data-act=tankFilter]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.arg === arg));
    });
    book.querySelectorAll<HTMLElement>('.tank-entry').forEach(button => {
      button.hidden = arg !== 'all' && button.dataset[arg] !== 'true';
    });
    return;
  }
  pinTrait(saveStore.data.growth.favorite === arg ? undefined : arg as TraitId);
  book.querySelector('[data-tank-choice]')!.textContent = favouriteName();
  book.querySelectorAll<HTMLElement>('[data-act=pin]').forEach(button => {
    const selected = button.dataset.arg === saveStore.data.growth.favorite;
    button.setAttribute('aria-pressed', String(selected));
    button.querySelector('.tank-star')!.textContent = selected ? '★' : '☆';
  });
}
