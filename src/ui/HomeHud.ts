import type { GameSimulation } from '../game/GameSimulation';
import { H, W } from '../core/Constants';
import { signUp } from '../game/home/Guide';
import type { Spot } from '../game/home/Home';
import { input } from '../input/InputManager';
import { saveStore } from '../rpg/SaveStore';
import { liftStop } from '../rpg/Lift';
import { buildingDef } from '../rpg/Settlement';
import { PEOPLE } from '../rpg/catalog/Story';
import { houseOpen, storyStep } from '../rpg/Story';
import { storyRewards } from '../rpg/StoryAndRewards';
import { art } from './Art';
import { badge, key, num } from './html';
import { icon, IconName } from './Icons';
import { buildingOffer } from './LabEconomy';

interface Deed {
  verb: string;
  /** The same after "Tryck för att". */
  tap: string;
  name: string;
  icon: IconName;
  color: string;
}

/** What the button does at a spot. */
function deedAt(s: Spot, caller: boolean): Deed {
  if (s.kind === 'person') return { verb: caller ? 'Prata' : 'Småprata', tap: 'prata', name: PEOPLE[s.who].name, icon: 'talk', color: PEOPLE[s.who].color };
  if (s.kind === 'lift') return { verb: 'Ta hissen', tap: 'åka hiss', name: `Ner till ${num(liftStop()?.depth ?? 0)} m`, icon: 'down', color: '#7dffc6' };
  if (s.kind === 'board') return { verb: 'Läs', tap: 'läsa', name: 'Anslagstavlan', icon: 'quest', color: '#ffd59a' };
  const b = buildingDef(s.id);
  if (!houseOpen(b.id)) return { verb: 'Låst', tap: 'titta', name: b.name, icon: 'lock', color: '#8da2ab' };
  const level = saveStore.getBuildingLevel(b.id);
  if (!level) return { verb: 'Bygg', tap: 'bygga', name: b.name, icon: 'hammer', color: b.color };
  return { verb: b.room ? 'Gå in' : 'Titta', tap: b.room ? 'gå in' : 'titta', name: b.name, icon: b.icon, color: b.color };
}

/** What is on the screen at home: the purse, what to do next, and one button for whatever is close. */
export class HomeHud {
  private root = document.getElementById('home-hud')!;
  private ref: Record<string, HTMLElement> = {};
  private last: Record<string, string> = {};
  /** The stage on the screen, measured from the corner of this layer, and half the button's width. */
  private stage = { x: 0, y: 0, w: 0, h: 0 };
  private half = 0;
  private box = { w: 0, h: 0 };

  constructor(private sim: GameSimulation) {
    this.root.innerHTML = `
      <section class="home-goal"><span data-ref="goalIcon"></span><p><small data-ref="goalHead"></small><b data-ref="goal"></b></p></section>
      <section class="home-purse">
        <span title="Guld">${art('cur_gold')}<b class="num" data-ref="gold"></b></span>
        <span title="Kärnskärvor">${art('cur_shards')}<b class="num" data-ref="shards"></b></span>
        <button type="button" class="hud-pause" data-act="menu" aria-label="Till startskärmen">${art('btn_pause')}</button>
      </section>
      <button type="button" class="home-deed" data-act="use" data-ref="deed" hidden></button>`;
    this.root.querySelectorAll<HTMLElement>('[data-ref]').forEach((el) => (this.ref[el.dataset.ref!] = el));
    input.onDeviceChange(() => (this.last = {}));
    const watch = new ResizeObserver(() => this.measure());
    for (const el of [this.root, this.ref.deed]) watch.observe(el);
  }

  show(on: boolean): void {
    document.documentElement.classList.toggle('at-home', on);
    this.last = {};
  }

  private measure(): void {
    const canvas = document.getElementById('gameCanvas')!.getBoundingClientRect();
    const own = this.root.getBoundingClientRect();
    this.stage = { x: canvas.left - own.left, y: canvas.top - own.top, w: canvas.width, h: canvas.height };
    this.half = this.ref.deed.offsetWidth / 2;
    this.box = { w: own.width, h: this.ref.deed.offsetHeight };
  }

  /** Hangs the button where the sign was, over the thing it is about, but always whole on the screen. */
  private hang(s: Spot): void {
    const h = this.sim.home!;
    const { stage, half, box } = this;
    const x = stage.x + ((h.left + s.x) / W) * stage.w;
    const y = stage.y + ((h.floor - signUp(s, h.caller)) / H) * stage.h;
    const edge = half + 8;
    const at = Math.max(edge, Math.min(box.w - edge, x));
    const { style } = this.ref.deed;
    style.translate = `calc(${at.toFixed(1)}px - 50%) calc(${Math.max(y, stage.y + box.h + 12).toFixed(1)}px - 100%)`;
    style.setProperty('--tip', `${Math.max(-half + 18, Math.min(half - 18, x - at)).toFixed(1)}px`);
  }

  private set(name: string, html: string): boolean {
    if (this.last[name] === html) return false;
    this.last[name] = html;
    this.ref[name].innerHTML = html;
    return true;
  }

  update(): void {
    const h = this.sim.home;
    if (!h) return;
    this.set('gold', num(saveStore.data.gold));
    this.set('shards', num(saveStore.data.coreShards));
    this.goal();

    const near = h.near;
    const id = near ? `${near.kind}${near.kind === 'house' ? near.id : near.kind === 'person' ? near.who : ''}` : '';
    // Whoever is talking has a bubble over the head already.
    this.ref.deed.hidden = !near || (near.kind === 'person' && h.say?.who === near.who);
    if (!near) {
      this.last.spot = '';
      return;
    }
    const d = deedAt(near, near.kind === 'person' && near.who === h.caller);
    const price = near.kind === 'lift' ? liftStop()?.fare : near.kind === 'house' && d.verb === 'Bygg' ? buildingOffer(near.id).price?.gold : 0;
    const poor = !!price && saveStore.data.gold < price;
    const extra = near.kind === 'board' ? badge(storyRewards.countTotalUnclaimedRewards()) : price ? `<span class="home-deed__cost num${poor ? ' is-poor' : ''}">${icon('coin')}${num(price)}</span>` : '';
    this.ref.deed.style.setProperty('--accent', d.color);
    const touch = input.device === 'touch';
    this.set('deed', `${touch ? icon(d.icon) : key('interact')}<span><small>${touch ? `Tryck för att ${d.tap}` : d.verb}</small><b>${d.name}</b></span>${extra}${touch ? `<i class="home-deed__tap">${icon('touch')}</i>` : ''}`);
    this.hang(near);
    if (this.last.spot !== id) {
      this.last.spot = id;
      this.ref.deed.classList.remove('is-new');
      void this.ref.deed.offsetWidth;
      this.ref.deed.classList.add('is-new');
    }
  }

  private goal(): void {
    const { caller } = this.sim.home!;
    const step = storyStep();
    if (caller) {
      this.set('goalHead', 'Någon vill prata');
      this.set('goal', `Gå till ${PEOPLE[caller].name}`);
      this.set('goalIcon', icon('talk'));
      return;
    }
    this.set('goalHead', step ? step.title : 'Randen är räddad');
    this.set('goal', step ? step.goal : 'Hur djupt går schaktet?');
    this.set('goalIcon', art(step?.door ? step.door.item : step ? 'record' : 'medal_gold', '', 'skull'));
  }
}
