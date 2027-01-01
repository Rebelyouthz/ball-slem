import { BossCard } from './BossCard';
import { dizzyHere } from '../game/dive/Swallow';
import { stillOf } from './face/Stills';
import { photos } from '../rpg/EyeAlbum';
import { sfx } from '../audio/AudioEngine';
import type { VoiceLine } from '../audio/Lines';
import { PEOPLE } from '../rpg/catalog/Story';
import { grown } from '../rpg/Growth';
import { H, W, ZONES } from '../core/Constants';
import { bus, GameEvents } from '../core/EventBus';
import { SKILL_NODES } from '../rpg/catalog/Skills';
import type { GameSimulation } from '../game/GameSimulation';
import { tr } from '../i18n';
import { input } from '../input/InputManager';
import { cam } from '../rendering/Camera2D';
import { rpg } from '../rpg/Progression';
import { saveStore } from '../rpg/SaveStore';
import { storyGoal, storyHouse, talkWaiting } from '../rpg/Story';
import { storyRewards } from '../rpg/StoryAndRewards';
import { slimeware } from '../slimeware/SlimewareSystem';
import { nextTarget, TargetKind } from '../game/dive/Targets';
import { doorHere, doorX } from '../game/rooms/Door';
import { wayOut } from '../game/side/Run';
import { buildingDef } from '../rpg/Settlement';
import { art, mutationArt } from './Art';
import { artUrl } from '../assets/artFiles';
import type { DeedButton } from './DeedButton';
import { PowerButton } from './PowerButton';
import { buildingOffer } from './LabEconomy';
import { num, weaponMk, weaponName } from './html';
import { bossPortrait, vexPortrait } from './Portraits';
import { type Ouch, ouchFor, ouchUrl, warmOuch } from './face/Ouch';
import { FILM, hasFilm, HP } from '../rpg/Vitality';
import { SHARDS } from '../rpg/Economy';

const COMBO_GOALS: readonly { at: number; text: string }[] = [
  { at: 5, text: tr`+15 kristaller` },
  { at: 10, text: tr`+${SHARDS.combo} skärvor` },
  { at: 18, text: `+${HP.combo} HP` },
  { at: 25, text: tr`Full hälsa` },
];

/** The door of a story has a line of its own, and a boss is shown by its face. */
export const TARGET_ART: Record<Exclude<TargetKind, 'boss'>, string> = { lump: 'st_remains', record: 'record', outpost: 'shop_heal', story: 'sd_door' };
/** From the ledge to the sign over a door. */
const DOOR_UP = 152;

const FLOW_NAMES = [tr`Flyt`, tr`Varm`, tr`Het`, tr`I zonen`] as const;

/** Room around Vex, in scene units, that has to stay clear. */
const VEX_CLEAR = 34;

interface Cover {
  el: Element;
  box: DOMRect;
  over: boolean;
}

/** Gripen has a face for most things, and hides something in all of them. */
const GRIPEN = ['gr_talk', 'gr_proud', 'gr_angry', 'gr_steal', 'gr_holiday'] as const;

/**
 * Everything on screen during a dive. The markup is built once. After that only values that
 * changed are written, so a quiet frame touches the page zero times.
 */
export class Hud {
  private root = document.getElementById('hud')!;
  private shell = document.getElementById('game-shell')!;
  private ref: Record<string, HTMLElement> = {};
  private last: Record<string, string | number | boolean> = {};
  private commsLeft = 0;
  private power: PowerButton;
  private transmission?: VoiceLine;
  private bossCard?: BossCard;
  private comboDur = 3.8;
  private covers: Cover[] = [];
  private stage = new DOMRect();
  private frame = 0;

  constructor(private sim: GameSimulation, private deed: DeedButton) {
    this.root.innerHTML = `
      <div class="hunt-strip"><b data-ref="raceChain"></b><strong data-ref="raceTarget"></strong><small>${tr`Ner genom glas · Dasha genom sågar`}</small></div>
      <div class="race-meter"><b data-ref="raceLife"></b><span data-ref="raceDash"></span></div>
      <section class="hud-vitals">
        <div class="hud-level" data-ref="level" title="${tr`Nivå`}"><b class="num" data-ref="levelNum">1</b><img class="hud-ouch" data-ref="ouch" alt=""></div>
        <div class="hud-bars">
          <div class="hud-hp" data-ref="hp"><i class="hud-hp__ghost"></i><i class="hud-hp__fill"></i><u class="hud-hp__film"></u><b class="num"><span data-ref="hpNow">100</span><small data-ref="hpMax">/100</small></b><em class="hud-film" data-ref="film"><span data-ref="filmLabel"></span></em></div>
          <div class="hud-plasma" data-ref="plasma" title="Plasma"><i></i></div>
          <div class="hud-fever" data-ref="fever" title="Overdrive"><i></i></div>
        </div>
        <div class="hud-lives" data-ref="lives"></div>
      </section>
      <section class="hud-quest" data-ref="quest"><p><span data-ref="questTitle"></span><b class="num" data-ref="questProg"></b></p><i></i></section>

      <section class="hud-card" data-ref="card" aria-hidden="true"><i data-ref="cardPic"></i><b data-ref="cardName"></b></section>
      <section class="hud-depth">
        <p class="hud-depth__num num"><b data-ref="depth">0</b><span>m</span></p>
        <p class="hud-depth__zone" data-ref="zone"></p>
        <div class="hud-goal" data-ref="goal"><i></i><span><img alt="" data-ref="goalPic"><b data-ref="goalText"></b></span></div>
        <p class="hud-overdrive" data-ref="overdrive">Overdrive</p>
      </section>
      <section class="hud-boss" data-ref="boss" role="status">
        <img alt="" data-ref="bossImg">
        <div><p><b data-ref="bossName"></b><span data-ref="bossPhase"></span></p><div class="hud-boss__bar" data-ref="bossBar"><i class="ghost"></i><i class="fill"></i></div><small data-ref="bossNote"></small></div>
      </section>

      <section class="hud-purse">
        <span title="${tr`Guld`}">${art('cur_gold')}<b class="num" data-ref="gold">0</b></span>
        <span title="${tr`Nycklar`}">${art('cur_key')}<b class="num" data-ref="keys">0</b></span>
        <span title="${tr`Kristaller`}">${art('cur_gems')}<b class="num" data-ref="gems">0</b></span>
        <button type="button" class="hud-pause" id="btn-pause" data-act="pause" aria-label="${tr`Pausa`}">${art('btn_pause')}</button>
      </section>
      <section class="hud-weapon"><button type="button" class="hud-swap" data-ref="holster" data-act="swap-gun" hidden></button><div class="hud-barrel"><span data-ref="weaponArt"></span>
        <span class="hud-pressure" data-ref="pressure" role="img" hidden><i></i><i></i><i></i></span></div><p><b data-ref="weaponName"></b><small data-ref="weaponMk"></small></p></section>
      <section class="hud-flow" data-ref="flow">
        <p class="hud-flow__move" data-ref="flowMove"><span data-ref="flowTrick"></span><b class="num" data-ref="flowPts"></b></p>
        <div class="hud-flow__bar"><i data-ref="flowBar"></i></div>
        <p class="hud-flow__name" data-ref="flowName">${tr`Flyt`}</p>
      </section>
      <section class="hud-combo" data-ref="combo">
        <p class="hud-combo__num num"><small>x</small><b data-ref="comboNum">0</b></p>
        <div class="hud-combo__bar"><i data-ref="comboBar"></i></div>
        <p class="hud-combo__goal" data-ref="comboGoal"></p>
      </section>

      <section class="hud-comms" data-ref="comms" role="status">
        <img alt="" data-ref="commsImg"><div><b data-ref="commsName"></b><p data-ref="commsText"></p></div>
      </section>`;
    this.root.querySelectorAll<HTMLElement>('[data-ref]').forEach((el) => (this.ref[el.dataset.ref!] = el));
    for (const el of [...this.root.children, document.getElementById('toasts')!, document.getElementById('coach-bubble')!]) this.covers.push({ el, box: this.stage, over: false });
    bus.on('card:works', ({ id }) => this.cardWorks(id));
    this.power = new PowerButton(sim);
    input.onDeviceChange(() => this.syncDevice());
    this.syncDevice();
  }

  /** The card flips up at the edge, across from the job at hand, looks around and goes back in. */
  private cardWorks(id: string): void {
    const node = SKILL_NODES.find((n) => n.id === id);
    if (!node) return;
    this.ref.cardPic.style.cssText = mutationArt(node);
    this.ref.cardName.textContent = node.name;
    this.ref.card.style.setProperty('--c', node.color);
    this.ref.card.getAnimations().forEach((a) => a.cancel());
    this.ref.card.animate([
      { opacity: 0, transform: 'translateX(60%) rotateY(-80deg) scale(.7)', easing: 'cubic-bezier(.2,1.5,.4,1)' },
      { opacity: 1, transform: 'none', offset: 0.2 },
      { opacity: 1, transform: 'none', offset: 0.8, easing: 'ease-in' },
      { opacity: 0, transform: 'translateX(40%) scale(.9)' },
    ], { duration: 1100 });
  }

  private syncDevice(): void {
    this.shell.classList.toggle('kb-aiming', input.device === 'kb');
    document.documentElement.classList.toggle('is-touch', input.device === 'touch');
  }

  show(on: boolean): void {
    document.documentElement.classList.toggle('in-run', on);
    if (!on) this.hideComms();
    this.deed.hide();
  }

  // ---------------------------------------------------------------- Writers that skip unchanged values
  private text(key: string, value: string | number): void {
    if (this.last[key] === value) return;
    this.last[key] = value;
    this.ref[key].textContent = String(value);
  }

  /** For numbers that go up when something is picked up: the change is felt, not only read. */
  private count(key: string, value: number): void {
    const before = this.last[key];
    if (before === value) return;
    this.last[key] = value;
    const el = this.ref[key];
    el.textContent = num(value);
    if (typeof before === 'number' && value > before) this.pulse(el);
  }

  private pulse(el: HTMLElement): void {
    el.getAnimations().forEach((a) => a.cancel());
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(0.16,1,0.3,1)' });
  }

  private ratio(key: string, value: number): void {
    const v = Math.round(Math.max(0, Math.min(1, value)) * 250) / 250;
    const k = `${key}%`;
    if (this.last[k] === v) return;
    this.last[k] = v;
    this.ref[key].style.setProperty('--v', String(v));
  }

  private flag(key: string, cls: string, on: boolean, el = this.ref[key]): void {
    const k = `${key}.${cls}`;
    if (this.last[k] === on) return;
    this.last[k] = on;
    el.classList.toggle(cls, on);
  }

  /** Vex himself looks out for a moment, with what just happened to him still in his face. */
  private ouch(face: Ouch): void {
    const url = ouchUrl(face);
    const img = this.ref.ouch as HTMLImageElement;
    if (!url || rpg.hp <= 0) return;
    img.src = url;
    img.classList.remove('on');
    void img.offsetWidth;
    img.classList.add('on');
  }

  // ---------------------------------------------------------------- Event driven
  sync(): void {
    const hp = Math.max(0, rpg.hp / rpg.maxHp);
    const hpNow = Math.ceil(Math.max(0, rpg.hp));
    if (typeof this.last.hpNow === 'number' && hpNow < this.last.hpNow - 2) {
      this.ref.hp.classList.remove('hit');
      void this.ref.hp.offsetWidth;
      this.ref.hp.classList.add('hit');
      this.ouch(ouchFor(this.sim.lastEnd, hp));
    } else if (typeof this.last.hpNow === 'number' && this.last.hpNow < rpg.maxHp * 0.45 && hp > 0.85) this.ouch('mended');
    this.last.hpNow = hpNow;
    this.ref.hpNow.textContent = String(hpNow);
    this.text('hpMax', `/${Math.round(rpg.maxHp)}`);
    this.ratio('hp', hp);
    // The film is what decides if the next mistake is the last one, so that is what the bar shows.
    const film = Math.min(1, FILM.from / rpg.maxHp);
    if (this.last.film !== film) {
      this.last.film = film;
      this.ref.hp.style.setProperty('--film', String(film));
    }
    const torn = !hasFilm(rpg.hp);
    this.flag('hp', 'low', torn);
    const rind = rpg.hasSkill('v12') && !this.sim.mutations.rindUsed;
    this.flag('film', 'on', (rind || torn) && rpg.hp > 0);
    this.flag('film', 'rind', rind);
    this.text('filmLabel', rind ? tr`Nödhud` : tr`1 träff kvar`);
    this.ratio('level', rpg.xp / rpg.xpNext);
    this.count('levelNum', rpg.level);
    const { bags } = this.sim.player;
    if (this.last.livesN !== rpg.lives || this.last.bags !== bags || this.last.beacon !== rpg.beacon) {
      this.last.beacon = rpg.beacon;
      this.last.livesN = rpg.lives;
      this.last.bags = bags;
      this.ref.lives.innerHTML = (rpg.lives > 4 ? `${art('cur_life')}<b class="num">${rpg.lives}</b>` : art('cur_life').repeat(Math.max(0, rpg.lives))) + (rpg.beacon === 'ready' ? `<b style="color:#60ffc8" title="${tr`Nödsignal laddad`}">ϟ</b>` : '') + (bags > 0 ? art('fall_bag') : '');
    }
    const zone = ZONES[this.sim.zoneIdx];
    this.text('zone', zone.name);
    if (this.last.accent !== zone.accent) {
      this.last.accent = zone.accent;
      this.shell.style.setProperty('--zone', zone.accent);
    }

    const stats = rpg.getStats();
    this.comboDur = stats.comboDur;
    const weapon = slimeware.equipped.weapon;
    if (this.last.weaponId !== weapon) {
      this.last.weaponId = weapon;
      this.ref.weaponArt.innerHTML = art(weapon, '', 'gun');
    }
    const spare = this.sim.school || this.sim.home || this.sim.race || this.sim.isDailyRun ? '' : this.sim.sidearm;
    const binding = input.device === 'touch' ? '⇄' : input.device === 'kb' ? 'V' : 'L3';
    if (this.last.spare !== spare || this.last.swapKey !== binding) {
      this.last.spare = spare;
      this.last.swapKey = binding;
      const btn = this.ref.holster;
      btn.hidden = !spare;
      if (spare) {
        const name = slimeware.getImplant(spare).name;
        btn.setAttribute('aria-label', tr`Byt till ${name}`);
        btn.innerHTML = `${art(spare, '', 'gun')}<b>${binding}</b>`;
      }
    }
    this.text('weaponName', weaponName(stats));
    this.text('weaponMk', `MK ${weaponMk(stats)}`);
    this.syncQuest();
  }

  private syncQuest(): void {
    const step = storyGoal();
    if (step) {
      const { sim } = this;
      const door = sim.rooms.doors.some((d) => d.step === step);
      this.flag('quest', 'on', true);
      this.flag('quest', 'done', door);
      this.text('questTitle', door ? tr`Dörren är här: ${step.door!.name}` : step.title);
      this.text('questProg', sim.depth < step.depth ? tr`${num(Math.ceil(step.depth - sim.depth))} m kvar` : '');
      this.ratio('quest', sim.depth / step.depth);
      return;
    }
    const house = storyHouse();
    if (house) {
      const cost = buildingOffer(house).price?.gold ?? 0;
      const gold = Math.floor(saveStore.data.gold);
      this.flag('quest', 'on', true);
      this.flag('quest', 'done', gold >= cost);
      this.text('questTitle', tr`Bygg ${buildingDef(house).name}`);
      this.text('questProg', gold >= cost ? tr`Guldet räcker` : tr`${num(gold)}/${num(cost)} guld`);
      this.ratio('quest', gold / Math.max(1, cost));
      return;
    }
    const news = talkWaiting();
    if (news && news.id !== 'intro') {
      this.flag('quest', 'on', true);
      this.flag('quest', 'done', true);
      this.text('questTitle', tr`Nyheter till Randen`);
      this.text('questProg', tr`Berätta hemma`);
      this.ratio('quest', 1);
      return;
    }
    const q = storyRewards.getActiveMainQuest() ?? storyRewards.getActiveSideQuests()[0] ?? null;
    this.flag('quest', 'on', !!q);
    if (!q) return;
    const value = q.metric === 'best_depth' ? Math.max(saveStore.data.bestDepth, Math.floor(this.sim.depth)) : storyRewards.getMetricValue(q.metric);
    const done = value >= q.target;
    this.flag('quest', 'done', done);
    this.text('questTitle', done ? tr`${q.title}: klart` : q.objectiveText);
    this.text('questProg', done ? '' : `${num(Math.min(value, q.target))}/${num(q.target)}`);
    this.ratio('quest', value / q.target);
  }

  // ---------------------------------------------------------------- Every frame
  update(dt: number): void {
    const { sim } = this;
    if (sim.race) {
      const r=sim.race.state;
      this.text('raceChain',tr`Kedja ×${r.chain}`);
      this.text('raceTarget',sim.race.target?.alias??(sim.race.ticket?.alias??tr`Träning`));
      this.text('raceLife','♥'.repeat(Math.max(0,r.hp))+'♡'.repeat(3-r.hp));
      this.text('raceDash',r.cool?tr`Laddar`:tr`Dash redo`);
      this.text('depth',num(sim.depth));
      const mark=sim.race.target?.metres??sim.race.best;
      const left=mark-sim.depth;
      this.text('zone',mark && left>=0 ? (left===0 ? tr`Lika · 1 m förbi` : tr`${left} m till lika`)
        : sim.race.ticket?tr`Djupjakten`:tr`Träning`);
      return;
    }
    if (sim.arena?.stage !== 'meet' || input.isHeld('jump') || input.isHeld('fire') || input.isHeld('menuConfirm')) this.bossCard?.clear();
    this.uncover();
    const depth = Math.floor(sim.depth);
    const moved = this.last.depth !== depth;
    if (moved) {
      this.text('depth', num(depth));
      this.last.depth = depth;
      this.syncQuest();
    }
    const result = sim.eyeResult;
    if (sim.looseEye || (result && result.until > sim.time)) {
      this.syncEye();
    } else if (moved || this.last.goalKind === 'eye') this.syncGoal();
    this.count('gold', saveStore.data.gold);
    this.count('keys', rpg.keys);
    this.count('gems', rpg.gems);
    const charge = rpg.hasSkill('b12') ? sim.mutations.pressure.length : -1;
    if (charge !== this.last.charge) {
      this.last.charge = charge;
      const gauge = this.ref.pressure;
      gauge.hidden = charge < 0;
      if (charge >= 0) {
        gauge.dataset.fill = String(charge);
        gauge.setAttribute('aria-label', tr`Tryckkokare · ${charge}/3`);
        if (charge > 0) this.pulse(gauge);
      }
    }
    this.flag('plasma','reserve',this.sim.mutations.reserve && grown('drop')>0);
    this.ratio('plasma', rpg.plasma / rpg.maxPlasma);
    const overdrive = rpg.feverTimer > 0;
    this.ratio('fever', rpg.fever / 100);
    this.flag('fever', 'on', overdrive);
    this.flag('overdrive', 'on', overdrive);
    this.flag('shell', 'fever', overdrive, this.shell);

    this.way();
    this.power.update();

    const { tricks } = sim;
    this.flag('flow', 'on', tricks.flow >= 8);
    if (tricks.flow >= 8) {
      this.ratio('flowBar', tricks.flow / 100);
      if (this.last.flowTier !== tricks.tier) {
        const up = tricks.tier > Number(this.last.flowTier ?? 0);
        this.last.flowTier = tricks.tier;
        this.ref.flow.dataset.tier = String(tricks.tier);
        this.ref.flowName.textContent = FLOW_NAMES[tricks.tier];
        if (up) this.pulse(this.ref.flowName);
      }
      if (this.last.trick !== tricks.serial && tricks.last.points > 0) {
        this.last.trick = tricks.serial;
        this.ref.flowTrick.textContent = tricks.last.trick.name;
        this.ref.flowPts.textContent = `+${tricks.last.points}`;
        this.pulse(this.ref.flowMove);
      }
    }

    const combo = sim.combo;
    this.flag('combo', 'on', combo >= 2);
    if (combo >= 2) {
      if (this.last.comboNum !== combo) {
        this.last.comboNum = combo;
        this.ref.comboNum.textContent = String(combo);
        this.pulse(this.ref.comboNum);
        const goal = COMBO_GOALS.find((g) => combo < g.at);
        this.ref.comboGoal.textContent = goal ? tr`x${goal.at} ger ${goal.text}` : tr`Högsta kedjan`;
        this.ref.combo.dataset.rank = combo >= 18 ? '3' : combo >= 10 ? '2' : combo >= 5 ? '1' : '0';
      }
      this.ratio('comboBar', sim.comboTimer / this.comboDur);
    }

    if (this.transmission) {
      const t = sfx.lineProgress(this.transmission);
      if (t !== null) this.commsLeft = Math.max(this.commsLeft, .7);
      this.ref.comms.style.setProperty('--elapsed', String(t ?? 0));
    }
    if (this.commsLeft > 0 && (this.commsLeft -= dt) <= 0) this.hideComms();
  }

  /** Whatever lies on top of Vex turns see-through. Runs before anything is written, so measuring is free. */
  private uncover(): void {
    if (this.frame++ % 12 === 0) {
      this.stage = document.getElementById('gameCanvas')!.getBoundingClientRect();
      for (const c of this.covers) c.box = c.el.getBoundingClientRect();
    }
    const { player } = this.sim;
    const scale = this.stage.width / W;
    const x = this.stage.left + (player.x + cam.offX) * scale;
    const y = this.stage.top + ((player.y + cam.offY) / H) * this.stage.height;
    const r = VEX_CLEAR * scale;
    for (const c of this.covers) {
      const over = x + r > c.box.left && x - r < c.box.right && y + r > c.box.top && y - r < c.box.bottom;
      if (over === c.over) continue;
      c.over = over;
      c.el.classList.toggle('is-over-vex', over);
    }
  }

  private syncEye(): void {
    const { looseEye, eyeResult } = this.sim;
    if (this.last.goalKind !== 'eye') {
      this.last.goalKind = this.ref.goal.dataset.kind = 'eye';
      (this.ref.goalPic as HTMLImageElement).src = artUrl('opt_naked');
    }
    if (looseEye) {
      const target = photos.find(p => p.id === saveStore.data.eyeTarget);
      this.text('goalText', target?.hint ?? tr`Fånga ditt öga!`);
      this.ratio('goal', 1 - looseEye.bounces / 2);
    } else if (eyeResult) {
      const photo = photos.find(p => p.id === eyeResult.shot)!;
      const n = saveStore.data.eyePhotos?.length ?? 0;
      this.text('goalText', eyeResult.complete ? tr`Album klart · +1 profilnivå` :
        eyeResult.fresh ? tr`Nytt foto · ${n}/3` : photo.caption);
      this.ratio('goal', n / photos.length);
    }
  }

  private syncGoal(): void {
    const { sim } = this;
    const t = nextTarget(sim);
    if (!t) return;
    const from = Math.max(0, t.at - 280);
    const left = Math.max(0, Math.ceil(t.at - sim.depth));
    this.ratio('goal', (sim.depth - from) / Math.max(1, t.at - from));
    this.text('goalText', left ? tr`${t.name} om ${num(left)} m` : t.name);
    if (this.last.goalKind === t.kind) return;
    this.last.goalKind = t.kind;
    this.ref.goal.dataset.kind = t.kind;
    (this.ref.goalPic as HTMLImageElement).src = t.kind === 'boss' ? bossPortrait(t.tier) : artUrl(TARGET_ART[t.kind]);
  }

  /** The button by a door, and by the way out of what is behind it. */
  private way(): void {
    const { sim, deed } = this;
    const d = doorHere(sim);
    const up = input.device === 'kb' ? undefined : tr`Eller ${input.device === 'touch' ? tr`gröna` : tr`vänster`} spaken rakt upp`;
    const food = d ? null : dizzyHere(sim);
    if (food) deed.show('eat', { verb: tr`Svälj`, tap: tr`svälja`, name: tr`Yr och god`, icon: 'heart', color: '#ff8fb0' }, food.x + cam.offX, food.y + cam.offY - food.r - 18);
    else if (d) deed.show('door', { verb: tr`Gå in`, tap: tr`gå in`, name: d.name, icon: 'next', color: d.item ? '#ffcb52' : '#ffb35c', also: up }, doorX(d) + cam.offX, d.floor.y - DOOR_UP + cam.offY);
    else if (wayOut(sim)) deed.show('out', { verb: tr`Gå ut`, tap: tr`gå ut`, name: tr`Ut i schaktet`, icon: 'next', color: '#7dffc6', also: up }, sim.side!.exitX + cam.offX, sim.side!.floor - DOOR_UP - 24 + cam.offY);
    else deed.hide();
  }

  // ---------------------------------------------------------------- Boss, radio, milestones
  showBoss(p: GameEvents['boss:spawn'], tier: number): void {
    (this.ref.bossImg as HTMLImageElement).src = bossPortrait(tier);
    (this.bossCard ??= new BossCard(this.ref.boss, this.ref.bossNote)).show(tier);
    this.text('bossName', p.name);
    this.updateBoss(p);
    this.flag('boss', 'on', true);
  }

  updateBoss(p: { hp: number; maxHp: number; phase: number }): void {
    this.ratio('bossBar', p.hp / p.maxHp);
    this.text('bossPhase', tr`Fas ${p.phase}`);
  }

  hideBoss(): void {
    this.bossCard?.clear();
    this.flag('boss', 'on', false);
  }

  private lines = 0;
  /** True while somebody talks on the radio. */
  get onAir(): boolean {
    return this.commsLeft > 0;
  }

  comms(p: GameEvents['comms:show'], voice?: VoiceLine): void {
    const img = this.ref.commsImg as HTMLImageElement;
    const actor = p.who && PEOPLE[p.who];
    const face = actor?.face || (p.avatar === 'AI' ? 'npc_overseer' : p.avatar === 'GR' ? GRIPEN[p.text.length % GRIPEN.length] : 'npc_kaelen');
    img.src = p.avatar === 'VX' || p.who === 'vex' ? vexPortrait() : artUrl(face);
    // The face that fits what is said, as soon as it is there.
    const line = ++this.lines;
    const who = p.avatar === 'VX' ? 'vex' : p.who;
    if (who) void stillOf(who, p.text).then((url) => url && line === this.lines && (img.src = url));
    this.transmission = voice;
    this.ref.comms.style.setProperty('--radio', actor?.color ?? 'var(--slime)');
    this.ref.comms.style.removeProperty('--elapsed');
    this.ref.commsName.textContent = p.speaker;
    this.ref.commsText.textContent = p.text;
    this.ref.comms.classList.remove('on');
    void this.ref.comms.offsetWidth;
    this.ref.comms.classList.add('on');
    this.ref.comms.dataset.tone = p.avatar;
    this.commsLeft = p.dur ?? 5;
  }

  private hideComms(): void {
    this.commsLeft = 0;
    this.transmission = undefined;
    this.ref.comms.classList.remove('on');
  }

  milestone(color: string): void {
    this.shell.style.setProperty('--milestone', color);
    this.shell.classList.remove('milestone');
    void this.shell.offsetWidth;
    this.shell.classList.add('milestone');
  }

  reset(): void {
    this.hideBoss();
    this.hideComms();
    warmOuch();
    this.ref.ouch.classList.remove('on');
    this.last = {};
    this.shell.classList.remove('fever', 'milestone');
    this.ref.boss.classList.remove('on');
    this.ref.combo.classList.remove('on');
    this.ref.flow.classList.remove('on');
    this.ref.hp.classList.remove('hit', 'low');
    this.ref.film.classList.remove('on');
  }
}
