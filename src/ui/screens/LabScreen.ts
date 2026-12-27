import { saveStore } from '../../rpg/SaveStore';
import { BUILDINGS } from '../../rpg/Settlement';
import { LivingRoom } from '../LivingRoom';
import { sfx } from '../../audio/AudioEngine';
import { tr } from '../../i18n';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { art } from '../Art';
import { badge, hints, key, wallet } from '../html';
import { icon } from '../Icons';
import { readyQuests } from '../Claims';
import { affordableCount, roomOpen } from '../LabEconomy';
import { LabTab, Screen, UiHost } from '../Screen';
import { coach } from '../TutorialCoach';
import { GeneticsView } from './lab/GeneticsView';
import { ArmoryView, RipperView } from './lab/ImplantViews';
import type { LabView } from './lab/LabView';
import { QuestsView } from './lab/QuestsView';
import { RewardsView } from './lab/RewardsView';
import { SpeciesView } from './lab/SpeciesView';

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
  { id: 'meta', label: tr`Genetik`, art: 'tab_genetics', ready: none, buy: () => affordableCount('meta') > 0 },
  { id: 'armory', label: tr`Vapen`, art: '', ready: none, buy: () => affordableCount('armory') > 0 },
  { id: 'ripper', label: 'Ripperdoc', art: 'tab_ripper', ready: none, buy: () => affordableCount('ripper') > 0 },
  { id: 'classes', label: tr`Arter`, art: 'bld_pods', ready: none, buy: () => affordableCount('classes') > 0 },
  { id: 'story', label: tr`Uppdrag`, art: 'tab_quests', ready: readyQuests, buy: no },
  { id: 'rewards', label: tr`Belöningar`, art: 'chest_gold', ready: () => storyRewards.countTotalUnclaimedRewards() - readyQuests(), buy: no },
];

const openTabs = (): readonly TabDef[] => TABS.filter((t) => roomOpen(t.id));

/** Inside the houses. Every house that stands is a tab, and the board outside is always there. */
export class LabScreen extends Screen {
  readonly opaque = true;
  private current: LabTab = 'story';
  private views: Record<LabTab, LabView>;
  /** The house around whatever is being bought. */
  private room = new LivingRoom({ blur: 1.1, dim: 0.62 });

  private furnish(): void {
    const house = BUILDINGS.find((b) => b.room === this.current)?.id;
    const level = house ? saveStore.getBuildingLevel(house) : 0;
    this.el.classList.toggle('has-room', level > 0);
    this.host.doll.glass = level > 0;
    if (!house || !level) return this.room.leave();
    this.el.prepend(this.room.el);
    this.room.enter(house, level);
  }

  constructor(host: UiHost) {
    super(host, 'lab-screen');
    new ResizeObserver(() => this.revealImplant()).observe(this.el);
    const refresh = () => this.repaint();
    this.views = {
      meta: new GeneticsView(host, refresh),
      armory: new ArmoryView(host, refresh),
      ripper: new RipperView(host, refresh),
      classes: new SpeciesView(host, refresh),
      story: new QuestsView(host, refresh),
      rewards: new RewardsView(host, refresh),
    };
  }

  /** Rotation changes the catalog from a vertical list to a horizontal shelf. */
  private revealImplant(): void {
    if (this.current!=='ripper') return;
    const selected=this.el.querySelector<HTMLElement>('#implant-list .row.is-on');
    if (!selected || !selected.offsetWidth) return;
    const card=selected.getBoundingClientRect();
    const list=selected.parentElement!.getBoundingClientRect();
    if (card.left<list.left || card.right>list.right || card.top<list.top || card.bottom>list.bottom) {
      selected.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
  }

  private get view(): LabView {
    return this.views[this.current];
  }

  /** Call before the screen opens, or while it is open to change room. */
  setTab(tab: LabTab): void {
    const open = this.el.classList.contains('show');
    if (open) {
      this.view.leave();
      coach.leaveMenu();
    }
    this.current = tab;
    this.view.enter();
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
    this.el.innerHTML = `
      <header class="lab-bar">
        <button type="button" class="btn btn--icon" data-act="back" data-nav="back" aria-label="${tr`Ut i byn`}">${icon('back')}</button>
        ${key('tabPrev')}
        <nav class="tabs" role="tablist" aria-label="${tr`Rum`}">
          ${openTabs().map((t) => {
            const on = t.id === this.current;
            const n = t.ready();
            return `<button type="button" class="tab${on ? ' is-on' : ''}" role="tab" aria-selected="${on}" data-act="tab" data-arg="${t.id}" data-nav="tab-${t.id}">
              <span class="tab__art">${art(t.art || slimeware.equipped.weapon)}${n ? badge(n) : t.buy() ? '<i class="tab__dot"></i>' : ''}</span><span class="tab__label">${t.label}</span></button>`;
          }).join('')}
        </nav>
        ${key('tabNext')}
        ${wallet()}
        <button type="button" class="btn btn--go lab-dive" data-act="dive" data-nav="dive">${icon('play')}<span>${tr`Dyk`}</span></button>
      </header>
      <main class="lab-view" id="lab-view" role="tabpanel">${this.view.html()}</main>
      ${hints(['nav', tr`Välj`], ['confirm', tr`Köp eller använd`], ['tabNext', tr`Nästa rum`], ['back', tr`Ut i byn`])}`;
    this.furnish();
    this.view.mounted(this.el.querySelector('#lab-view')!);
    this.el.querySelectorAll<HTMLElement>('[data-keep]').forEach((s) => {
      const at = kept.get(s.dataset.keep!);
      if (at) [s.scrollTop, s.scrollLeft] = at;
    });
    this.revealImplant();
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
    const tabs = openTabs();
    const i = tabs.findIndex((t) => t.id === this.current);
    sfx.playUiMove();
    this.setTab(tabs[(i + dir + tabs.length) % tabs.length].id);
  }

  back(): void {
    this.host.openHome();
  }

  update(dt: number): void {
    this.view.update(dt);
    this.room.step(dt);
  }

  leave(): void {
    this.room.leave();
    this.host.doll.glass = false;
    this.view.leave();
  }
}
