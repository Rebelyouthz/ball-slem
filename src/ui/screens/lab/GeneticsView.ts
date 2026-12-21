import { sfx } from '../../../audio/AudioEngine';
import { META_UPGRADES, MetaUpgradeDef, saveStore } from '../../../rpg/Progression';
import { readSheet, sheetWithMeta } from '../../../rpg/VexSheet';
import { art } from '../../Art';
import { pips, price, statRow } from '../../html';
import { icon, IconName } from '../../Icons';
import { buyMeta, metaOffer } from '../../LabEconomy';
import { LabView, mountDoll } from './LabView';

const COLUMNS: readonly { id: MetaUpgradeDef['category']; title: string; icon: IconName; color: string }[] = [
  { id: 'mobility', title: 'Rörelse och vapen', icon: 'jump', color: '#5fd9f5' },
  { id: 'vitality', title: 'Kropp', icon: 'shield', color: '#ff7a86' },
  { id: 'economy', title: 'Byte', icon: 'magnet', color: '#ffcb52' },
];

/** Permanent upgrades. Vex acts out the one in focus and the numbers show what it changes. */
export class GeneticsView extends LabView {
  private focused = '';

  html(): string {
    return `
      <div class="lab-split">
        <section class="stage stage--slim plate">
          <div class="stage__canvas"></div>
          <ul class="sheet" data-ref="sheet"></ul>
        </section>
        <section class="gene" id="lab-meta-grid">
          ${COLUMNS.map(
            (c) => `<div class="gene__col" style="--accent:${c.color}"><h3 class="section-title">${icon(c.icon)}${c.title}</h3>
              ${META_UPGRADES.filter((m) => m.category === c.id).map((m) => this.card(m)).join('')}</div>`
          ).join('')}
        </section>
      </div>`;
  }

  private card(m: MetaUpgradeDef): string {
    const lvl = saveStore.getMetaLevel(m.id);
    const offer = metaOffer(m);
    const full = offer.action === 'none';
    return `<button type="button" class="gene-card${full ? ' is-full' : ''}${offer.affordable ? '' : ' is-poor'}" data-act="buy" data-arg="${m.id}" data-nav="${m.id}"${full || !offer.affordable ? ' aria-disabled="true"' : ''}>
      ${art(m.id)}
      <span class="gene-card__text"><b>${m.name}</b><span>${m.shortEffect(Math.min(m.maxLevel, lvl + 1))}</span>${pips(lvl, m.maxLevel)}</span>
      <span class="gene-card__price num">${full ? icon('check') : price(offer.price!)}</span>
    </button>`;
  }

  enter(): void {
    this.host.doll.setMode('genetics', '#3df2a0');
  }

  mounted(root: HTMLElement): void {
    super.mounted(root);
    mountDoll(root);
    this.sheet();
  }

  startFocus(): string {
    return META_UPGRADES.find((m) => metaOffer(m).affordable && metaOffer(m).price)?.id ?? META_UPGRADES[0].id;
  }

  focus(el: HTMLElement): void {
    const id = el.dataset.arg ?? '';
    const def = META_UPGRADES.find((m) => m.id === id);
    if (!def || id === this.focused) return;
    this.focused = id;
    this.host.doll.demo(def.iconType);
    this.sheet();
  }

  private sheet(): void {
    const now = readSheet();
    const def = META_UPGRADES.find((m) => m.id === this.focused);
    const next = def && saveStore.getMetaLevel(def.id) < def.maxLevel ? sheetWithMeta(def.id) : now;
    this.root.querySelector('[data-ref="sheet"]')!.innerHTML = `
      ${statRow('heart', 'Hälsa', now.hp, next.hp)}
      ${statRow('slime', 'Liv', now.lives, next.lives)}
      ${statRow('jump', 'Hopphöjd', now.jump, next.jump, '%')}
      ${statRow('wind', 'Fart', now.speed, next.speed, '%')}
      ${statRow('gun', 'Skada per sekund', now.dps, next.dps)}
      ${statRow('chip', 'Bio-tolerans', now.tolerance, next.tolerance, 'MW')}
      <li class="sheet__note">${def ? def.desc : 'Uppgraderingarna gäller i alla kommande dyk.'}</li>`;
  }

  act(act: string, arg: string): void {
    if (act !== 'buy') return;
    const def = META_UPGRADES.find((m) => m.id === arg)!;
    const res = buyMeta(arg);
    if (!res.ok) {
      this.host.refuse(res.reason);
      return;
    }
    sfx.playSkillUnlock();
    this.host.doll.sync();
    this.host.doll.celebrate(def.color);
    this.refresh();
    this.root.querySelector(`[data-arg="${arg}"]`)?.classList.add('just-bought');
  }

  update(dt: number): void {
    this.host.doll.update(dt);
    this.host.doll.render();
  }
}
