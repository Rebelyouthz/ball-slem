import { sfx } from '../audio/AudioEngine';
import { tr } from '../i18n';
import { input } from '../input/InputManager';
import type { GraftDef } from '../rpg/BossParts';
import { GRAFT_MAX } from '../rpg/BossParts';
import { art, artUrl } from './Art';
import { escapeHtml } from './Icons';

export interface BossVictory {
  name: string;
  /** Seconds from the first look to the last hit. */
  time: number;
  hits: number;
  mult: number;
  part: GraftDef | null;
  /** How many were torn out now, how many there are, and how many the next level takes. */
  got: number;
  have: number;
  need: number;
  level: number;
  shards: number;
  first: boolean;
}

/**
 * Seconds: the name falls, the heart of the wreck goes on beating with longer and longer waits, the numbers run,
 * the heart bursts with the part in it, and then it is over.
 */
const NAME = 0.12;
const HEART = 0.6;
const FACTS = 0.85;
const BEATS = [1.2, 1.95] as const;
const PART = 2.7;
const END = 6.6;
const TORN = 6;
/** The first time there is a painting of how it went for the two of them afterwards. */
const SCENE = 6.2;
const SCENE_END = 12;
const AFTER = [
  tr`Rasten är obligatorisk.`,
  tr`Hon tinade upp till slut.`,
  tr`Soppan är slut. Poolen är öppen.`,
  tr`Säg inget. Korven är snart klar.`,
  tr`Arkivet har fått en ny ängel.`,
  tr`God natt, chefen.`,
];

const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Somebody big is dead, and everybody gets to know. The dive stands still behind it. */
export class BossWin {
  private readonly el = document.createElement('div');
  private t = -1;
  private stage = 0;
  /** The picture for this one, if there is one to show. */
  private scene = '';
  private get end(): number {
    return this.scene ? SCENE_END : END;
  }
  private queue: BossVictory | null = null;
  private now: BossVictory | null = null;
  onDone: () => void = () => {};

  constructor() {
    this.el.id = 'boss-win';
    this.el.setAttribute('role', 'status');
    this.el.addEventListener('pointerdown', () => this.skip());
    document.body.append(this.el);
  }

  get open(): boolean {
    return this.t >= 0;
  }

  show(v: BossVictory): void {
    this.now = v;
    this.t = 0;
    this.stage = 0;
    const p = v.part;
    this.scene = (v.first && p && artUrl(`win-${p.tier}`)) || '';
    this.el.style.setProperty('--accent', p?.color ?? '#ffd24a');
    const pips = p && v.level < GRAFT_MAX ? Array.from({ length: v.need }, (_, i) => `<i class="${i < v.have ? 'on' : ''}${i < v.have && i >= v.have - v.got ? ' new' : ''}"></i>`).join('') : '';
    const goo = Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * Math.PI * 2 + Math.random() * 0.3;
      const far = 10 + Math.random() * 14;
      return `<b style="--x:${(Math.cos(a) * far).toFixed(1)}rem;--y:${(Math.sin(a) * far * 0.7).toFixed(1)}rem;--s:${(0.4 + Math.random() * 1.1).toFixed(2)}rem"></b>`;
    }).join('');
    this.el.innerHTML = `
      <div class="boss-win__band"><p>${v.first ? tr`Första gången` : tr`En gång till`}</p><h2>${escapeHtml(v.name)}</h2><strong>${tr`Uppsagd`}</strong></div>
      <dl class="boss-win__facts">
        <div><dt>${tr`Tid`}</dt><dd>${clock(v.time)}</dd></div>
        <div><dt>${tr`Smällar`}</dt><dd>${v.hits || tr`Inga!`}</dd></div>
        <div><dt>${tr`Bästa trick`}</dt><dd>×${Math.max(1, v.mult)}</dd></div>
        <div><dt>${tr`Skärvor`}</dt><dd>+${v.shards}</dd></div>
      </dl>
      ${p ? `<div class="boss-win__part"><div class="boss-win__heart"><span>${art(`bh_${p.tier}`)}</span><span>${art(`bh_${p.tier}`)}</span></div><div class="boss-win__rays"></div>${goo}<span class="boss-win__art">${art(p.id)}</span>
        <h3>${escapeHtml(p.name)}${v.got > 1 ? ` ×${v.got}` : ''}</h3>
        ${pips ? `<div class="boss-win__pips">${pips}</div>` : ''}
        <p>${v.level >= GRAFT_MAX ? tr`Skarv har redan allt han behöver` : v.have >= v.need ? tr`Ta den till Skarv: ${p.says((v.level + 1) * p.per)}` : tr`${v.need - v.have} till, sedan kan Skarv bygga vidare`}</p></div>` : ''}
      ${this.scene ? `<figure class="boss-win__scene"><img src="${this.scene}" alt=""><figcaption>${AFTER[p!.tier]}</figcaption></figure>` : ''}`;
    this.el.className = 'show';
    sfx.sound('boss-boom', undefined, 0.8, 1.1, 1, 'impact');
  }

  push(v: BossVictory): void {
    this.queue = v;
  }

  get waiting(): boolean {
    return this.queue !== null;
  }

  /** Comes when nothing else is on the screen. */
  wake(busy: boolean): void {
    if (busy || this.open || !this.queue) return;
    const v = this.queue;
    this.queue = null;
    this.show(v);
  }

  clear(): void {
    this.t = -1;
    this.queue = this.now = null;
    this.el.className = '';
    this.el.innerHTML = '';
  }

  private skip(): void {
    if (this.t <= 0.6 || this.t >= this.end - 0.35) return;
    this.t = this.stage < TORN ? Math.max(this.t, PART) : this.scene && this.stage === TORN ? Math.max(this.t, SCENE) : this.end - 0.35;
  }

  update(dt: number): void {
    if (input.consumePress('menuConfirm') || input.consumePress('jump') || input.consumePress('pause') || input.consumePress('menuBack')) this.skip();
    this.t += Math.min(dt, 0.05);
    const step = (n: number, at: number, name: string, go: () => void) => {
      if (this.stage >= n || this.t < at) return;
      this.stage = n;
      this.el.classList.add(name);
      go();
    };
    step(1, NAME, 'is-named', () => {
      sfx.sound('boss-name', undefined, 1, 1, 1, 'impact');
      input.rumble(0.8, 0.6, 240);
    });
    // Each beat is weaker and lower than the one before.
    const thump = (n: number) => {
      if (!this.now?.part) return;
      sfx.sound('squelch', undefined, 0.9 - n * 0.2, 0.62 - n * 0.06, 0.05, 'impact');
      input.rumble(0.5 - n * 0.12, 0.2, 90);
    };
    step(2, HEART, 'is-beating', () => thump(0));
    step(3, FACTS, 'is-counted', () => sfx.sound('streak', undefined, 0.7));
    BEATS.forEach((at, i) => step(4 + i, at, 'is-beating', () => thump(i + 1)));
    step(TORN, PART, 'is-torn', () => {
      if (!this.now?.part) return;
      sfx.sound('squelch', undefined, 1);
      sfx.prize(this.now.first ? 6 : 4, 0.2);
      input.rumble(0.6, 0.9, 260);
    });
    if (this.scene) {
      step(TORN + 1, SCENE, 'is-scene', () => {
        sfx.prize(3, 0.15);
      });
    }
    if (this.t > this.end - 0.35) this.el.classList.add('is-leaving');
    if (this.t < this.end) return;
    this.clear();
    this.onDone();
  }
}
