import { TRAITS } from '../../../rpg/catalog/Traits';
import { RecipesView } from './RecipesView';
import { PowersView } from './PowersView';
import { GraftsView, graftWaits, hasGrafts } from './GraftsView';
import { wildGoal } from '../../../rpg/Build';
import { trackStunt } from '../../../game/dive/Stunts';
import { saveStore } from '../../../rpg/SaveStore';
import { range } from '../../Range';
import { grade } from '../../../rpg/Grade';
import { sfx } from '../../../audio/AudioEngine';
import { tr } from '../../../i18n';
import { compareImplantStats } from '../../../rpg/StatLines';
import { readSheet, sheetWithImplant, VexSheet } from '../../../rpg/VexSheet';
import { WEAPON_MODS } from '../../../rpg/catalog/WeaponMods';
import {
  IMPLANT_CATALOG,
  ImplantDef,
  SlimewareSlot,
  SLOT_LABELS,
} from '../../../slimeware/Implants';
import { slimeware } from '../../../slimeware/SlimewareSystem';
import { art } from '../../Art';
import { heading, offerButton, pips, price, statList, statRow } from '../../html';
import { icon } from '../../Icons';
import { canMix } from '../../../rpg/Fusion';
import { fusionOffer, IMPLANT_MAX_MK, implantOffer, modOffer, Outcome, roomOpen, scanBlueprint, ScanScope, scanOffer, useImplant } from '../../LabEconomy';
import { CatalogView } from './CatalogView';
import { FusionView } from './FusionView';
import { PaintView, PartsView, TraitsView } from './ModViews';
import { Page, PagesView } from './PagesView';

/** Shared by weapons and body parts: same rules, same rows, same detail panel. */
abstract class ImplantView extends CatalogView<ImplantDef> {
  protected abstract slot: SlimewareSlot;
  protected abstract scope: ScanScope;

  protected items(): readonly ImplantDef[] {
    // What Vex owns first, then what can be built, then what is still to be found.
    const rank = (d: ImplantDef) => (slimeware.unlocked.has(d.id) ? 0 : slimeware.hasBlueprint(d.id) ? 1 : 2);
    return IMPLANT_CATALOG.filter((d) => d.slot === this.slot)
      .map((d, i) => ({ d, k: rank(d) * 100 + i }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.d);
  }

  protected currentId(): string {
    return slimeware.equipped[this.slot];
  }

  protected row(d: ImplantDef): string {
    const known = slimeware.hasBlueprint(d.id);
    const offer = implantOffer(d);
    const worn = slimeware.equipped[this.slot] === d.id;
    const state = worn
      ? `<span class="row__state is-worn">${icon('check')}${tr`Används`}</span>`
      : slimeware.unlocked.has(d.id)
        ? `<span class="row__state">${tr`Ägd`}</span>`
        : known
          ? `<span class="row__state num${offer.affordable ? '' : ' is-poor'}">${offer.price ? price(offer.price) : tr`För tung`}</span>`
          : `<span class="row__state">${icon('blueprint')}${tr`Saknas`}</span>`;
    return `<span class="row__art${known ? '' : ' is-unknown'}" style="--accent:${d.color}">${art(d.id)}</span>
      <span class="row__text"><b>${wildGoal()?.part === d.id ? '<span class="wild-star">★ </span>' : ''}${d.name}</b>${
        slimeware.unlocked.has(d.id) && (d.chromeLoad > 0 || d.id === 'wpn_pistol')
          ? pips(slimeware.getLevel(d.id), IMPLANT_MAX_MK)
          : `<span style="color:${grade(d.id).color}">${grade(d.id).label}</span>`
      }</span>${state}`;
  }

  protected detail(d: ImplantDef): string {
    const offer = implantOffer(d);
    const known = slimeware.hasBlueprint(d.id);
    const hunt=d.id==='wet_chatter' && !known;
    const tracking=saveStore.data.stuntTarget==='hook';
    return `
      <header class="detail__head" style="--accent:${d.color}">
        <span class="detail__art${known ? '' : ' is-unknown'}">${art(d.id)}</span>
        <p style="color:${grade(d.id).color}">${grade(d.id).label}${d.chromeLoad ? ` <span>${d.chromeLoad} MW</span>` : ''}</p>
        <h2>${d.name}</h2>
      </header>
      <div class="detail__body scroll">${known && d.slot==='weapon'?range(sheetWithImplantSafe(d)):''}<p class="detail__desc">${hunt ? tr`Genetik → Lina → Kroken. Sikta med linan och studsa på fienden du krokar för ritningen.` : d.desc}</p>${hunt?`<p>${d.desc}</p>`:''}${statList(compareImplantStats(d))}</div>
      <footer class="detail__foot">
        ${hunt ? `<button type="button" class="btn btn--wide${tracking ? '' : ' btn--go'}" data-nav="use" data-act="trackFloss" aria-pressed="${tracking}">${icon(tracking?'check':'blueprint')}${tracking ? tr`Sluta följa Tandtråd` : tr`Följ Tandtråd`}</button>` : ''}
        ${known || hunt ? '' : d.id==='wet_eulogy' ? `<p class="note">${tr`Bara genom stunt i vanliga dyk.`}</p>` : `<p class="note">${tr`Ritningen finns i cyberkistor och hos bossar. Du kan också skanna fram en.`}</p>`}
        ${hunt ? '' : offerButton(offer, 'use', d.id, 'use')}
      </footer>`;
  }

  protected listFoot(): string {
    const s = scanOffer(this.scope);
    return `<footer class="catalog__foot">
      <button type="button" class="btn btn--wide${s.left && s.affordable ? '' : ' is-off'}" data-act="scan" data-nav="scan"${s.left && s.affordable ? '' : ' aria-disabled="true"'}>
        ${icon('blueprint')}<span>${s.label}</span>${s.left ? `<span class="btn__cost">${price(s.price!)}</span>` : ''}</button></footer>`;
  }

  protected show(d: ImplantDef | null): void {
    this.host.doll.preview(d, !d || slimeware.hasBlueprint(d.id));
    this.numbers(d ? sheetWithImplantSafe(d) : readSheet());
  }

  protected abstract numbers(next: VexSheet): void;

  protected use(d: ImplantDef): Outcome {
    return useImplant(d.id);
  }

  protected colorOf(d: ImplantDef): string {
    return d.color;
  }

  act(act: string, arg: string, _el?: HTMLElement): void {
    if (act !== 'scan') {
      super.act(act, arg);
      return;
    }
    const res = scanBlueprint(this.scope);
    if (!res.ok) {
      this.host.refuse(res.reason);
      return;
    }
    sfx.playSkillUnlock();
    this.refresh();
    if (res.ceremony) this.host.celebrate(res.ceremony);
  }
}

/** Trimming an implant that is already at the top changes nothing. */
function sheetWithImplantSafe(d: ImplantDef): VexSheet {
  const worn = slimeware.equipped[d.slot] === d.id;
  return worn && implantOffer(d).action !== 'upgrade' ? readSheet() : sheetWithImplant(d);
}

/** Weapons on a firing range, with the numbers that matter in the shaft. */
class GunsView extends ImplantView {
  protected slot: SlimewareSlot = 'weapon';
  protected scope: ScanScope = 'weapon';

  enter(): void {
    this.host.doll.setMode('armory', '#ffb04a');
  }

  protected listTitle(): string {
    return heading(art('bld_forge'), tr`Vapen`, saveStore.getBuildingLevel('forge') >= 2 && saveStore.data.bestDepth >= 600
      ? tr`Förra vapnet följer med. Byt med V, L3 eller vapensymbolen.`
      : tr`Extra hölster vid 600 m och smedja nivå 2.`, 2);
  }

  protected stage(): string {
    return '<ul class="sheet sheet--row" data-ref="sheet"></ul>';
  }

  protected numbers(next: VexSheet): void {
    const now = readSheet();
    this.root.querySelector('[data-ref="sheet"]')!.innerHTML = [
      statRow('dps', now.dps, next.dps),
      statRow('damage', now.damage, next.damage),
      statRow('rate', now.shotsPerSecond, next.shotsPerSecond),
      statRow('crit', now.crit, next.crit),
      statRow('lift', now.lift, next.lift),
    ].join('');
  }
}

/** The forge: weapons, parts to screw onto them, and paint. */
export class ArmoryView extends PagesView {
  protected pages: readonly Page[] = [
    { id: 'guns', label: tr`Vapen`, view: new GunsView(this.host, this.refresh), buy: () => false },
    { id: 'parts', label: tr`Delar`, view: new PartsView(this.host, this.refresh), buy: () => WEAPON_MODS.some((m) => { const o = modOffer(m); return o.action === 'unlock' && o.affordable; }) },
    { id: 'traits', label: tr`Drag`, view: new TraitsView(this.host, this.refresh), buy: () => TRAITS.some((m) => { const o = modOffer(m); return o.action === 'unlock' && o.affordable; }) },
    { id: 'fuse', label: tr`Smält`, view: new FusionView(this.host, this.refresh), buy: () => IMPLANT_CATALOG.some((d) => d.slot === 'weapon' && canMix(slimeware.equipped.weapon, d.id) && fusionOffer(d.id).action === 'unlock' && fusionOffer(d.id).affordable) },
    { id: 'recipes', label: tr`Recept`, view: new RecipesView(this.host, this.refresh), buy: () => false },
    { id: 'paint', label: tr`Lack`, view: new PaintView(this.host, this.refresh), buy: () => false },
  ];
}

/** Top to bottom in the order they sit on the body, so the lines to Vex never cross. */
const LEFT: readonly SlimewareSlot[] = ['membrane', 'thrusters', 'core'];
const RIGHT: readonly SlimewareSlot[] = ['optics', 'weapon', 'wetware'];

/** The operating table: pick a body part on Vex, then what goes in it. */
class BodyView extends ImplantView {
  protected readonly titled = true;
  protected slot: SlimewareSlot = 'core';
  protected scope: ScanScope = 'body';
  protected listId = 'implant-list';

  enter(): void {
    this.host.doll.setMode('ripper', '#5fd9f5');
  }

  protected listTitle(): string {
    const s = SLOT_LABELS[this.slot];
    return heading(art(slimeware.equipped[this.slot]), s.title, s.role, 2);
  }

  protected stage(): string {
    const side = (slots: readonly SlimewareSlot[], cls: string) =>
      `<div class="slots slots--${cls}">${slots.map((s) => this.slotButton(s)).join('')}</div>`;
    return `${side(LEFT, 'left')}${side(RIGHT, 'right')}<div class="load" data-ref="load"></div>`;
  }

  private slotButton(slot: SlimewareSlot): string {
    const worn = slimeware.getEquipped(slot);
    const more = IMPLANT_CATALOG.some((d) => {
      if (d.slot !== slot || slot === 'weapon') return false;
      const o = implantOffer(d);
      return (o.action === 'upgrade' || o.action === 'unlock') && o.affordable;
    });
    return `<button type="button" class="slot${slot === this.slot ? ' is-on' : ''}" style="--accent:${worn.color}" data-act="slot" data-arg="${slot}" data-nav="slot-${slot}">
      <span class="slot__art">${art(worn.id)}${more ? '<i class="slot__dot"></i>' : ''}</span><span><small>${SLOT_LABELS[slot].title}</small><b>${worn.name}</b></span></button>`;
  }

  mounted(root: HTMLElement): void {
    super.mounted(root);
    const els = [...root.querySelectorAll<HTMLElement>('.slot')].map((el) => ({ slot: el.dataset.arg as SlimewareSlot, el }));
    this.host.doll.linkSlots(els, this.slot);
  }

  protected numbers(next: VexSheet): void {
    const now = readSheet();
    const max = 150;
    const over = next.load > next.tolerance;
    const delta = next.load - now.load;
    this.root.querySelector('[data-ref="load"]')!.innerHTML = `
      <p><b>${tr`Belastning`}</b><span class="num${over ? ' is-over' : ''}">${Math.round(next.load)} / ${Math.round(next.tolerance)} MW${
        delta ? ` <small>${delta > 0 ? '+' : '−'}${Math.abs(delta)}</small>` : ''
      }</span></p>
      <div class="load__bar${over ? ' is-over' : ''}" style="--now:${Math.min(1, now.load / max)};--next:${Math.min(1, next.load / max)};--safe:${Math.min(1, next.tolerance / max)}"><i></i><u></u><s></s></div>
      <p class="load__hint">${over ? tr`Över toleransen: mer kraft, men kroppen överhettas i strid.` : tr`Under toleransen är kromet helt säkert.`}</p>`;
  }

  act(act: string, arg: string): void {
    if (act==='trackFloss' && this.item.id==='wet_chatter' && !slimeware.hasBlueprint('wet_chatter')) {
      trackStunt('hook');
      sfx.playUiMove();
      this.refresh();
      return;
    }
    if (act !== 'slot') {
      super.act(act, arg);
      return;
    }
    if (arg === 'weapon' && roomOpen('armory')) {
      this.host.openLab('armory');
      return;
    }
    sfx.playUiMove();
    this.slot = arg as SlimewareSlot;
    this.selected = '';
    this.refresh();
  }
}

/** The clinic: chrome that is bought, and what has been taken from somebody bigger. */
export class RipperView extends PagesView {
  protected pages: readonly Page[] = [
    { id: 'body', label: tr`Implantat`, view: new BodyView(this.host, this.refresh), buy: () => false },
    { id: 'grafts', label: tr`Bossdelar`, view: new GraftsView(this.host, this.refresh), buy: graftWaits },
    { id: 'powers', label: tr`Krafter`, view: new PowersView(this.host, this.refresh), buy: () => false },
  ];

  protected get open(): readonly Page[] {
    return hasGrafts() ? this.pages : this.pages.slice(0, 1);
  }
}
