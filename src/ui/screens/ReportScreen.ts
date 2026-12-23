import { sfx } from '../../audio/AudioEngine';
import { Target, targetsBelow } from '../../game/dive/Targets';
import { BUILDINGS } from '../../rpg/Settlement';
import { talkWaiting } from '../../rpg/Story';
import { buildingOffer } from '../LabEconomy';
import { artUrl } from '../../assets/artFiles';
import { TARGET_ART } from '../Hud';
import { achievements } from '../../platform/Achievements';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { art } from '../Art';
import { hints, num } from '../html';
import { icon } from '../Icons';
import { bossPortrait, enemyPortrait, vexPortrait } from '../Portraits';
import { Screen, UiHost } from '../Screen';
import { loadoutStrip } from './loadout';

/** Things on the map of the shaft, besides this dive. */
const ON_MAP = 5;

export type ReportKind = 'pause' | 'gameover' | 'victory';

/** Pause, the report after a dive, and the victory: the same facts with different ways on. */
export class ReportScreen extends Screen {
  private kind: ReportKind = 'pause';
  private counters: { el: HTMLElement; to: number; from: number }[] = [];
  private countT = 1;

  constructor(host: UiHost, private actions: { resume(): void; endless(): void; home(): void; restart(): void }) {
    super(host, 'gameover-modal');
  }

  prepare(kind: ReportKind): void {
    this.kind = kind;
    this.countT = kind === 'pause' ? 1 : 0;
  }

  startFocus(): string {
    return this.kind === 'pause' ? 'resume' : this.kind === 'victory' ? 'endless' : 'home';
  }

  paint(): void {
    const { sim } = this.host;
    const { kind } = this;
    const depth = Math.floor(sim.depth);
    const before = sim.prevBestDepthAtRunStart;
    const record = kind !== 'pause' && depth > before && depth > 5;
    const waiting = storyRewards.countTotalUnclaimedRewards();
    const title = kind === 'pause' ? 'Paus' : kind === 'victory' ? 'Overseer-9 är krossad' : record ? 'Nytt djuprekord' : 'Dyket är över';
    const lead =
      kind === 'pause'
        ? `${storyRewards.getDifficulty().name}, nivå ${rpg.level}`
        : kind === 'victory'
          ? 'Du tog dig hela vägen ner. Allt du hittat är säkrat.'
          : record
            ? before > 0
              ? `${num(depth - before)} m djupare än förut.`
              : 'Nu finns det en siffra att slå.'
            : `Rekordet är ${num(saveStore.data.bestDepth)} m.`;

    const notes: string[] = [];
    const end = kind === 'pause' ? null : sim.ending;
    if (end?.grew) notes.push(`${art('gw_core')}<span><b>Något växer i tanken.</b> Välj vad du behåller.</span>`);
    else if (end?.short) notes.push(`${art('gw_core')}<span><b>${num(end.short)} m till</b> hade räckt för att tanken skulle växa.</span>`);
    if (end?.left) notes.push(`${art('st_remains')}<span><b>${num(end.left)} guld</b> ligger kvar i klumpen på ${num(saveStore.data.remains?.depth ?? depth)} m. Hämta det nästa gång.</span>`);
    if (kind !== 'pause' && talkWaiting()) notes.push(`${art('npc_kaelen')}<span><b>Någon hemma</b> har något att berätta.</span>`);
    else if (kind !== 'pause' && BUILDINGS.some((b) => buildingOffer(b.id).price && buildingOffer(b.id).affordable)) notes.push(`${art('tab_base')}<span>Guldet räcker till att <b>bygga hemma i Randen</b>.</span>`);
    if (kind !== 'pause' && waiting) notes.push(`${art('chest_gold')}<span><b>${waiting} ${waiting === 1 ? 'belöning' : 'belöningar'}</b> väntar vid anslagstavlan.</span>`);
    for (const name of rpg.runBlueprintsFound) notes.push(`${art('blueprint')}<span>Ny ritning: <b>${name}</b></span>`);
    for (const c of rpg.runContractsDone) notes.push(`${art('contract')}<span>Kontrakt klart: <b>${c.title}</b></span>`);

    this.el.innerHTML = `
      <div class="report plate plate--riveted report--${kind}${record ? ' is-record' : ''}">
        <header class="report__head">
          <span class="report__medal">${kind === 'pause' ? `<img class="art" src="${vexPortrait()}" alt="">` : art(kind === 'victory' ? 'medal_gold' : record ? 'record' : 'medal_bronze', '', 'trophy')}</span>
          <div><h2>${title}</h2><p>${lead}</p></div>
          <p class="report__depth num"><b data-count="${depth}">${num(depth)}</b> m</p>
        </header>
        <dl class="report__stats num">
          ${this.stat(art('cur_gold'), 'Guld', rpg.runGoldEarned, '+')}
          ${this.stat(art('cur_shards'), 'Kärnskärvor', sim.runShardsEarned, '+')}
          ${this.stat(art('chest_wood'), 'Kistor', rpg.runChestsOpened)}
          ${this.stat(`<img class="art" src="${enemyPortrait('bat')}" alt="">`, 'Besegrade', sim.kills)}
        </dl>
        ${this.map(depth, record)}
        ${notes.length ? `<ul class="report__notes">${notes.map((n) => `<li>${n}</li>`).join('')}</ul>` : ''}
        ${loadoutStrip()}
        <footer class="report__foot">${this.buttons()}</footer>
      </div>
      ${hints(['nav', 'Välj'], ['confirm', 'Tryck'], ...(kind === 'pause' ? ([['pause', 'Fortsätt']] as const) : []))}`;

    this.counters = [...this.el.querySelectorAll<HTMLElement>('[data-count]')].map((el) => ({ el, to: Number(el.dataset.count), from: -1 }));
    if (this.countT < 1) this.count(0);
  }

  /** The shaft lying down: how far this dive went, and what waits just below. */
  private map(depth: number, record: boolean): string {
    const { sim } = this.host;
    const shown: (Target | null)[] = targetsBelow(sim, depth).slice(0, ON_MAP);
    if (!shown.length) return '';
    const last = shown[shown.length - 1]!.at;
    // The way down so far gets a third, whatever its length. What is left gets the rest.
    const at = (m: number) => (m <= depth ? (m / Math.max(1, depth)) * 34 : 34 + ((m - depth) / Math.max(1, last - depth)) * 60);
    const points = shown.map((t) => ({ t: t!, x: at(t!.at) }));
    // Two that are close to each other must not lie on top of each other.
    for (let i = 0; i < points.length; i++) points[i].x = Math.max(points[i].x, (i ? points[i - 1].x : 34) + 12);
    const over = Math.max(1, points[points.length - 1].x / 95);
    const next = shown[0]!;
    const old = !record && sim.prevBestDepthAtRunStart > 0;
    return `<section class="track" style="--here:${(34 / over).toFixed(1)}%">
      <p class="track__next"><b class="num">${num(Math.max(1, Math.ceil(next.at - depth)))} m</b> till ${next.kind === 'lump' ? 'din klump' : next.kind === 'record' ? 'ditt rekord' : next.name}</p>
      <div class="track__shaft">
        <i class="track__done"></i>
        <span class="track__pin track__pin--vex" style="left:${(34 / over).toFixed(1)}%"><img src="${vexPortrait()}" alt=""><b class="num">${num(depth)} m</b></span>
        ${points.map((p, i) => `<span class="track__pin${i ? '' : ' is-next'}" data-kind="${p.t.kind}" style="left:${(p.x / over).toFixed(1)}%;--i:${i}"><img src="${this.pin(p.t)}" alt="${p.t.name}"><b class="num">${num(Math.round(p.t.at))} m</b></span>`).join('')}
        ${old && sim.prevBestDepthAtRunStart <= depth ? `<i class="track__old" style="left:${(at(sim.prevBestDepthAtRunStart) / over).toFixed(1)}%"></i>` : ''}
      </div>
    </section>`;
  }

  private pin(t: Target): string {
    return t.kind === 'boss' ? bossPortrait(t.tier) : artUrl(TARGET_ART[t.kind]);
  }

  private stat(picture: string, label: string, value: number, sign = ''): string {
    return `<div>${picture}<dt>${label}</dt><dd>${sign}<span data-count="${value}">${num(value)}</span></dd></div>`;
  }

  private buttons(): string {
    const b = (act: string, cls: string, label: string, ico: Parameters<typeof icon>[0], id = '') =>
      `<button type="button" class="btn ${cls}"${id ? ` id="${id}"` : ''} data-act="${act}" data-nav="${act}">${icon(ico)}<span>${label}</span></button>`;
    if (this.kind === 'pause') {
      return `${b('settings', '', 'Inställningar', 'settings')}${b('restart', '', 'Börja om', 'reroll')}${b('title', '', 'Åk hem', 'home')}${b('resume', 'btn--go', 'Fortsätt', 'play')}`;
    }
    if (this.kind === 'victory') return `${b('home', '', 'Hem', 'home', 'btn-go-lab')}${b('endless', 'btn--go', 'Fortsätt neråt', 'down')}`;
    return `${b('restart', '', 'Dyk igen', 'reroll')}${b('home', 'btn--go', 'Hem till Randen', 'home', 'btn-go-lab')}`;
  }

  act(act: string): void {
    if (act === 'settings') this.host.openSettings();
    else if (act === 'restart') this.actions.restart();
    else if (act === 'resume') this.actions.resume();
    else if (act === 'endless') this.actions.endless();
    else if (act === 'home') this.actions.home();
    else if (act === 'title') {
      const saved = achievements.loadSuspendedRun();
      this.host.sim.abandonRun();
      this.host.toasts.push({
        title: 'Dyket avslutades',
        body: saved ? `Du kan fortsätta från utposten på ${num(saved.depth)} m.` : 'Guld och skärvor är sparade.',
        art: 'tab_base',
      });
      this.host.openHome();
    }
  }

  back(): void {
    if (this.kind === 'pause') this.actions.resume();
  }

  /** Numbers roll up once when the report opens. */
  private count(t: number): void {
    const e = 1 - (1 - t) ** 3;
    for (const c of this.counters) {
      const v = Math.round(c.to * e);
      if (v === c.from) continue;
      c.from = v;
      c.el.textContent = num(v);
    }
  }

  update(dt: number): void {
    if (this.countT >= 1) return;
    const before = Math.floor(this.countT * 12);
    this.countT = Math.min(1, this.countT + dt / 0.9);
    this.count(this.countT);
    if (Math.floor(this.countT * 12) !== before) sfx.playSkillTick(this.countT);
  }
}
