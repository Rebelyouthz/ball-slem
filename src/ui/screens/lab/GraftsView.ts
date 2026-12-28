import { tr } from '../../../i18n';
import { anyParts, GRAFTS, GRAFT_MAX, type GraftDef, graftLevel, partsNeeded, partsOf } from '../../../rpg/BossParts';
import { readSheet } from '../../../rpg/VexSheet';
import type { StatLine } from '../../../rpg/StatLines';
import { BOSS_ROSTER } from '../../../world/Entities';
import { art } from '../../Art';
import { heading, offerButton, pips, statList, statRow } from '../../html';
import { icon } from '../../Icons';
import { graftOffer, type Outcome, useGraft } from '../../LabEconomy';
import { CatalogView } from './CatalogView';

const met = (g: GraftDef): boolean => partsOf(g.tier) > 0 || graftLevel(g.tier) > 0;
const bossOf = (g: GraftDef): string => BOSS_ROSTER[g.tier].name;

/** What has been torn off the bosses, and what Skarv has made of it. */
export class GraftsView extends CatalogView<GraftDef> {
  enter(): void {
    this.host.doll.setMode('ripper', '#5fd9f5');
    this.selected = (GRAFTS.find((g) => graftOffer(g).affordable) ?? GRAFTS.find(met) ?? GRAFTS[0]).id;
  }

  protected items(): readonly GraftDef[] {
    return GRAFTS;
  }

  protected currentId(): string {
    return GRAFTS[0].id;
  }

  protected isWorn(g: GraftDef): boolean {
    return graftLevel(g.tier) > 0;
  }

  protected listTitle(): string {
    return heading(art('bp_0'), tr`Bossdelar`, '', 2);
  }

  protected row(g: GraftDef): string {
    const level = graftLevel(g.tier);
    const full = level >= GRAFT_MAX;
    const state = !met(g) ? `<span class="row__state">${icon('lock')}</span>`
      : full ? `<span class="row__state is-worn">${icon('check')}${tr`Klar`}</span>`
        : `<span class="row__state num${partsOf(g.tier) >= partsNeeded(g.tier) ? ' is-worn' : ''}">${partsOf(g.tier)} / ${partsNeeded(g.tier)}</span>`;
    return `<span class="row__art${met(g) ? '' : ' is-unknown'}" style="--accent:${g.color}">${art(g.id)}</span>
      <span class="row__text"><b>${met(g) ? g.name : '? ? ?'}</b>${level ? pips(level, GRAFT_MAX) : `<span>${bossOf(g)}</span>`}</span>${state}`;
  }

  protected detail(g: GraftDef): string {
    const level = graftLevel(g.tier);
    const lines: StatLine[] = [];
    if (level) lines.push({ tone: 'neutral', text: tr`Nu: ${g.says(level * g.per)}` });
    if (level < GRAFT_MAX) lines.push({ tone: 'up', text: g.says((level + 1) * g.per) });
    const offer = graftOffer(g);
    return `
      <header class="detail__head" style="--accent:${g.color}">
        <span class="detail__art${met(g) ? '' : ' is-unknown'}">${art(g.id)}</span>
        <p>${bossOf(g)}</p>
        <h2>${met(g) ? g.name : '? ? ?'}</h2>
      </header>
      <div class="detail__body scroll"><p class="detail__desc">${met(g) ? g.about : tr`Besegra bossen så river du loss den.`}</p>${met(g) ? statList(lines) : ''}</div>
      <footer class="detail__foot">
        ${met(g) && level < GRAFT_MAX ? `<p class="note">${tr`Skarv tar inget betalt. Han vill bara titta.`}</p>` : ''}
        ${offerButton(offer, 'use', g.id, 'use')}
      </footer>`;
  }

  protected stage(): string {
    return '<ul class="sheet sheet--row" data-ref="sheet"></ul>';
  }

  protected show(): void {
    const now = readSheet();
    this.root.querySelector('[data-ref="sheet"]')!.innerHTML = [statRow('damage', now.damage, now.damage), statRow('crit', now.crit, now.crit), statRow('lift', now.lift, now.lift)].join('');
  }

  protected use(g: GraftDef): Outcome {
    return useGraft(g);
  }

  protected colorOf(g: GraftDef): string {
    return g.color;
  }
}

export const hasGrafts = anyParts;
export const graftWaits = (): boolean => GRAFTS.some((g) => { const o = graftOffer(g); return o.action === 'upgrade' && o.affordable; });
