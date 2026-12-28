import { tr } from '../i18n';
import { endCount, endDef, type EndResult, ENDS, endsFound } from '../rpg/Ends';
import { AFTER, type Fate } from '../game/dive/Demise';
import { SHARDS_PER_END } from '../rpg/Economy';
import { art } from './Art';
import { num } from './html';
import { icon } from './Icons';

/** The painting of the last moment, big, with what there is to say about it. */
export function endReport(end: EndResult, by: string, fate: { id: Fate; line: number } | null = null): string {
  const fresh = end.count === 1;
  // The page of the book the first time. Later on what he looks like now, which is not the same twice in a row.
  const now = fresh || !fate ? null : AFTER[fate.id], own = endDef(end.id);
  const def = now ? { title: now.title, line: now.lines[fate!.line] } : own;
  return `<article class="end-card${fresh ? ' is-new' : ''}">
    <span class="end-card__art">${art(now ? now.art : `die_${end.id}`)}</span>
    <div class="end-card__say">
      ${by ? `<small>${tr`Dödsorsak: ${by}`}</small>` : ''}
      <h3>${def.title}</h3>
      <p>${def.line}</p>
      ${fresh
        ? `<strong class="end-card__new">${tr`Ny i Dödsboken`} · ${endsFound()}/${ENDS.length} <span>${art('cur_shards')} +${SHARDS_PER_END} ${tr`till de efterlevande`}</span></strong>`
        : end.count > 1 ? `<strong>${tr`Gång nummer ${num(end.count)}`}</strong>` : ''}
    </div>
  </article>`;
}

/** Every way there is. The ones that are left have a hint, for those who want to try. */
export function endBook(): string {
  const found = endsFound();
  return `<details class="pins end-book">
    <summary data-nav="ends">${tr`Dödsboken`} · ${found}/${ENDS.length}</summary>
    <p>${found === ENDS.length ? tr`Alla sätt är provade. Det finns ingen mer att fråga.` : tr`Alla sätt som ett dyk kan ta slut på. Nya ger kärnskärvor.`}</p>
    <div class="end-book__grid">${ENDS.map((def, i) => {
      const n = endCount(def.id);
      return n
        ? `<figure class="end-page">${art(`die_${def.id}`)}<figcaption><b>${def.title}</b><span>${def.line}</span><small>×${num(n)}</small></figcaption></figure>`
        : `<figure class="end-page is-blank">${icon('lock')}<figcaption><b>${tr`Nr ${i + 1}`}</b><span>${def.hint}</span></figcaption></figure>`;
    }).join('')}</div>
  </details>`;
}
