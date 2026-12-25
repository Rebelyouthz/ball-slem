import { wildGoal } from '../../../rpg/Build';
import { gradeLabel } from '../../html';
import { tr } from '../../../i18n';
import { saveStore } from '../../../rpg/SaveStore';
import { SLIME_CLASSES, SlimeClassDef } from '../../../rpg/catalog/Species';
import { getClassStatLines } from '../../../rpg/StatLines';
import { readSheet, sheetWithSpecies } from '../../../rpg/VexSheet';
import { art } from '../../Art';
import { heading, num, offerButton, price, statList, statRow } from '../../html';
import { icon } from '../../Icons';
import { Outcome, speciesOffer, useSpecies } from '../../LabEconomy';
import { speciesPortrait } from '../../Portraits';
import { CatalogView } from './CatalogView';
import { Page, PagesView } from './PagesView';
import { SkinView } from './SkinView';

/** The sleeping siblings. Each one shows up in the tank before it is woken. */
class KindsView extends CatalogView<SlimeClassDef> {
  enter(): void {
    this.host.doll.setMode('species', '#b98cff');
  }

  protected items(): readonly SlimeClassDef[] {
    return SLIME_CLASSES;
  }

  protected currentId(): string {
    return saveStore.data.selectedClass;
  }

  protected listTitle(): string {
    return heading(art('bld_pods'), tr`Arter`, tr`${saveStore.data.unlockedClasses.length}/${SLIME_CLASSES.length} väckta`, 2);
  }

  protected row(c: SlimeClassDef): string {
    const offer = speciesOffer(c);
    const state =
      offer.action === 'none'
        ? `<span class="row__state is-worn">${icon('check')}${tr`Vald`}</span>`
        : offer.action === 'equip'
          ? `<span class="row__state">${tr`Väckt`}</span>`
          : offer.action === 'blocked'
            ? `<span class="row__state num">${icon('lock')}${num(c.minDepth)} m</span>`
            : `<span class="row__state num${offer.affordable ? '' : ' is-poor'}">${price(offer.price!)}</span>`;
    return `<span class="row__art" style="--accent:${c.color}"><img class="art" src="${speciesPortrait(c.id)}" alt=""></span>
      <span class="row__text"><b>${wildGoal()?.species === c.id ? '<span class="wild-star">★ </span>' : ''}${c.name}</b><span>${c.title}</span></span>${state}`;
  }

  protected stage(): string {
    return '<ul class="sheet sheet--row" data-ref="sheet"></ul>';
  }

  protected detail(c: SlimeClassDef): string {
    const offer = speciesOffer(c);
    return `
      <header class="detail__head" style="--accent:${c.color}">
        <span class="detail__art"><img class="art" src="${speciesPortrait(c.id)}" alt=""></span>
        <p>${c.title}</p>
        <h2>${c.name} ${gradeLabel(c.id)}</h2>
      </header>
      <div class="detail__body scroll"><p class="detail__desc">${c.desc}</p>${statList(getClassStatLines(c))}</div>
      <footer class="detail__foot">
        ${offer.action === 'blocked' ? `<p class="note">${icon('lock')}${tr`Kapseln öppnar vid ${c.minDepth} m och efter ${c.minRuns} dyk.`}</p>` : ''}
        ${offerButton(offer, 'use', c.id, 'use')}
      </footer>`;
  }

  protected show(c: SlimeClassDef | null): void {
    const def = c ?? this.item;
    this.host.doll.previewSpecies(def.id, !saveStore.data.unlockedClasses.includes(def.id));
    const now = readSheet();
    const next = sheetWithSpecies(def.id);
    this.root.querySelector('[data-ref="sheet"]')!.innerHTML = [
      statRow('hp', now.hp, next.hp),
      statRow('jump', now.jump, next.jump),
      statRow('speed', now.speed, next.speed),
      statRow('dps', now.dps, next.dps),
    ].join('');
  }

  protected use(c: SlimeClassDef): Outcome {
    return useSpecies(c.id);
  }

  protected colorOf(c: SlimeClassDef): string {
    return c.color;
  }

  leave(): void {
    this.host.doll.previewSpecies(saveStore.data.selectedClass, false);
  }
}

/** The pods: who Vex is, and in what colour. */
export class SpeciesView extends PagesView {
  protected pages: readonly Page[] = [
    { id: 'kinds', label: tr`Arter`, view: new KindsView(this.host, this.refresh), buy: () => false },
    { id: 'skins', label: tr`Färger`, view: new SkinView(this.host, this.refresh), buy: () => false },
  ];
}
