import type { GameSimulation } from '../game/GameSimulation';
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
  name: string;
  icon: IconName;
  color: string;
}

/** What the button does at a spot. */
function deedAt(s: Spot, caller: boolean): Deed {
  if (s.kind === 'person') return { verb: caller ? 'Prata' : 'Småprata', name: PEOPLE[s.who].name, icon: 'talk', color: PEOPLE[s.who].color };
  if (s.kind === 'lift') return { verb: 'Ta hissen', name: `Ner till ${num(liftStop()?.depth ?? 0)} m`, icon: 'down', color: '#7dffc6' };
  if (s.kind === 'board') return { verb: 'Läs', name: 'Anslagstavlan', icon: 'quest', color: '#ffd59a' };
  const b = buildingDef(s.id);
  if (!houseOpen(b.id)) return { verb: 'Låst', name: b.name, icon: 'lock', color: '#8da2ab' };
  const level = saveStore.getBuildingLevel(b.id);
  if (!level) return { verb: 'Bygg', name: b.name, icon: 'hammer', color: b.color };
  return { verb: b.room ? 'Gå in' : 'Titta', name: b.name, icon: b.icon, color: b.color };
}

/** What is on the screen at home: the purse, what to do next, and one button for whatever is close. */
export class HomeHud {
  private root = document.getElementById('home-hud')!;
  private ref: Record<string, HTMLElement> = {};
  private last: Record<string, string> = {};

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
  }

  show(on: boolean): void {
    document.documentElement.classList.toggle('at-home', on);
    this.last = {};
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
    this.ref.deed.hidden = !near;
    if (!near) return;
    const d = deedAt(near, near.kind === 'person' && near.who === h.caller);
    const price = near.kind === 'lift' ? liftStop()?.fare : near.kind === 'house' && d.verb === 'Bygg' ? buildingOffer(near.id).price?.gold : 0;
    const poor = !!price && saveStore.data.gold < price;
    const extra = near.kind === 'board' ? badge(storyRewards.countTotalUnclaimedRewards()) : price ? `<span class="home-deed__cost num${poor ? ' is-poor' : ''}">${icon('coin')}${num(price)}</span>` : '';
    this.ref.deed.style.setProperty('--accent', d.color);
    if (this.set('deed', `${input.device === 'touch' ? icon(d.icon) : key('interact')}<span><small>${d.verb}</small><b>${d.name}</b></span>${extra}`) && this.last.spot !== id) {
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
