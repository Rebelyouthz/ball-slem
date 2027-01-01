import { wildGoal } from '../../rpg/Build';
import { gradeLabel } from '../html';
import { sfx } from '../../audio/AudioEngine';
import { outpostAfter } from '../../game/dive/Checkpoints';
import { listed, tr, word } from '../../i18n';
import { input } from '../../input/InputManager';
import { RELIC_ROOM, rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { RELIC_CATALOG, RelicDef } from '../../rpg/catalog/Relics';
import { SHOP_ITEMS } from '../../rpg/catalog/Shop';
import { getRelicStatLines, getShopStatLines } from '../../rpg/StatLines';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { BOSS_ROSTER } from '../../world/Entities';
import { art, tagArt } from '../Art';
import { hints, meter, num, statList } from '../html';
import { icon } from '../Icons';
import { Screen, UiHost } from '../Screen';
import { coach } from '../TutorialCoach';
import { loadoutStrip } from './loadout';
import { HP } from '../../rpg/Vitality';

const SHOP_ART: Record<string, string> = { heal: 'shop_heal', key: 'cur_key', draft: 'shop_draft' };

/** The safe platform between two stretches of shaft. */
export class OutpostScreen extends Screen {
  /** How deep the outpost is where a relic was last bought. There is one to choose at every stop. */
  private soldAt = -1;

  constructor(host: UiHost) {
    super(host, 'outpost-modal');
  }

  startFocus(): string {
    return rpg.pendingRelicChoices.length ? `relic-${rpg.pendingRelicChoices[0].id}` : 'leave';
  }

  paint(): void {
    const { sim } = this.host;
    const drafting = rpg.pendingRelicChoices.length > 0;
    const boss = BOSS_ROSTER[sim.nextBossRosterIdx];
    const next = outpostAfter(sim);
    const bossNext = boss && boss.depth < next + 80;
    this.el.innerHTML = `
      <div class="outpost plate plate--riveted">
        <header class="outpost__head">
          ${art('bld_mast', '', 'camp')}
          <div><h2>${tr`Utpost`} <b class="num">${num(sim.depth)} m</b></h2>
          <p>${bossNext ? tr`${icon('skull')}${boss.name} väntar på ${num(boss.depth)} m.` : tr`Nästa utpost ligger på ${num(next)} m.`}</p></div>
          <div class="outpost__purse num">
            <span title="${tr`Kristaller`}">${icon('gem')}${num(rpg.gems)}</span>
            <span title="${tr`Nycklar`}">${icon('key')}${num(rpg.keys)}</span>
            <span class="outpost__hp" title="${tr`Hälsa`}">${icon('heart')}${Math.ceil(rpg.hp)}/${rpg.maxHp}${meter(rpg.hp / rpg.maxHp)}</span>
          </div>
        </header>
        <h3 class="section-title">${drafting ? tr`Välj en relik` : tr`Kaelens förråd`}<small>${drafting ? tr`Två av samma element ger setbonus` : tr`Betala med kristaller från dyket`}</small></h3>
        <div class="outpost__grid" id="outpost-shop-grid">${drafting ? rpg.pendingRelicChoices.map((r) => this.relic(r)).join('') : SHOP_ITEMS.map((i) => this.item(i.id)).join('')}</div>
        ${loadoutStrip(sim.mutations, !sim.isDailyRun && !sim.race, sim.time)}
        <footer class="outpost__foot">
          ${
            saveStore.data.runsPlayed >= 1
              ? `<button type="button" class="btn btn--risk" data-act="leave" data-arg="risk" data-nav="risk">${icon('hazard')}<span>${tr`Överladda sågtaket`}<small>${tr`+38 % fart, dubbelt guld`}</small></span></button>`
              : '<span></span>'
          }
          <button type="button" class="btn btn--go" data-act="leave" data-arg="safe" data-nav="leave">${icon('down')}<span>${tr`Öppna luckan`}</span></button>
        </footer>
      </div>
      ${hints(['nav', tr`Välj`], ['confirm', tr`Tryck`], ...(input.device === 'kb' ? [] : ([['leave', tr`Öppna luckan`]] as const)))}`;
  }

  private price(id: string): number {
    const { cost } = SHOP_ITEMS.find((i) => i.id === id)!;
    return id === 'draft' ? rpg.relicPrice(cost) : cost;
  }

  /** Why there is no relic to buy right now, or nothing. */
  private soldOut(): string {
    if (rpg.relics.length >= RELIC_ROOM) return tr`Vex kan inte bära fler än ${RELIC_ROOM} reliker`;
    return this.soldAt === Math.floor(this.host.sim.depth) && rpg.relicsBought > 0 ? tr`En relik per utpost. Nästa stopp har en ny.` : '';
  }

  private item(id: string): string {
    const item = SHOP_ITEMS.find((i) => i.id === id)!;
    const cost = this.price(id), sold = id === 'draft' ? this.soldOut() : '';
    const poor = rpg.gems < cost || !!sold;
    return `<button type="button" class="ware${poor ? ' is-poor' : ''}" data-act="buy" data-arg="${id}" data-nav="ware-${id}"${poor ? ' aria-disabled="true"' : ''}>
      <span class="ware__art">${art(SHOP_ART[id])}</span>
      <span class="ware__text"><b>${item.title} ${gradeLabel(item.id)}</b>${statList(sold ? [{ tone: 'neutral', text: sold }] : getShopStatLines(item))}</span>
      <span class="ware__price num">${icon('gem')}${cost}</span></button>`;
  }

  private relic(r: RelicDef): string {
    const tags = [...new Set(r.tags)];
    return `<button type="button" class="ware ware--relic" style="--accent:${r.color}" data-act="relic" data-arg="${r.id}" data-nav="relic-${r.id}">
      <span class="ware__art">${art(r.id)}</span>
      <span class="ware__text"><b>${!this.host.sim.isDailyRun && !this.host.sim.race && wildGoal()?.relic === r.id ? '<span class="wild-star">★ </span>' : ''}${r.name} ${gradeLabel(r.id)}</b><span class="ware__tags">${tags.map((t) => `<span class="chip">${tagArt(t)}${word(t)}</span>`).join('')}</span>${statList(getRelicStatLines(r))}</span></button>`;
  }

  act(act: string, arg: string): void {
    if (act === 'leave') this.exit(arg === 'risk');
    if (act === 'buy') this.buy(arg);
    if (act === 'relic') this.take(arg);
  }

  private buy(id: string): void {
    const cost = this.price(id), sold = id === 'draft' ? this.soldOut() : '';
    if (sold) return this.host.refuse(sold);
    if (rpg.gems < cost) {
      this.host.refuse(tr`Saknar ${cost - rpg.gems} kristaller`);
      return;
    }
    if (id === 'heal' && rpg.hp >= rpg.maxHp && slimeware.overheat <= 0) {
      this.host.refuse(tr`Vex är redan fullt läkt`);
      return;
    }
    rpg.gems -= cost;
    if (id === 'heal') {
      rpg.heal(HP.biogel);
      slimeware.overheat = 0;
    } else if (id === 'key') rpg.keys += 1;
    else {
      rpg.relicsBought++;
      this.soldAt = Math.floor(this.host.sim.depth);
      rpg.rollRelicDraftChoices(3);
    }
    sfx.playSkillUnlock();
    this.repaint();
    if (id === 'draft') this.host.nav.focusKey(this.startFocus());
    this.host.refreshHud();
  }

  private take(id: string): void {
    const def = RELIC_CATALOG.find((r) => r.id === id);
    const stats = def ? getRelicStatLines(def) : [];
    const picked = rpg.pickRelicFromDraft(id);
    if (!picked) return;
    this.repaint();
    this.host.refreshHud();
    this.host.celebrate({
      category: tr`Ny relik`,
      title: picked.name,
      subtitle: listed([...new Set(picked.tags)].map(word)),
      art: picked.id,
      accentColor: picked.color,
      tier: 'epic',
      stats,
    });
  }

  private exit(risk: boolean): void {
    coach.completeCurrent(false);
    this.host.sim.retractBridgeAndDrop(risk);
    this.host.closeRunScreen();
  }

  keys(): void {
    // The leave button has its own key, but Enter must still press whatever is in focus.
    if (input.device !== 'kb' && input.consumePress('retractBridge')) this.exit(false);
  }
}
