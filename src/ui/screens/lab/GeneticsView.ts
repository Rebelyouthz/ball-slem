import { genePath } from '../../../rpg/GenePath';
import { gradeLabel } from '../../html';
import { sfx } from '../../../audio/AudioEngine';
import { tr } from '../../../i18n';
import { saveStore } from '../../../rpg/SaveStore';
import { BRANCHES, BranchDef, BranchId, META_UPGRADES, MetaUpgradeDef, branchOf, upgradeById } from '../../../rpg/catalog/MetaUpgrades';
import { readSheet, sheetWithMeta } from '../../../rpg/VexSheet';
import { art } from '../../Art';
import { offerButton, price, statRow } from '../../html';
import { icon, say } from '../../Icons';
import { buyMeta, metaMissing, metaOffer } from '../../LabEconomy';
import { LabView, mountDoll } from './LabView';
import { Pod, PodState, Veins } from './Veins';

const inBranch = (b: BranchId) => META_UPGRADES.filter((m) => m.branch === b);
const canGrow = (m: MetaUpgradeDef) => {
  const o = metaOffer(m);
  return !!o.price && o.affordable;
};

/** Levels bought, of how many there are. */
const grownOf = (all: readonly MetaUpgradeDef[]): [number, number] => [all.reduce((n, m) => n + saveStore.getMetaLevel(m.id), 0), all.reduce((n, m) => n + m.maxLevel, 0)];

function stateOf(m: MetaUpgradeDef): PodState {
  if (!saveStore.getMetaLevel(m.id)) return saveStore.metaOpen(m) ? 'open' : 'locked';
  if (m.great) return saveStore.great(m.id) ? 'alive' : 'asleep';
  return m.mode && saveStore.modeOf(m.branch) !== m.id ? 'asleep' : 'alive';
}

/** The levels as pieces of a ring, with the grown ones lit. */
function ring(lvl: number, max: number): string {
  const gap = max > 1 ? 9 : 0;
  const step = 360 / max;
  const parts = Array.from({ length: max }, (_, i) => {
    const a = i * step + gap / 2;
    const b = (i + 1) * step - gap / 2;
    return `transparent ${a}deg, ${i < lvl ? 'var(--accent)' : 'var(--ring-off)'} ${a}deg ${b}deg, transparent ${b}deg`;
  });
  return `conic-gradient(from ${max > 1 ? 0 : 180}deg, ${parts.join(', ')})`;
}

/**
 * The tree. Six branches that gold makes grow, and at the tip of each one three ways to play. Vex
 * acts out the pod that is chosen, and the numbers show what it would change.
 */
export class GeneticsView extends LabView {
  private chosen = '';
  private destination?: MetaUpgradeDef;
  private path?: ReturnType<typeof genePath>;

  private plan() {
    const m=this.def;
    if (this.destination && (this.destination.branch!==m.branch || (m.mode && m!==this.destination) || saveStore.getMetaLevel(this.destination.id))) this.destination=undefined;
    if (!saveStore.metaOpen(m) && !this.path?.steps.some(step=>step.id===m.id)) this.destination=m;
    this.path=this.destination ? genePath(this.destination,saveStore.data.metaLevels) : undefined;
  }

  private mark(id:string) {
    const index=this.path?.steps.findIndex(step=>step.id===id) ?? -1;
    return index<0 ? '' : String(index+1);
  }
  /** Bought just now, so the strand to it grows. */
  private fresh = '';
  private veins = new Map<BranchId, Veins>();
  private seen = new Set<BranchId>();
  private time = 0;
  /** Where the sheet is on its way to by itself, so what it passes is not taken for a choice. */
  private bound: BranchId | '' = '';
  private watch: (ResizeObserver | IntersectionObserver)[] = [];
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  private get def(): MetaUpgradeDef {
    return upgradeById(this.chosen) ?? META_UPGRADES[0];
  }

  html(): string {
    if (!this.chosen) this.chosen = this.bestIn(META_UPGRADES).id;
    this.plan();
    return `
      <div class="lab-tree">
        <nav class="twigs" aria-label="${tr`Grenar`}">${BRANCHES.map((b) => this.chip(b)).join('')}</nav>
        <div class="tree" id="lab-meta-grid" data-ref="tree" data-keep="tree" role="region" aria-label="${tr`Trädet`}" tabindex="-1">
          ${BRANCHES.map((b) => this.branch(b)).join('')}
        </div>
        <section class="graft plate" style="--accent:${branchOf(this.def.branch).color}" data-ref="graft">
          <div class="stage__canvas"></div>
          <div class="graft__text scroll" data-ref="detail" aria-live="polite">${this.detail()}</div>
          <div class="graft__buy" data-ref="buy">${this.button()}</div>
        </section>
      </div>`;
  }

  // ---------------------------------------------------------------- Pieces
  private chip(b: BranchDef): string {
    const all = inBranch(b.id);
    const [got, total] = grownOf(all);
    const here = b.id === this.def.branch;
    return `<button type="button" class="twig" style="--accent:${b.color};--v:${(got / total).toFixed(3)}" data-act="branch" data-arg="${b.id}" data-nav="twig-${b.id}"${here ? ' aria-current="true"' : ''} aria-label="${tr`${b.name}, ${got} av ${total} nivåer`}">
      <span class="twig__art">${art(b.art)}${all.some(canGrow) ? '<i class="tab__dot"></i>' : ''}</span><span class="twig__name">${b.name}</span></button>`;
  }

  private branch(b: BranchDef): string {
    const all = inBranch(b.id);
    const [got, total] = grownOf(all);
    const last = Math.max(...all.map((m) => m.at[0])), tips = all.find((m) => m.mode)!.at[0];
    return `<section class="branch" style="--accent:${b.color};--steps:${last + 1}" data-branch="${b.id}" aria-label="${b.name}">
      <div class="branch__bed">
        <div class="branch__grow"><header class="branch__head"><b>${b.name}</b><i class="num">${tr`${got} av ${total}`}</i><span>${b.about}</span></header><canvas class="branch__veins" aria-hidden="true"></canvas>
        <span class="branch__tray" style="--s:${tips}"><em>${tr`En i taget`}</em></span>
        ${all.map((m) => this.pod(m)).join('')}</div>
      </div>
    </section>`;
  }

  private pod(m: MetaUpgradeDef): string {
    const lvl = saveStore.getMetaLevel(m.id);
    const offer = metaOffer(m);
    const state = stateOf(m);
    const on = m.id === this.chosen;
    const cls = ['pod', `is-${state}`, on && 'is-chosen', m.mode && 'pod--tip', m.great && 'pod--great', lvl >= m.maxLevel && 'is-full', offer.price && (offer.affordable ? 'is-ripe' : 'is-poor')];
    // One mark in one place says it all: shut, what it costs, on or off, or fully grown.
    const mark = state === 'locked' ? icon('lock') : offer.price ? price(offer.price) : m.mode || m.great ? (state === 'alive' ? tr`På` : tr`Av`) : icon('check');
    return `<button type="button" class="${cls.filter(Boolean).join(' ')}" style="--s:${m.at[0]};--x:${m.at[1]}" data-act="pick" data-arg="${m.id}" data-nav="${m.id}" aria-pressed="${on}">
      <span class="pod__step">${this.mark(m.id)}</span>
      <span class="pod__bulb" data-bulb="${m.id}" style="--ring:${ring(lvl, m.maxLevel)}">${art(m.id)}</span>
      <span class="pod__mark num">${mark}</span><span class="pod__name">${m.name}</span>
    </button>`;
  }

  private detail(): string {
    const m = this.def;
    const lvl = saveStore.getMetaLevel(m.id);
    const max = lvl >= m.maxLevel;
    const now = readSheet();
    const next = max ? now : sheetWithMeta(m.id);
    const other = m.mode && saveStore.modeOf(m.branch) !== m.id ? upgradeById(saveStore.modeOf(m.branch)) : undefined;
    const missing = max ? '' : metaMissing(m);
    const status = m.great ? tr`Storgren` : m.mode ? (lvl ? (saveStore.modeOf(m.branch) === m.id ? tr`Påslagen` : tr`Avslagen`) : tr`Sätt att spela`) : max ? tr`Fullvuxen` : tr`Nivå ${lvl} av ${m.maxLevel}`;
    return `
      <h2>${m.name} ${gradeLabel(m.id)}</h2>
      <p class="graft__status">${branchOf(m.branch).name}<span>${status}</span></p>
      ${this.path ? `<p class="gene-path"><span>${tr`Till ${this.path.goal.name}`}</span><strong>${price({gold:this.path.cost})}</strong></p>` : ''}
      <p class="graft__desc">${m.desc}</p>
      <ul class="graft__gain">
        ${lvl && !m.mode && !m.great ? `<li class="is-now"><small>${tr`Nu`}</small><span>${say(m.shortEffect(lvl))}</span></li>` : ''}
        ${max && !m.mode && !m.great ? '' : `<li class="is-next"><small>${lvl && !m.mode && !m.great ? tr`Nästa` : tr`Ger`}</small><span>${say(m.shortEffect(Math.min(m.maxLevel, lvl + 1)))}</span></li>`}
      </ul>
      ${missing ? `<p class="graft__note">${icon('lock')}<span>${missing}</span></p>` : other ? `<p class="graft__note"><span>${tr`Byter ut ${other.name}. Gratis att byta tillbaka.`}</span></p>` : ''}
      <ul class="sheet">
        ${statRow('hp', now.hp, next.hp)}
        ${statRow('lives', now.lives, next.lives)}
        ${statRow('jump', now.jump, next.jump)}
        ${statRow('speed', now.speed, next.speed)}
        ${statRow('dps', now.dps, next.dps)}
        ${statRow('crit', now.crit, next.crit)}
        ${statRow('tolerance', now.tolerance, next.tolerance)}
      </ul>`;
  }

  private button(): string {
    return offerButton(metaOffer(this.def), 'buy', this.def.id, 'buy');
  }

  // ---------------------------------------------------------------- Life of the tab
  enter(): void {
    this.destination=undefined;
    this.path=undefined;
    this.chosen=saveStore.data.stuntTarget==='hook' && saveStore.modeOf('rope')!=='rm_hook' ? 'rm_hook' : '';
    this.host.doll.setMode('genetics', branchOf(this.def.branch).color);
  }

  mounted(root: HTMLElement): void {
    super.mounted(root);
    mountDoll(root);
    this.unwatch();
    const tree = root.querySelector<HTMLElement>('[data-ref="tree"]')!;
    const beds = [...tree.querySelectorAll<HTMLElement>('.branch')];
    // Ignore the old snap position until the selected branch is visible.
    this.bound = this.def.branch;
    if (!this.inView()) this.goTo(this.def.branch,false);
    this.reveal(false);
    this.veins.clear();
    this.seen.clear();
    for (const bed of beds) {
      const id = bed.dataset.branch as BranchId;
      const pods: Pod[] = inBranch(id).map((m) => ({
        id: m.id, needs: m.needs.map(([n]) => n), state: stateOf(m), el: bed.querySelector<HTMLElement>(`[data-bulb="${m.id}"]`)!,
      }));
      this.veins.set(id, new Veins(bed.querySelector('canvas')!, pods, branchOf(id).color));
    }
    const size = new ResizeObserver(() => {
      for (const v of this.veins.values()) v.measure();
      if (!this.inView()) this.goTo(this.def.branch, false);
      if (this.calm.matches) this.paintVeins(0);
    });
    size.observe(tree);
    this.watch.push(size);

    // Which branch is in the middle decides which chip is lit, and which branches are worth drawing.
    const native = 'onscrollsnapchange' in tree;
    const near = new IntersectionObserver(
      (all) => {
        for (const e of all) {
          const id = (e.target as HTMLElement).dataset.branch as BranchId;
          if (e.isIntersecting) this.seen.add(id);
          else this.seen.delete(id);
          if (!native && e.intersectionRatio > 0.9) this.settle(id);
        }
        if (this.calm.matches) this.paintVeins(0);
      },
      { root: tree, threshold: [0, 0.9] }
    );
    for (const bed of beds) near.observe(bed);
    this.watch.push(near);
    if (native) tree.addEventListener('scrollsnapchange', (e) => this.settle(((e as Event & { snapTargetInline?: HTMLElement }).snapTargetInline?.dataset.branch ?? this.def.branch) as BranchId));

    for (const e of ['pointerdown', 'wheel', 'touchstart']) tree.addEventListener(e, () => (this.bound = ''), { passive: true });
    if (this.fresh) {
      if (!this.calm.matches) this.veins.get(upgradeById(this.fresh)!.branch)!.grow(this.fresh);
      root.querySelector(`[data-arg="${this.fresh}"].pod`)?.classList.add('is-fresh');
      this.fresh = '';
    }
  }

  private unwatch(): void {
    for (const w of this.watch) w.disconnect();
    this.watch = [];
  }

  leave(): void {
    this.unwatch();
  }

  startFocus(): string {
    return this.def.id;
  }

  // ---------------------------------------------------------------- Moving around
  /** What somebody most likely wants here: what the gold is enough for, then what can grow at all. */
  private bestIn(all: readonly MetaUpgradeDef[]): MetaUpgradeDef {
    const cheap = (a: MetaUpgradeDef, b: MetaUpgradeDef) => (metaOffer(a).price?.gold ?? 0) - (metaOffer(b).price?.gold ?? 0);
    return [...all].filter(canGrow).sort(cheap)[0] ?? [...all].filter((m) => metaOffer(m).price).sort(cheap)[0] ?? all[0];
  }

  private goTo(id: BranchId, smooth = true): void {
    const tree = this.root.querySelector<HTMLElement>('[data-ref="tree"]')!;
    const bed = tree.querySelector<HTMLElement>(`[data-branch="${id}"]`)!;
    this.bound = id;
    const left = bed.offsetLeft - (tree.clientWidth - bed.offsetWidth) / 2;
    tree.scrollTo({ left, behavior: smooth && !this.calm.matches ? 'smooth' : 'instant' });
  }

  /** On a narrow sheet the bed is wider than the screen: the pod that is chosen comes to the middle of it. */
  private reveal(smooth = true): void {
    const pod = this.root.querySelector<HTMLElement>(`.pod[data-arg="${this.def.id}"]`), bed = pod?.closest<HTMLElement>('.branch__bed');
    if (!pod || !bed || bed.scrollWidth <= bed.clientWidth + 2) return;
    bed.scrollTo({ left: pod.offsetLeft + pod.offsetWidth / 2 - bed.clientWidth / 2, behavior: smooth && !this.calm.matches ? 'smooth' : 'instant' });
  }

  /** The sheet came to rest on another branch, after a swipe. */
  private settle(id: BranchId): void {
    if (this.bound && id !== this.bound) return;
    this.bound = '';
    if (id === this.def.branch) return;
    // Several fit side by side on a wide screen. What is chosen stays chosen for as long as it is in view.
    if (!this.inView()) this.choose(this.bestIn(inBranch(id)));
  }

  private inView(): boolean {
    const tree = this.root.querySelector<HTMLElement>('[data-ref="tree"]')!.getBoundingClientRect();
    const bed = this.root.querySelector<HTMLElement>(`[data-branch="${this.def.branch}"]`)!.getBoundingClientRect();
    return bed.left >= tree.left - 2 && bed.right <= tree.right + 2;
  }

  private choose(m: MetaUpgradeDef): void {
    if (m.id === this.chosen) return;
    const moved = m.branch !== this.def.branch;
    this.chosen = m.id;
    this.plan();
    const { color } = branchOf(m.branch);
    this.root.querySelectorAll<HTMLElement>('.pod').forEach((p) => {
      const on = p.dataset.arg === m.id;
      p.classList.toggle('is-chosen', on);
      p.querySelector('.pod__step')!.textContent=this.mark(p.dataset.arg!);
      p.setAttribute('aria-pressed', String(on));
    });
    if (moved) {
      this.root.querySelectorAll<HTMLElement>('.twig').forEach((c) => {
        if (c.dataset.arg === m.branch) c.setAttribute('aria-current', 'true');
        else c.removeAttribute('aria-current');
      });
      this.host.doll.setMode('genetics', color);
    }
    this.reveal();
    const ref = (name: string) => this.root.querySelector<HTMLElement>(`[data-ref="${name}"]`)!;
    ref('graft').style.setProperty('--accent', color);
    ref('detail').innerHTML = this.detail();
    ref('detail').scrollTop = 0;
    ref('buy').innerHTML = this.button();
    this.host.doll.demo(m.iconType);
  }

  focus(el: HTMLElement, viaPointer: boolean): void {
    // Keys move the choice. A mouse or a finger chooses by pressing.
    if (viaPointer) return;
    if (el.dataset.act === 'branch') return this.goTo(el.dataset.arg as BranchId);
    if (el.dataset.act !== 'pick') return;
    const m = upgradeById(el.dataset.arg!)!;
    if (m.branch !== this.def.branch) this.goTo(m.branch);
    this.choose(m);
  }

  act(act: string, arg: string): void {
    if (act === 'branch') {
      sfx.playUiMove();
      const id = arg as BranchId;
      if (id !== this.def.branch) this.choose(this.bestIn(inBranch(id)));
      this.goTo(id);
      return;
    }
    const m = upgradeById(arg);
    if (!m) return;
    if (act === 'pick') {
      sfx.playUiMove();
      if (m.branch !== this.def.branch) this.goTo(m.branch);
      this.choose(m);
      if (!this.confirmOffer('buy', arg)) return;
    }
    if ((act === 'pick' || act === 'buy') && arg === this.chosen) this.buy(m);
  }

  private buy(m: MetaUpgradeDef): void {
    const known = saveStore.getMetaLevel(m.id) > 0;
    const res = buyMeta(m.id);
    if (!res.ok) {
      if (res.reason) this.host.refuse(res.reason);
      return;
    }
    if ((m.mode || m.great) && known) sfx.playUiMove();
    else sfx.playSkillUnlock();
    this.host.doll.sync();
    this.fresh = m.id;
    this.refresh();
    if (!known || !m.mode) this.host.doll.celebrate(branchOf(m.branch).color);
    if (res.better) this.host.better(res.better);
  }

  // ---------------------------------------------------------------- Frame
  private paintVeins(dt: number): void {
    for (const id of this.seen) this.veins.get(id)?.draw(this.time, dt);
  }

  update(dt: number): void {
    if (!this.calm.matches) {
      this.time += dt;
      this.paintVeins(dt);
    }
    this.host.doll.update(dt);
    this.host.doll.render();
  }
}
