import { tr } from '../../../i18n';
import { fitOf } from '../../../rpg/Mods';
import { foundRecipe, type RecipeDef, recipeOf, RECIPES } from '../../../rpg/catalog/Recipes';
import { modById } from '../../../rpg/catalog/WeaponMods';
import { slimeware } from '../../../slimeware/SlimewareSystem';
import { art } from '../../Art';
import { heading, statList } from '../../html';
import { icon } from '../../Icons';
import type { Outcome } from '../../LabEconomy';
import { CatalogView } from './CatalogView';

/** Twelve riddles. The answer is put on a weapon, and shows itself in the next dive. */
export class RecipesView extends CatalogView<RecipeDef> {
  enter(): void {
    this.host.doll.setMode('armory', '#9dff5a');
    this.selected = '';
  }
  protected items(): readonly RecipeDef[] { return RECIPES; }
  protected currentId(): string { const { id } = slimeware.getEquipped('weapon'); return (recipeOf(id, fitOf(id)) ?? RECIPES.find((r) => !foundRecipe(r.id)) ?? RECIPES[0]).id; }
  protected listTitle(): string { return heading(art('rc_soup'), tr`Hemliga recept`, tr`${RECIPES.filter((r) => foundRecipe(r.id)).length} av ${RECIPES.length} hittade`, 2); }
  protected row(r: RecipeDef): string {
    const own = foundRecipe(r.id);
    return `<span class="row__art${own ? '' : ' is-unknown'}" style="--accent:${r.color}">${art(r.id)}</span>
      <span class="row__text"><b>${own ? r.name : '? ? ?'}</b></span><span class="row__state${own ? ' is-worn' : ''}">${icon(own ? 'check' : 'lock')}</span>`;
  }
  protected detail(r: RecipeDef): string {
    const own = foundRecipe(r.id), parts = Object.values(r.fit).map((id) => modById(id as string)!.name).join(' + ');
    return `
      <header class="detail__head" style="--accent:${r.color}"><span class="detail__art${own ? '' : ' is-unknown'}">${art(r.id)}</span><p>${tr`Hemligt recept`}</p><h2>${own ? r.name : '? ? ?'}</h2></header>
      <div class="detail__body scroll"><p class="detail__desc">${r.riddle}</p>
        ${statList(own ? [{ tone: 'up', text: r.gain }, ...(parts ? [{ tone: 'neutral' as const, text: parts }] : [])] : [{ tone: 'neutral', text: tr`Sätt rätt delar på samma vapen, så vaknar något när du dyker.` }])}</div>`;
  }
  protected stage(): string { return ''; }
  protected show(): void {}
  protected use(): Outcome { return { ok: true }; }
  protected colorOf(r: RecipeDef): string { return r.color; }
}
