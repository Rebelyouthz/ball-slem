import { gradeLabel } from '../../html';
import { sfx } from '../../../audio/AudioEngine';
import { midway, tr } from '../../../i18n';
import { saveStore } from '../../../rpg/SaveStore';
import { SkinDef, SKINS } from '../../../rpg/catalog/Looks';
import { art } from '../../Art';
import { heading, offerButton } from '../../html';
import { icon } from '../../Icons';
import { OWN_GEL, Outcome, skinOffer, useSkin } from '../../LabEconomy';
import { skinPortrait } from '../../Portraits';
import { CatalogView } from './CatalogView';
import { rowState } from './ModViews';

/** Colours for Vex. Any species can wear any of them. */
export class SkinView extends CatalogView<SkinDef> {
  enter(): void {
    this.host.doll.setMode('species', '#b98cff');
    this.selected = '';
  }

  protected items(): readonly SkinDef[] {
    return [OWN_GEL, ...SKINS];
  }

  protected currentId(): string {
    return saveStore.data.skin || OWN_GEL.id;
  }

  protected listTitle(): string {
    return heading(art('bld_pods'), tr`Färger`, `${saveStore.data.skins.length}/${SKINS.length}`, 2);
  }

  protected row(d: SkinDef): string {
    return `<span class="row__art" style="--accent:${d.color}"><img class="art" src="${skinPortrait(d.id)}" alt=""></span>
      <span class="row__text"><b>${d.name}</b><span>${d.short}</span></span>${rowState(skinOffer(d), tr`På`, tr`Ägd`)}`;
  }

  protected stage(): string {
    return '';
  }

  protected detail(d: SkinDef): string {
    const offer = skinOffer(d);
    return `
      <header class="detail__head" style="--accent:${d.color}">
        <span class="detail__art"><img class="art" src="${skinPortrait(d.id)}" alt=""></span>
        <p>${d.from ? tr`Pris` : tr`Färg`}</p>
        <h2>${d.name} ${gradeLabel(d.id)}</h2>
      </header>
      <div class="detail__body scroll"><p class="detail__desc">${d.desc}</p></div>
      <footer class="detail__foot">
        ${offer.action === 'blocked' ? `<p class="note">${icon('lock')}${tr`Vinns: ${midway(d.from!)}.`}</p>` : ''}
        ${offerButton(offer, 'use', d.id, 'use')}
      </footer>`;
  }

  protected show(d: SkinDef | null): void {
    this.host.doll.previewSkin(d ? (d.id === OWN_GEL.id ? '' : d.id) : null);
  }

  protected use(d: SkinDef): Outcome {
    return useSkin(d.id);
  }

  protected bang(): void {
    sfx.playSquish(0.7, 0.5, 400);
  }

  protected colorOf(d: SkinDef): string {
    return d.color;
  }

  leave(): void {
    this.host.doll.previewSkin(null);
  }
}
