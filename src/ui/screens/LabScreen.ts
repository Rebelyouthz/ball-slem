import { sfx } from '../../audio/AudioEngine';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { art } from '../Art';
import { badge, hints, key, wallet } from '../html';
import { icon } from '../Icons';
import { affordableCount } from '../LabEconomy';
import { LabTab, Screen, UiHost } from '../Screen';
import { coach } from '../TutorialCoach';
import { BaseView } from './lab/BaseView';
import { GeneticsView } from './lab/GeneticsView';
import { ArmoryView, RipperView } from './lab/ImplantViews';
import type { LabView } from './lab/LabView';
import { QuestsView } from './lab/QuestsView';
import { RewardsView } from './lab/RewardsView';
import { SpeciesView } from './lab/SpeciesView';
import { readyQuests } from './TitleScreen';

interface TabDef {
  id: LabTab;
  label: string;
  art: string;
  /** Rewards to pick up are shown as a number, things to buy only as a dot. */
  ready: () => number;
  buy: () => boolean;
}

const none = () => 0;
const no = () => false;
const TABS: readonly TabDef[] = [
  { id: 'base', label: 'Basen', art: 'tab_base', ready: none, buy: () => affordableCount('base') > 0 },
  { id: 'meta', label: 'Genetik', art: 'tab_genetics', ready: none, buy: () => affordableCount('meta') > 0 },
  { id: 'armory', label: 'Vapen', art: '', ready: none, buy: () => affordableCount('armory') > 0 },
  { id: 'ripper', label: 'Ripperdoc', art: 'tab_ripper', ready: none, buy: () => affordableCount('ripper') > 0 },
  { id: 'classes', label: 'Arter', art: 'bld_pods', ready: none, buy: () => affordableCount('classes') > 0 },
  { id: 'story', label: 'Uppdrag', art: 'tab_quests', ready: readyQuests, buy: no },
  { id: 'rewards', label: 'Belöningar', art: 'chest_gold', ready: () => storyRewards.countTotalUnclaimedRewards() - readyQuests(), buy: no },
];

/** The base between dives. Seven rooms behind one row of tabs. */
export class LabScreen extends Screen {
  readonly opaque = true;
  private current: LabTab = 'base';
  private views: Record<LabTab, LabView>;

  constructor(host: UiHost) {
    super(host, 'lab-screen');
    const refresh = () => this.repaint();
    this.views = {
      base: new BaseView(host, refresh),
      meta: new GeneticsView(host, refresh),
      armory: new ArmoryView(host, refresh),
      ripper: new RipperView(host, refresh),
      classes: new SpeciesView(host, refresh),
      story: new QuestsView(host, refresh),
      rewards: new RewardsView(host, refresh),
    };
  }

  private get view(): LabView {
    return this.views[this.current];
  }

  /** Call before the screen opens, or while it is open to change room. */
  setTab(tab: LabTab): void {
    const open = this.el.classList.contains('show');
    if (open) this.view.leave();
    this.current = tab;
    this.view.enter();
    this.host.showSurface(this.view.seeThrough);
    if (!open) return;
    this.paint();
    this.host.nav.enter(this.el, this.startFocus());
    this.coachFor(tab);
  }

  coachFor(tab: LabTab = this.current): void {
    if (tab === 'meta') coach.tryTrigger('tut_lab_meta_gold');
    if (tab === 'ripper') coach.tryTrigger('tut_lab_ripper_tab');
  }

  startFocus(): string {
    return this.view.startFocus() ?? `tab-${this.current}`;
  }

  paint(): void {
    const kept = new Map<string, [number, number]>();
    this.el.querySelectorAll<HTMLElement>('[data-keep]').forEach((s) => kept.set(s.dataset.keep!, [s.scrollTop, s.scrollLeft]));
    this.el.dataset.tab = this.current;
    this.el.classList.toggle('is-open-air', this.view.seeThrough);
    this.el.innerHTML = `
      <header class="lab-bar">
        <button type="button" class="btn btn--icon" data-act="back" data-nav="back" aria-label="Till startskärmen">${icon('back')}</button>
        ${key('tabPrev')}
        <nav class="tabs" role="tablist" aria-label="Rum">
          ${TABS.map((t) => {
            const on = t.id === this.current;
            const n = t.ready();
            return `<button type="button" class="tab${on ? ' is-on' : ''}" role="tab" aria-selected="${on}" data-act="tab" data-arg="${t.id}" data-nav="tab-${t.id}">
              <span class="tab__art">${art(t.art || slimeware.equipped.weapon)}${n ? badge(n) : t.buy() ? '<i class="tab__dot"></i>' : ''}</span><span class="tab__label">${t.label}</span></button>`;
          }).join('')}
        </nav>
        ${key('tabNext')}
        ${wallet()}
        <button type="button" class="btn btn--go lab-dive" data-act="dive" data-nav="dive">${icon('play')}<span>Dyk</span></button>
      </header>
      <main class="lab-view" id="lab-view" role="tabpanel">${this.view.html()}</main>
      ${hints(['nav', 'Välj'], ['confirm', 'Köp eller använd'], ['tabNext', 'Nästa rum'], ['back', 'Startskärmen'])}`;
    this.view.mounted(this.el.querySelector('#lab-view')!);
    this.el.querySelectorAll<HTMLElement>('[data-keep]').forEach((s) => {
      const at = kept.get(s.dataset.keep!);
      if (at) [s.scrollTop, s.scrollLeft] = at;
    });
  }

  act(act: string, arg: string, el: HTMLElement): void {
    if (act === 'back') this.back();
    else if (act === 'dive') this.host.startRun(false);
    else if (act === 'tab') {
      if (arg === this.current) return;
      sfx.playUiMove();
      this.setTab(arg as LabTab);
    } else this.view.act(act, arg, el);
  }

  focus(el: HTMLElement, viaPointer: boolean): void {
    this.view.focus(el, viaPointer);
  }

  tab(dir: 1 | -1): void {
    const i = TABS.findIndex((t) => t.id === this.current);
    sfx.playUiMove();
    this.setTab(TABS[(i + dir + TABS.length) % TABS.length].id);
  }

  back(): void {
    this.host.openTitle();
  }

  update(dt: number): void {
    this.view.update(dt);
  }

  leave(): void {
    this.view.leave();
  }
}
