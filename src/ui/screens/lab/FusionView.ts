import { sfx } from '../../../audio/AudioEngine';
import { tr } from '../../../i18n';
import { canMix, coreFor, fusionJoke, fusionLacks, fusionName, fusionShort, heartOf, madeFusion, starsNeeded } from '../../../rpg/Fusion';
import { fitOf, withFit } from '../../../rpg/Mods';
import type { StatLine } from '../../../rpg/StatLines';
import { readSheet } from '../../../rpg/VexSheet';
import { IMPLANT_CATALOG, type ImplantDef } from '../../../slimeware/Implants';
import { slimeware } from '../../../slimeware/SlimewareSystem';
import { art } from '../../Art';
import { heading, offerButton, statList } from '../../html';
import { icon } from '../../Icons';
import { fusionOffer, Outcome, useFusion } from '../../LabEconomy';
import { range } from '../../Range';
import { CatalogView } from './CatalogView';
import { numbers, rowState } from './ModViews';

const gun = () => slimeware.getEquipped('weapon');

/** The melting pot: what the weapon in the hand can do with the insides of another one. */
export class FusionView extends CatalogView<ImplantDef> {
  enter(): void {
    this.host.doll.setMode('armory', '#ff7a3a');
    this.selected = '';
  }

  protected items(): readonly ImplantDef[] {
    return IMPLANT_CATALOG.filter((d) => d.slot === 'weapon' && canMix(gun().id, d.id));
  }

  protected currentId(): string {
    return fitOf(gun().id).heart ?? this.items()[0].id;
  }

  protected isWorn(d: ImplantDef): boolean {
    return fitOf(gun().id).heart === d.id;
  }

  protected listTitle(): string {
    return heading(art(gun().id), tr`Smält ihop`, gun().name, 2);
  }

  protected row(d: ImplantDef): string {
    const def = heartOf(d.id)!, lacks = !madeFusion(gun().id, d.id) && !!fusionLacks(gun().id, d.id);
    return `<span class="row__art${lacks ? ' is-far' : ''}" style="--accent:${def.color}">${art(d.id)}</span>
      <span class="row__text"><b>${fusionShort(gun().id, d.id)}</b><span>${d.name}</span></span>${rowState(fusionOffer(d.id), tr`Sitter i`, tr`Smält`)}`;
  }

  protected stage(): string {
    return '<ul class="sheet sheet--row" data-ref="sheet"></ul>';
  }

  protected detail(d: ImplantDef): string {
    const body = gun(), def = heartOf(d.id)!, made = madeFusion(body.id, d.id), lacks = made ? '' : fusionLacks(body.id, d.id), core = coreFor(), joke = fusionJoke(body.id, d.id);
    const lines: StatLine[] = [
      { tone: 'neutral', text: tr`Skjuter som ${body.name}` },
      { tone: 'up', text: tr`+10 % skada i varje träff` },
    ];
    if (!made) lines.push({ tone: 'neutral', text: tr`Båda behöver MK ${starsNeeded(body.id, d.id)}, och du får behålla båda` });
    return `
      <header class="detail__head" style="--accent:${def.color}">
        <span class="detail__art fuse">${art(body.id)}<i></i>${art(d.id)}</span>
        <p style="color:${def.color}">${tr`Mönster`} + ${tr`träff`}</p>
        <h2>${fusionName(body.id, d.id)}</h2>
      </header>
      <div class="detail__body scroll"><p class="detail__desc">${def.does}.</p>${joke ? `<p class="fuse__joke">${joke}</p>` : ''}${statList(lines)}${range(withFit(body.id, { ...fitOf(body.id), heart: d.id }, readSheet))}</div>
      <footer class="detail__foot">
        ${lacks ? `<p class="note">${icon('lock')}${lacks}</p>` : made || !core ? '' : `<p class="note">${tr`Går åt: 1 ${core.name}`}</p>`}
        ${offerButton(fusionOffer(d.id), 'use', d.id, 'use')}
      </footer>`;
  }

  protected show(d: ImplantDef | null): void {
    const fit = d ? { ...fitOf(gun().id), heart: d.id } : null;
    this.host.doll.previewFit(fit);
    numbers(this.root, fit ? withFit(gun().id, fit, readSheet) : readSheet());
  }

  protected use(d: ImplantDef): Outcome {
    return useFusion(d.id);
  }

  protected bang(): void {
    sfx.playArmorClang(400);
    sfx.sound('weld', 400, 0.8);
    sfx.playSquish(0.5, 0.6, 400);
  }

  protected colorOf(d: ImplantDef): string {
    return heartOf(d.id)!.color;
  }

  leave(): void {
    this.host.doll.previewFit(null);
  }
}
