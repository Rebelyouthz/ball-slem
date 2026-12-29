import { tr } from '../../../i18n';
import { hasPower, type PowerDef, POWERS, powerWorn } from '../../../rpg/catalog/Powers';
import { saveStore } from '../../../rpg/SaveStore';
import { art } from '../../Art';
import { heading, offerButton, statList } from '../../html';
import { icon } from '../../Icons';
import type { Offer, Outcome } from '../../LabEconomy';
import { CatalogView } from './CatalogView';

const offerOf = (d: PowerDef): Offer => (!hasPower(d) ? { action: 'blocked', label: tr`Låst`, affordable: false }
  : powerWorn() === d ? { action: 'none', label: tr`Vald`, affordable: false } : { action: 'equip', label: tr`Välj`, affordable: true });

/** The hearts of the bosses. One of them beats in him at a time. */
export class PowersView extends CatalogView<PowerDef> {
  enter(): void {
    this.host.doll.setMode('ripper', '#ff6fe0');
    this.selected = this.currentId();
  }
  protected items(): readonly PowerDef[] { return POWERS; }
  protected currentId(): string { return (powerWorn() ?? POWERS[0]).id; }
  protected listTitle(): string { return heading(art('kr_giant'), tr`Superkrafter`, '', 2); }
  protected row(d: PowerDef): string {
    const own = hasPower(d);
    return `<span class="row__art${own ? '' : ' is-unknown'}" style="--accent:${d.color}">${art(d.id)}</span>
      <span class="row__text"><b>${own ? d.name : '? ? ?'}</b></span><span class="row__state${powerWorn() === d ? ' is-worn' : ''}">${own ? (powerWorn() === d ? icon('check') + tr`Vald` : '') : icon('lock')}</span>`;
  }
  protected detail(d: PowerDef): string {
    const own = hasPower(d);
    return `
      <header class="detail__head" style="--accent:${d.color}"><span class="detail__art${own ? '' : ' is-unknown'}">${art(d.id)}</span><p>${tr`Superkraft`}</p><h2>${own ? d.name : '? ? ?'}</h2></header>
      <div class="detail__body scroll">${own ? statList([{ tone: 'up', text: d.gain }, { tone: 'neutral', text: tr`Laddas av volter, studsar och perfekta landningar. Aldrig av att vänta.` }])
        : `<p class="detail__desc">${d.tier < 6 ? tr`Besegra bossen så får du dess hjärta.` : tr`Berättelsen har den. Fortsätt.`}</p>`}</div>
      <footer class="detail__foot">${offerButton(offerOf(d), 'use', d.id, 'use')}</footer>`;
  }
  protected stage(): string { return ''; }
  protected show(): void {}
  protected use(d: PowerDef): Outcome {
    if (!hasPower(d)) return { ok: false, reason: tr`Låst` };
    saveStore.data.power = d.id;
    saveStore.save();
    return { ok: true };
  }
  protected colorOf(d: PowerDef): string { return d.color; }
}
