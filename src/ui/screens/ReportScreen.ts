import { sfx } from '../../audio/AudioEngine';
import { BUILDINGS } from '../../rpg/Settlement';
import { talkWaiting } from '../../rpg/Story';
import { buildingOffer } from '../LabEconomy';
import { achievements } from '../../platform/Achievements';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { art } from '../Art';
import { hints, num } from '../html';
import { icon } from '../Icons';
import { enemyPortrait, vexPortrait } from '../Portraits';
import { Screen, UiHost } from '../Screen';
import { coach } from '../TutorialCoach';
import { loadoutStrip } from './loadout';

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
            : `Rekordet är ${num(saveStore.data.bestDepth)} m. Allt du hittat följde med hem.`;

    const notes: string[] = [];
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
        ${notes.length ? `<ul class="report__notes">${notes.map((n) => `<li>${n}</li>`).join('')}</ul>` : ''}
        ${loadoutStrip()}
        <footer class="report__foot">${this.buttons()}</footer>
      </div>
      ${hints(['nav', 'Välj'], ['confirm', 'Tryck'], ...(kind === 'pause' ? ([['pause', 'Fortsätt']] as const) : []))}`;

    this.counters = [...this.el.querySelectorAll<HTMLElement>('[data-count]')].map((el) => ({ el, to: Number(el.dataset.count), from: -1 }));
    if (this.countT < 1) this.count(0);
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
    if (this.countT >= 1) coach.tryTrigger('tut_gameover_to_lab');
  }
}
