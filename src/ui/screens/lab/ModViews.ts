import { range } from '../../Range';
import { gradeLabel } from '../../html';
import { sfx } from '../../../audio/AudioEngine';
import { midway, tr } from '../../../i18n';
import { fitOf, modSlotOpen, ownsMod, withFit } from '../../../rpg/Mods';
import { PAINTS, PaintDef } from '../../../rpg/catalog/Looks';
import { MOD_SLOTS, WEAPON_MODS, WeaponModDef } from '../../../rpg/catalog/WeaponMods';
import { TRAITS } from '../../../rpg/catalog/Traits';
import type { StatLine } from '../../../rpg/StatLines';
import { readSheet, VexSheet } from '../../../rpg/VexSheet';
import { slimeware } from '../../../slimeware/SlimewareSystem';
import { art } from '../../Art';
import { heading, offerButton, price, statList, statRow } from '../../html';
import { icon } from '../../Icons';
import { FACTORY, modOffer, Offer, Outcome, paintOffer, useMod, usePaint } from '../../LabEconomy';
import { weaponPortrait } from '../../Portraits';
import { CatalogView } from './CatalogView';

/** What the right end of a row says, straight from the offer. */
export function rowState(o: Offer, on: string, owned: string): string {
  if (o.label === tr`Ta av` || o.action === 'none') return `<span class="row__state is-worn">${icon('check')}${on}</span>`;
  if (o.action === 'equip') return `<span class="row__state">${owned}</span>`;
  if (o.price) return `<span class="row__state num${o.affordable ? '' : ' is-poor'}">${price(o.price)}</span>`;
  return `<span class="row__state">${icon('lock')}${tr`Låst`}</span>`;
}

const gun = () => slimeware.getEquipped('weapon');

/** The five numbers under the firing range, now and with something else on the weapon. */
export function numbers(root: HTMLElement, next: VexSheet): void {
  const now = readSheet();
  root.querySelector('[data-ref="sheet"]')!.innerHTML = [
    statRow('dps', now.dps, next.dps),
    statRow('damage', now.damage, next.damage),
    statRow('rate', now.shotsPerSecond, next.shotsPerSecond),
    statRow('crit', now.crit, next.crit),
    statRow('lift', now.lift, next.lift),
  ].join('');
}

/** Parts for the weapon Vex carries. Each one is tried on the range before it is bought. */
export class PartsView extends CatalogView<WeaponModDef> {
  enter(): void {
    this.host.doll.setMode('armory', '#ffb04a');
    this.selected = '';
  }

  protected items(): readonly WeaponModDef[] {
    return WEAPON_MODS;
  }

  protected currentId(): string {
    const fit = fitOf(gun().id);
    return fit.barrel ?? fit.ammo ?? fit.grip ?? WEAPON_MODS[0].id;
  }

  protected isWorn(d: WeaponModDef): boolean {
    return fitOf(gun().id)[d.slot] === d.id;
  }

  protected listTitle(): string {
    return heading(art(gun().id), tr`Delar`, gun().name, 2);
  }

  protected groupOf(d: WeaponModDef): string {
    const slot = MOD_SLOTS.find((s) => s.id === d.slot)!;
    return `${slot.name}${modSlotOpen(slot.id) ? '' : `<small>${icon('lock')}${tr`Smedja nivå ${slot.level}`}</small>`}`;
  }

  protected row(d: WeaponModDef): string {
    return `<span class="row__art${modSlotOpen(d.slot) || ownsMod(d.id) ? '' : ' is-far'}" style="--accent:${d.color}">${art(d.id)}</span>
      <span class="row__text"><b>${d.name}</b><span>${d.short}</span></span>${rowState(modOffer(d), tr`Sitter på`, tr`Ägd`)}`;
  }

  protected stage(): string {
    return '<ul class="sheet sheet--row" data-ref="sheet"></ul>';
  }

  protected detail(d: WeaponModDef): string {
    const offer = modOffer(d);
    const slot = MOD_SLOTS.find((s) => s.id === d.slot)!;
    const lines: StatLine[] = [{ tone: 'up', text: d.gain }];
    if (d.loss) lines.push({ tone: 'down', text: d.loss });
    lines.push({ tone: 'neutral', text: d.slot === 'trait' ? tr`Lärs en gång och passar alla vapen. Ett vapen har ett drag i taget.` : tr`Köps en gång och passar alla vapen` });
    return `
      <header class="detail__head" style="--accent:${d.color}">
        <span class="detail__art">${art(d.id)}</span>
        <p>${slot.name}</p>
        <h2>${d.name} ${gradeLabel(d.id)}</h2>
      </header>
      <div class="detail__body scroll">${statList(lines.slice(0, 1))}${range(withFit(gun().id,{ ...fitOf(gun().id), [d.slot]:d.id },readSheet))}${statList(lines.slice(1))}</div>
      <footer class="detail__foot">
        ${offer.action === 'blocked' ? `<p class="note">${icon('lock')}${tr`Bygg ut vapensmedjan till nivå ${slot.level}.`}</p>` : ''}
        ${offerButton(offer, 'use', d.id, 'use')}
      </footer>`;
  }

  protected show(d: WeaponModDef | null): void {
    const fit = d ? { ...fitOf(gun().id), [d.slot]: d.id } : null;
    this.host.doll.previewFit(fit);
    numbers(this.root, fit ? withFit(gun().id, fit, readSheet) : readSheet());
  }

  protected use(d: WeaponModDef): Outcome {
    return useMod(d.id);
  }

  protected bang(): void {
    sfx.playArmorClang(400);
    sfx.playRipperSurgery();
  }

  protected colorOf(d: WeaponModDef): string {
    return d.color;
  }

  leave(): void {
    this.host.doll.previewFit(null);
  }
}

/** What kind of person the weapon is. The same bench as for the parts, with another shelf. */
export class TraitsView extends PartsView {
  protected items(): readonly WeaponModDef[] {
    return TRAITS;
  }
  protected currentId(): string {
    return fitOf(gun().id).trait ?? TRAITS[0].id;
  }
  protected listTitle(): string {
    return heading(art(gun().id), tr`Drag`, gun().name, 2);
  }
  protected groupOf(d: WeaponModDef): string {
    return d.short;
  }
  protected row(d: WeaponModDef): string {
    return `<span class="row__art${modSlotOpen('trait') || ownsMod(d.id) ? '' : ' is-far'}" style="--accent:${d.color}">${art(d.id)}</span>
      <span class="row__text"><b>${d.name}</b><span style="color:${d.color}">${d.short}</span></span>${rowState(modOffer(d), tr`Sitter på`, tr`Ägd`)}`;
  }
}

/** Paint for the weapon in the hand. Bought once, used on any of them. */
export class PaintView extends CatalogView<PaintDef> {
  enter(): void {
    this.host.doll.setMode('armory', '#ffb04a');
    this.selected = '';
  }

  protected items(): readonly PaintDef[] {
    return [FACTORY, ...PAINTS];
  }

  protected currentId(): string {
    return fitOf(gun().id).paint ?? FACTORY.id;
  }

  protected listTitle(): string {
    return heading(art(gun().id), tr`Lack`, gun().name, 2);
  }

  protected row(d: PaintDef): string {
    return `<span class="row__art" style="--accent:${d.body[2]}"><img class="art" src="${weaponPortrait(d.id)}" alt=""></span>
      <span class="row__text"><b>${d.name}</b><span class="swatch" style="--a:${d.body[1]};--b:${d.body[2]};--c:${d.body[3]}"></span></span>${rowState(paintOffer(d), tr`På`, tr`Ägd`)}`;
  }

  protected stage(): string {
    return '';
  }

  protected detail(d: PaintDef): string {
    const offer = paintOffer(d);
    return `
      <header class="detail__head" style="--accent:${d.body[2]}">
        <span class="detail__art"><img class="art" src="${weaponPortrait(d.id)}" alt=""></span>
        <p>${tr`Lack`}</p>
        <h2>${d.name} ${gradeLabel(d.id)}</h2>
      </header>
      <div class="detail__body scroll"><p class="detail__desc">${d.from ? tr`Ett pris från ${midway(d.from)}. Går inte att köpa.` : d.id === FACTORY.id ? tr`Som Rost lämnade det.` : tr`Köps en gång och fäster på alla vapen.`}</p></div>
      <footer class="detail__foot">${offerButton(offer, 'use', d.id, 'use')}</footer>`;
  }

  protected show(d: PaintDef | null): void {
    this.host.doll.previewFit(d ? { ...fitOf(gun().id), paint: d.id === FACTORY.id ? undefined : d.id } : null);
  }

  protected use(d: PaintDef): Outcome {
    return usePaint(d.id);
  }

  protected bang(): void {
    sfx.playSquish(0.8, 0.4, 400);
  }

  protected colorOf(d: PaintDef): string {
    return d.body[2];
  }

  leave(): void {
    this.host.doll.previewFit(null);
  }
}
