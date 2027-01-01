import { Beacon } from '../../game/Beacon';
import { assisted } from '../../game/Assistance';
import { wildGoal } from '../../rpg/Build';
import { gradeLabel } from '../html';
import { sfx } from '../../audio/AudioEngine';
import { outpostAfter, saveCheckpointSuspend } from '../../game/dive/Checkpoints';
import { listed, tr, word } from '../../i18n';
import { input } from '../../input/InputManager';
import { RELIC_ROOM, rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { RELIC_CATALOG, RelicDef, TAG_SET_BONUSES } from '../../rpg/catalog/Relics';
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
  private incoming = '';
  private outgoing = '';
  private relay?: Beacon;

  leave(): void {
    this.incoming = this.outgoing = '';
    this.relay = undefined;
  }

  back(): void {
    if (!this.relay && !this.incoming) return;
    this.leave();
    this.repaint();
    this.host.nav.focusKey(this.startFocus());
  }

  private canRepair(): boolean {
    const s = this.host.sim;
    return s.depth >= 1000 && !s.isDailyRun && !s.race && !s.fall && !s.school && rpg.beacon === 'idle';
  }

  private panel(): string {
    const relay = this.relay!;
    const { live } = relay.trace();
    const hint = assisted(this.host.sim) ? relay.hint : -1;
    return `<section class="relay"><h2>${tr`Kaelens nödsignal`}</h2>
      <p>${tr`Vrid ledningarna. Koppla blixten uppe till vänster till hjärtat nere till höger.`}</p>
      <div class="relay__board"><b>ϟ</b>${relay.tiles.map((mask, i) =>
        `<button type="button" class="wire ${live.has(i) ? 'lit' : ''} ${hint === i ? 'guide' : ''}" data-nav="wire-${i}" data-act="wire" data-arg="${i}" aria-label="${tr`Vrid ledning`} ${i+1}">
          <svg viewBox="0 0 64 64" aria-hidden="true"><path d="${['M32 32V0','M32 32H64','M32 32V64','M32 32H0'].filter((_, bit) => mask & (1 << bit)).join(' ')}"/><circle cx="32" cy="32" r="6"/></svg>
        </button>`).join('')}<b>♥</b></div>
      <p>${tr`Om ditt sista hjärta stannar kan jag väcka dig en gång. / Kaelen`}</p>
      <button class="btn" data-act="cancel" data-nav="cancel">${tr`Tillbaka`}</button></section>`;
  }

  private comparison(prize: RelicDef): string {
    const old = RELIC_CATALOG.find(r => r.id === this.outgoing);
    const changes = old ? TAG_SET_BONUSES.map(set => {
      const have = rpg.countTag(set.tag);
      const next = have + prize.tags.filter(t => t === set.tag).length - old.tags.filter(t => t === set.tag).length;
      const threshold = [4, 2].find(n => (have >= n) !== (next >= n));
      if (!threshold) return '';
      return `<li class="${next > have ? 'gain' : 'loss'}">${tagArt(set.tag)}<b>${next > have ? tr`Vinner` : tr`Förlorar`} · ${word(set.tag)} ${have} → ${next}</b> ${threshold === 4 ? set.tier4 : set.tier2}</li>`;
    }).join('') : '';
    return `<div class="exchange" aria-live="polite">
      <div class="exchange__in">${art(prize.id)}<span><small>${tr`Du får`}</small><b>${prize.name}</b></span></div>
      ${old ? `<div class="exchange__out">${art(old.id)}<span><small>${tr`Du lämnar`}</small><b>${old.name}</b></span></div>` : ''}
      ${changes ? `<ul>${changes}</ul>` : ''}
    </div>`;
  }

  private swap(): string {
    const prize = RELIC_CATALOG.find(r => r.id === this.incoming)!;
    return `<h3 class="section-title">${tr`Byt till ${prize.name}`} <small>${tr`Välj vad du lämnar. Tryck igen för att byta.`}</small></h3>
      ${this.comparison(prize)}
      <button class="btn" data-act="cancel" data-nav="cancel">${tr`Tillbaka`}</button>
      <div class="bag-swap scroll">${rpg.relics.map(id => {
        const old = RELIC_CATALOG.find(r => r.id === id)!;
        return `<button class="ware ${this.outgoing === id ? 'chosen' : ''}" data-act="swap" data-arg="${id}" data-nav="swap-${id}">
        ${art(id)}<span><b>${this.outgoing === id ? tr`Byt bort ${old.name}` : old.name}</b>${statList(getRelicStatLines(old, false))}</span></button>`;
      }).join('')}</div>`;
  }

  constructor(host: UiHost) {
    super(host, 'outpost-modal');
  }

  startFocus(): string {
    return rpg.pendingRelicChoices.length ? `relic-${rpg.pendingRelicChoices[0].id}` : 'leave';
  }

  paint(): void {
    const { sim } = this.host;
    if (this.incoming || this.relay) {
      this.el.innerHTML = `<div class="outpost plate plate--riveted">${this.relay ? this.panel() : this.swap()}</div>`;
      return;
    }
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
        <div class="dive-bag">
          ${art('tab_relics')}
          <div><b>${tr`Reliker`} <span class="num">${rpg.relics.length} / ${RELIC_ROOM}</span></b>
            <div class="dive-bag__slots" aria-hidden="true">${Array.from({ length: RELIC_ROOM }, (_, i) => {
              const def = RELIC_CATALOG.find(r => r.id === rpg.relics[i]);
              return def ? `<i style="--ink:${def.color}"></i>` : '<i></i>';
            }).join('')}</div>
          </div>
          <span>${tr`Relikerna försvinner när dyket tar slut.`}</span>
        </div>
        <h3 class="section-title">${drafting ? rpg.relics.length >= RELIC_ROOM ? tr`Byt relik` : tr`Välj en relik` : tr`Kaelens förråd`}<small>${drafting ? tr`Två av samma element ger setbonus` : tr`Betala med kristaller från dyket`}</small></h3>
        <div class="outpost__grid" id="outpost-shop-grid">${drafting ? rpg.pendingRelicChoices.map((r) => this.relic(r)).join('') : SHOP_ITEMS.map((i) => this.item(i.id)).join('')}</div>
        ${!drafting && this.canRepair() ? `<button class="btn btn--go" data-act="repair" data-nav="repair">ϟ ${tr`Kaelens nödsignal`} · ${tr`En andra chans`}</button>` : rpg.beacon === 'ready' ? `<b>♥ ${tr`Nödsignal laddad`}</b>` : ''}
        <footer class="outpost__foot">
          ${
            saveStore.data.runsPlayed >= 1
              ? `<button type="button" class="btn btn--risk" data-act="leave" data-arg="risk" data-nav="risk">${icon('hazard')}<span>${tr`Överladda sågtaket`}<small>${tr`+38 % fart, dubbelt guld`}</small></span></button>`
              : '<span></span>'
          }
          <button type="button" class="btn btn--go" data-act="leave" data-arg="safe" data-nav="leave">${icon('down')}<span>${tr`Öppna luckan`}</span></button>
        </footer>
        ${loadoutStrip(sim.mutations, !sim.isDailyRun && !sim.race, sim.time)}
      </div>
      ${hints(['nav', tr`Välj`], ['confirm', tr`Tryck`], ...(input.device === 'kb' ? [] : ([['leave', tr`Öppna luckan`]] as const)))}`;
  }

  private price(id: string): number {
    const { cost } = SHOP_ITEMS.find((i) => i.id === id)!;
    return id === 'draft' ? rpg.relics.length >= RELIC_ROOM ? 0 : rpg.relicPrice(cost) : cost;
  }

  /** Why there is no relic to buy right now, or nothing. */
  private soldOut(): string {
    return rpg.lastDraftDepth === Math.floor(this.host.sim.depth) ? tr`En relik per utpost. Nästa stopp har en ny.` : '';
  }

  private item(id: string): string {
    const item = SHOP_ITEMS.find((i) => i.id === id)!;
    const cost = this.price(id), sold = id === 'draft' ? this.soldOut() : '';
    const poor = rpg.gems < cost || !!sold;
    return `<button type="button" class="ware${poor ? ' is-poor' : ''}" data-act="buy" data-arg="${id}" data-nav="ware-${id}"${poor ? ' aria-disabled="true"' : ''}>
      <span class="ware__art">${art(SHOP_ART[id])}</span>
      <span class="ware__text"><b>${id === 'draft' && rpg.relics.length >= RELIC_ROOM ? tr`Byt relik` : item.title} ${gradeLabel(item.id)}</b>${statList(sold ? [{ tone: 'neutral', text: sold }] : getShopStatLines(item))}</span>
      <span class="ware__price num">${icon('gem')}${cost}</span></button>`;
  }

  private relic(r: RelicDef): string {
    const tags = [...new Set(r.tags)];
    return `<button type="button" class="ware ware--relic" style="--accent:${r.color}" data-act="relic" data-arg="${r.id}" data-nav="relic-${r.id}">
      <span class="ware__art">${art(r.id)}</span>
      <span class="ware__text"><b>${!this.host.sim.isDailyRun && !this.host.sim.race && wildGoal()?.relic === r.id ? '<span class="wild-star">★ </span>' : ''}${r.name} ${gradeLabel(r.id)}</b><span class="ware__tags">${tags.map((t) => `<span class="chip">${tagArt(t)}${word(t)}</span>`).join('')}</span>${statList(getRelicStatLines(r, rpg.relics.length < RELIC_ROOM))}</span></button>`;
  }

  act(act: string, arg: string): void {
    if (act === 'cancel') return this.back();
    if (this.relay) {
      if (act !== 'wire' || !this.canRepair()) return;
      this.relay.turn(Number(arg));
      if (!this.relay.trace().done) {
        sfx.playUiMove();
        this.repaint();
        this.host.nav.focusKey(`wire-${arg}`);
        return;
      }
      rpg.beacon = 'ready';
      saveCheckpointSuspend(this.host.sim);
      saveStore.data.fieldSignal = true;
      saveStore.saveSoon();
      this.back();
      this.host.refreshHud();
      this.host.celebrate({category: tr`En andra chans`, title: tr`Nödsignal laddad`,
        subtitle: tr`Om ditt sista hjärta stannar kan jag väcka dig en gång. / Kaelen`,
        art: 'cur_life', accentColor: '#62ffbd', tier: 'epic', stats: []});
      return;
    }
    if (this.incoming) {
      if (act !== 'swap' || !rpg.hasRelic(arg)) return;
      if (this.outgoing === arg) return this.take(this.incoming, arg);
      this.outgoing = arg;
      this.repaint();
      this.host.nav.focusKey(`swap-${arg}`);
      return;
    }
    if (act === 'repair' && this.canRepair() && !rpg.pendingRelicChoices.length) {
      this.relay = new Beacon(Math.floor(this.host.sim.depth / 100) + this.host.sim.nextBossRosterIdx);
      this.repaint();
      this.host.nav.focusKey('wire-0');
      return;
    }
    if (act === 'leave') this.exit(arg === 'risk');
    if (act === 'buy') this.buy(arg);
    if (act === 'relic') this.take(arg);
  }

  private buy(id: string): void {
    if (rpg.pendingRelicChoices.length) return;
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
    if (id === 'draft' && !rpg.rollRelicDraftChoices(3, true).length) return this.host.refuse(tr`Inga fler reliker här`);
    rpg.gems -= cost;
    if (id === 'heal') {
      rpg.heal(HP.biogel);
      slimeware.overheat = 0;
    } else if (id === 'key') rpg.keys += 1;
    else {
      if (cost) rpg.relicsBought++;
      rpg.lastDraftDepth = Math.floor(this.host.sim.depth);
    }
    saveCheckpointSuspend(this.host.sim);
    sfx.playSkillUnlock();
    this.repaint();
    if (id === 'draft') this.host.nav.focusKey(this.startFocus());
    this.host.refreshHud();
  }

  private take(id: string, outgoing?: string): void {
    if (!rpg.pendingRelicChoices.some(r => r.id === id)) return;
    if (!outgoing && rpg.relics.length >= RELIC_ROOM) {
      this.incoming = id;
      this.repaint();
      this.host.nav.focusKey(`swap-${rpg.relics[0]}`);
      return;
    }
    const def = RELIC_CATALOG.find((r) => r.id === id);
    const stats = def ? getRelicStatLines(def, !outgoing) : [];
    const picked = rpg.pickRelicFromDraft(id, outgoing);
    if (!picked) return;
    saveCheckpointSuspend(this.host.sim);
    this.leave();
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
    if (this.relay || this.incoming) return;
    if (rpg.pendingRelicChoices.length && rpg.relics.length < RELIC_ROOM) return this.host.refuse(tr`Välj en relik`);
    rpg.pendingRelicChoices = [];
    saveCheckpointSuspend(this.host.sim);
    coach.completeCurrent(false);
    this.host.sim.retractBridgeAndDrop(risk);
    this.host.closeRunScreen();
  }

  keys(): void {
    // The leave button has its own key, but Enter must still press whatever is in focus.
    if (input.device !== 'kb' && input.consumePress('retractBridge')) this.exit(false);
  }
}
