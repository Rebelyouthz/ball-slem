import { nightShift, welcomed } from '../rpg/NightShift';
import { workerPicture } from './NightBook';
import { HOUSES } from '../game/home/Layout';
import { targets } from '../game/home/Festival';
import { deliveries } from '../game/side/Freight';
import { paidPercent, progress, SEALED, CONNECTED } from '../game/home/Construction';
import type { GameSimulation } from '../game/GameSimulation';
import { signUp } from '../game/home/Guide';
import type { Spot } from '../game/home/Home';
import { tr } from '../i18n';
import { input } from '../input/InputManager';
import { growthOffer } from '../rpg/Growth';
import { saveStore } from '../rpg/SaveStore';
import { liftStop } from '../rpg/Lift';
import { packable, packedNow, packRoom } from '../rpg/Pack';
import { buildingDef } from '../rpg/Settlement';
import { PEOPLE } from '../rpg/catalog/Story';
import { houseOpen, storyHouse, storyStep } from '../rpg/Story';
import { storyRewards } from '../rpg/StoryAndRewards';
import { art } from './Art';
import type { Deed, DeedButton } from './DeedButton';
import { badge, num } from './html';
import { icon } from './Icons';
import { buildingOffer } from './LabEconomy';

/** What the button does at a spot. */
function deedAt(s: Spot, caller: boolean): Deed {
  if (s.kind === 'person') return { verb: caller ? tr`Prata` : tr`Småprata`, tap: tr`prata`, name: PEOPLE[s.who].name, icon: 'talk', color: PEOPLE[s.who].color };
  if (s.kind === 'lift') return { verb: tr`Ta hissen`, tap: tr`åka hiss`, name: tr`Ner till ${num(liftStop()?.depth ?? 0)} m`, icon: 'down', color: '#7dffc6' };
  if (s.kind === 'board') return { verb: tr`Läs`, tap: tr`läsa`, name: tr`Anslagstavlan`, icon: 'quest', color: '#ffd59a', extra: badge(storyRewards.countTotalUnclaimedRewards()) };
  if (s.kind === 'daily') return { verb: tr`Öppna`, tap: tr`öppna`, name: tr`Kista, dag ${storyRewards.nextLoginDay()?.day ?? 1} av 7`, icon: 'calendar', color: '#ffcb52' };
  if (s.kind === 'crate') return { verb: tr`Packa`, tap: tr`packa`, name: tr`Packlådan`, icon: 'down', color: '#7dffc6', extra: badge(Math.max(0, Math.min(packRoom(), packable().length) - packedNow().length)) };
  const b = buildingDef(s.id);
  if (!houseOpen(b.id)) return { verb: tr`Låst`, tap: tr`titta`, name: b.name, icon: 'lock', color: '#8da2ab' };
  const level = saveStore.getBuildingLevel(b.id);
  if (!level) return { verb: tr`Bygg`, tap: tr`bygga`, name: b.name, icon: 'hammer', color: b.color };
  return { verb: b.room ? tr`Gå in` : tr`Titta`, tap: b.room ? tr`gå in` : tr`titta`, name: b.name, icon: b.icon, color: b.color };
}

const priceOf = (s: Spot, d: Deed): number => (s.kind === 'lift' ? liftStop()?.fare : s.kind === 'house' && d.verb === tr`Bygg` ? buildingOffer(s.id).price?.gold : 0) ?? 0;

/** What is on the screen at home: the purse, what to do next, and one button for whatever is close. */
export class HomeHud {
  private root = document.getElementById('home-hud')!;
  private ref: Record<string, HTMLElement> = {};
  private last: Record<string, string> = {};

  constructor(private sim: GameSimulation, private deed: DeedButton) {
    this.root.innerHTML = `
      <section class="home-goal"><span data-ref="goalIcon"></span><p><small data-ref="goalHead"></small><b data-ref="goal"></b></p></section>
      <section class="home-purse">
        <span title="${tr`Guld`}">${art('cur_gold')}<b class="num" data-ref="gold"></b></span>
        <span title="${tr`Kärnskärvor`}">${art('cur_shards')}<b class="num" data-ref="shards"></b></span>
        <button type="button" class="hud-pause" data-act="menu" aria-label="${tr`Till startskärmen`}">${art('btn_pause')}</button>
      </section>`;
    this.root.querySelectorAll<HTMLElement>('[data-ref]').forEach((el) => (this.ref[el.dataset.ref!] = el));
    input.onDeviceChange(() => (this.last = {}));
  }

  show(on: boolean): void {
    document.documentElement.classList.toggle('at-home', on);
    this.last = {};
    this.deed.hide();
  }

  private set(name: string, html: string): void {
    if (this.last[name] === html) return;
    this.last[name] = html;
    this.ref[name].innerHTML = html;
  }

  update(): void {
    const h = this.sim.home;
    if (!h) return;
    this.set('gold', num(saveStore.data.gold));
    this.set('shards', num(saveStore.data.coreShards));
    const g=h.greeting;
    if(g && h.awake-g.at<4.2) {
      this.say(`${nightShift[g.index].name} · ${welcomed()}/3`,g.text,`<img class="night-portrait" alt="" src="${workerPicture(g.index)}">`);
    } else this.goal();

    const { near } = h;
    if (near?.kind === 'house' && h.built?.id === near.id && h.built.t < h.built.duration) return this.deed.hide();
    // Whoever is talking has a bubble over the head already.
    if (!near || (near.kind === 'person' && h.say?.who === near.who)) return this.deed.hide();
    const d = deedAt(near, near.kind === 'person' && near.who === h.caller);
    const price = priceOf(near, d);
    if (price) d.extra = `<span class="deed__cost num${saveStore.data.gold < price ? ' is-poor' : ''}">${icon('coin')}${num(price)}</span>`;
    let height = signUp(near, h.caller, h.built);
    if (h.built && h.built.t < h.built.duration) {
      const plot = HOUSES.find(o => o.id === h.built!.id)!;
      if (Math.abs(plot.x - near.x) < plot.size) height = Math.max(height, Math.min(h.floor * .61, plot.size + 45));
    }
    this.deed.show(`${near.kind}${near.kind === 'house' ? near.id : near.kind === 'person' ? near.who : ''}`, d, h.left + near.x, h.floor - height);
  }

  /** One thing to do next, always: somebody to talk to, a house to build, or a door to find. */
  private goal(): void {
    const { caller, built } = this.sim.home!;
    if (built) {
      const b = buildingDef(built.id);
      const amount = paidPercent(built);
      const phase = progress(built);
      const step = built.tier !== 1 || built.t >= built.duration ? b.stages[built.tier - 1]
        : phase < .1 ? tr`Lägger grunden`
        : phase < .28 ? tr`Svetsar stommen`
        : phase < .62 ? tr`Monterar väggarna`
        : phase < SEALED ? tr`Lyfter taket`
        : phase < CONNECTED ? tr`Ansluter kabeln` : tr`Slår på strömmen`;
      return this.say(`${b.name} · ${amount} %`, step, icon('hammer'));
    }
    const step = storyStep();
    const house = storyHouse();
    const stage=saveStore.data.story.stage;
    if (stage?.job) {
      const x=this.sim.player.x-this.sim.home!.left;
      const goal=targets().sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))[0];
      if (goal) {
        const party=stage.job==='tale_party';
        const near=Math.abs(x-goal.x)<86;
        const arrow=near?'':x<goal.x?' →':' ←';
        return this.say(party?tr`Ljusfesten · ${stage.lit?.length??0}/3`:tr`Fönstret`,near?tr`Hoppa här!`:goal.name+arrow,art(party?'tab_tricks':'jump_wall'));
      }
    }
    if (growthOffer()) {
      this.say(tr`Kaelen har öppnat tanken`, tr`Välj vad som växer`, icon('dna'));
    } else if (caller) {
      this.say(tr`Någon vill prata`, tr`Gå till ${PEOPLE[caller].name}`, icon('talk'));
    } else if (saveStore.data.story.stage?.parcel!==undefined) {
      const route=saveStore.data.story.stage.parcel;
      const right=this.sim.player.x-this.sim.home!.left<deliveries[route];
      const who=route?'Nova':tr`Kliniken`;
      this.say(tr`Returfrakt`,right?who+' →':'← '+who,art('chest_wood'));
    } else if (house) {
      const b = buildingDef(house);
      const cost = buildingOffer(house).price?.gold ?? 0;
      const gold = Math.floor(saveStore.data.gold);
      this.say(tr`Bygg ${b.name}`, gold >= cost ? tr`Guldet räcker, gå dit och bygg` : tr`${num(gold)} av ${num(cost)} guld`, icon('hammer'));
    } else {
      this.say(step ? step.title : tr`Randen är räddad`, step ? step.goal : tr`Hur djupt går schaktet?`, art(step?.door ? step.door.item : step ? 'record' : 'medal_gold', '', 'skull'));
    }
  }

  private say(head: string, text: string, picture: string): void {
    this.set('goalHead', head);
    this.set('goal', text);
    this.set('goalIcon', picture);
  }
}
