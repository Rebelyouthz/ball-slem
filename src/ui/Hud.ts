import { H, W, ZONES } from '../core/Constants';
import { GameEvents } from '../core/EventBus';
import type { GameSimulation } from '../game/GameSimulation';
import { ActionName, input } from '../input/InputManager';
import { cam } from '../rendering/Camera2D';
import { rpg } from '../rpg/Progression';
import { saveStore } from '../rpg/SaveStore';
import { storyRewards } from '../rpg/StoryAndRewards';
import { slimeware } from '../slimeware/SlimewareSystem';
import { BOSS_ROSTER } from '../world/Entities';
import { art } from './Art';
import { artUrl } from '../assets/artFiles';
import { num, weaponMk, weaponName } from './html';
import { icon } from './Icons';
import { bossPortrait, vexPortrait } from './Portraits';

const COMBO_GOALS: readonly { at: number; text: string }[] = [
  { at: 5, text: '+15 kristaller' },
  { at: 10, text: '+3 skärvor' },
  { at: 18, text: '+30 HP' },
  { at: 25, text: '+1 liv' },
];

const FLOW_NAMES = ['Flyt', 'Varm', 'Het', 'I zonen'] as const;

/** Room around Vex, in scene units, that has to stay clear. */
const VEX_CLEAR = 34;

interface Cover {
  el: Element;
  box: DOMRect;
  over: boolean;
}

const TOUCH: readonly { id: string; label: string; prop: keyof typeof input.touch; action?: ActionName; cls: string }[] = [
  { id: 't-left', label: icon('back'), prop: 'left', cls: 'l1' },
  { id: 't-right', label: icon('next'), prop: 'right', cls: 'l2' },
  { id: 't-whip', label: 'Lina', prop: 'grapple', action: 'grapple', cls: 'l3' },
  { id: 't-chrono', label: 'Parera', prop: 'chrono', action: 'chrono', cls: 'l4' },
  { id: 't-jump', label: icon('up'), prop: 'jump', action: 'jump', cls: 'r1' },
  { id: 't-fire', label: 'Eld', prop: 'fire', action: 'fire', cls: 'r2' },
  { id: 't-dash', label: 'Dash', prop: 'dash', action: 'dash', cls: 'r3' },
  { id: 't-down', label: icon('down'), prop: 'down', action: 'slam', cls: 'r4' },
];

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
  private bossTier = 0;
  private comboDur = 3.8;
  private covers: Cover[] = [];
  private stage = new DOMRect();
  private frame = 0;

  constructor(private sim: GameSimulation) {
    this.root.innerHTML = `
      <section class="hud-vitals">
        <div class="hud-level" data-ref="level" title="Nivå"><b class="num" data-ref="levelNum">1</b></div>
        <div class="hud-bars">
          <div class="hud-hp" data-ref="hp"><i class="hud-hp__ghost"></i><i class="hud-hp__fill"></i><b class="num"><span data-ref="hpNow">100</span><small data-ref="hpMax">/100</small></b></div>
          <div class="hud-plasma" data-ref="plasma" title="Plasma"><i></i></div>
          <div class="hud-fever" data-ref="fever" title="Overdrive"><i></i></div>
        </div>
        <div class="hud-lives" data-ref="lives"></div>
      </section>
      <section class="hud-quest" data-ref="quest"><p><span data-ref="questTitle"></span><b class="num" data-ref="questProg"></b></p><i></i></section>

      <section class="hud-depth">
        <p class="hud-depth__num num"><b data-ref="depth">0</b><span>m</span></p>
        <p class="hud-depth__zone" data-ref="zone"></p>
        <div class="hud-goal" data-ref="goal"><i></i><span data-ref="goalText"></span></div>
        <p class="hud-overdrive" data-ref="overdrive">Overdrive</p>
      </section>
      <section class="hud-boss" data-ref="boss">
        <img alt="" data-ref="bossImg">
        <div><p><b data-ref="bossName"></b><span data-ref="bossPhase"></span></p><div class="hud-boss__bar" data-ref="bossBar"><i class="ghost"></i><i class="fill"></i></div></div>
      </section>

      <section class="hud-purse">
        <span title="Guld">${icon('coin')}<b class="num" data-ref="gold">0</b></span>
        <span title="Nycklar">${icon('key')}<b class="num" data-ref="keys">0</b></span>
        <span title="Kristaller">${icon('gem')}<b class="num" data-ref="gems">0</b></span>
        <button type="button" class="hud-pause" id="btn-pause" data-act="pause" aria-label="Pausa">${icon('pause')}</button>
      </section>
      <section class="hud-weapon"><span data-ref="weaponArt"></span><p><b data-ref="weaponName"></b><small data-ref="weaponMk"></small></p></section>
      <section class="hud-flow" data-ref="flow">
        <p class="hud-flow__move" data-ref="flowMove"><span data-ref="flowTrick"></span><b class="num" data-ref="flowPts"></b></p>
        <div class="hud-flow__bar"><i data-ref="flowBar"></i></div>
        <p class="hud-flow__name" data-ref="flowName">Flyt</p>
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
    for (const el of [...this.root.children, document.getElementById('toasts')!]) this.covers.push({ el, box: this.stage, over: false });
    this.buildTouch();
    input.onDeviceChange(() => this.syncDevice());
    this.syncDevice();
  }

  private buildTouch(): void {
    const root = document.getElementById('touch-controls')!;
    root.innerHTML = TOUCH.map((t) => `<button type="button" class="touch-btn touch-btn--${t.cls}" id="${t.id}" tabindex="-1">${t.label}</button>`).join('');
    for (const t of TOUCH) {
      const el = document.getElementById(t.id)!;
      const release = () => {
        input.touch[t.prop] = false;
        el.classList.remove('down');
      };
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        input.touch[t.prop] = true;
        el.classList.add('down');
        if (t.action) input.queue(t.action);
      });
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('lostpointercapture', release);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  private syncDevice(): void {
    this.shell.classList.toggle('kb-aiming', input.device === 'kb');
    document.documentElement.classList.toggle('is-touch', input.device === 'touch');
  }

  show(on: boolean): void {
    document.documentElement.classList.toggle('in-run', on);
    if (!on) this.hideComms();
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

  // ---------------------------------------------------------------- Event driven
  sync(): void {
    const hp = Math.max(0, rpg.hp / rpg.maxHp);
    const hpNow = Math.ceil(Math.max(0, rpg.hp));
    if (typeof this.last.hpNow === 'number' && hpNow < this.last.hpNow - 2) {
      this.ref.hp.classList.remove('hit');
      void this.ref.hp.offsetWidth;
      this.ref.hp.classList.add('hit');
    }
    this.last.hpNow = hpNow;
    this.ref.hpNow.textContent = String(hpNow);
    this.text('hpMax', `/${Math.round(rpg.maxHp)}`);
    this.ratio('hp', hp);
    this.flag('hp', 'low', hp < 0.3);
    this.ratio('level', rpg.xp / rpg.xpNext);
    this.count('levelNum', rpg.level);
    if (this.last.livesN !== rpg.lives) {
      this.last.livesN = rpg.lives;
      this.ref.lives.innerHTML = rpg.lives > 4 ? `${icon('heart')}<b class="num">${rpg.lives}</b>` : icon('heart').repeat(Math.max(0, rpg.lives));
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
    this.text('weaponName', weaponName(stats));
    this.text('weaponMk', `MK ${weaponMk(stats)}`);
    this.syncQuest();
  }

  private syncQuest(): void {
    const q = storyRewards.getActiveMainQuest() ?? storyRewards.getActiveSideQuests()[0] ?? null;
    this.flag('quest', 'on', !!q);
    if (!q) return;
    const value = q.metric === 'best_depth' ? Math.max(saveStore.data.bestDepth, Math.floor(this.sim.depth)) : storyRewards.getMetricValue(q.metric);
    const done = value >= q.target;
    this.flag('quest', 'done', done);
    this.text('questTitle', done ? `${q.title}: klart` : q.objectiveText);
    this.text('questProg', done ? '' : `${num(Math.min(value, q.target))}/${num(q.target)}`);
    this.ratio('quest', value / q.target);
  }

  // ---------------------------------------------------------------- Every frame
  update(dt: number): void {
    const { sim } = this;
    this.uncover();
    const depth = Math.floor(sim.depth);
    if (this.last.depth !== depth) {
      this.text('depth', num(depth));
      this.last.depth = depth;
      this.syncQuest();
      this.syncGoal();
    }
    this.count('gold', saveStore.data.gold);
    this.count('keys', rpg.keys);
    this.count('gems', rpg.gems);
    this.ratio('plasma', rpg.plasma / rpg.maxPlasma);
    const overdrive = rpg.feverTimer > 0;
    this.ratio('fever', rpg.fever / 100);
    this.flag('fever', 'on', overdrive);
    this.flag('overdrive', 'on', overdrive);
    this.flag('shell', 'fever', overdrive, this.shell);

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
        this.ref.comboGoal.textContent = goal ? `x${goal.at} ger ${goal.text}` : 'Högsta kedjan';
        this.ref.combo.dataset.rank = combo >= 18 ? '3' : combo >= 10 ? '2' : combo >= 5 ? '1' : '0';
      }
      this.ratio('comboBar', sim.comboTimer / this.comboDur);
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

  private syncGoal(): void {
    const { sim } = this;
    const boss = BOSS_ROSTER[sim.nextBossRosterIdx];
    const outpost = sim.nextCheckpointDepth;
    const isBoss = !!boss && boss.depth < outpost + 80;
    const at = isBoss ? boss.depth : outpost;
    const from = Math.max(0, at - 280);
    this.ratio('goal', (sim.depth - from) / Math.max(1, at - from));
    this.text('goalText', isBoss ? `${boss.name} ${num(at)} m` : `Utpost ${num(at)} m`);
    this.flag('goal', 'is-boss', isBoss);
  }

  // ---------------------------------------------------------------- Boss, radio, milestones
  showBoss(p: GameEvents['boss:spawn'], tier: number): void {
    this.bossTier = tier;
    (this.ref.bossImg as HTMLImageElement).src = bossPortrait(this.bossTier);
    this.text('bossName', p.name);
    this.updateBoss(p);
    this.flag('boss', 'on', true);
  }

  updateBoss(p: { hp: number; maxHp: number; phase: number }): void {
    this.ratio('bossBar', p.hp / p.maxHp);
    this.text('bossPhase', `Fas ${p.phase}`);
  }

  hideBoss(): void {
    this.flag('boss', 'on', false);
  }

  comms(p: GameEvents['comms:show']): void {
    const img = this.ref.commsImg as HTMLImageElement;
    img.src = p.avatar === 'VX' ? vexPortrait() : artUrl(p.avatar === 'AI' ? 'npc_overseer' : 'npc_kaelen');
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
    this.last = {};
    this.shell.classList.remove('fever', 'milestone');
    this.ref.boss.classList.remove('on');
    this.ref.combo.classList.remove('on');
    this.ref.flow.classList.remove('on');
    this.ref.hp.classList.remove('hit', 'low');
  }
}
