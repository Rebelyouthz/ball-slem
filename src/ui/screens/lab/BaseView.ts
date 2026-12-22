import { sfx } from '../../../audio/AudioEngine';
import { saveStore } from '../../../rpg/SaveStore';
import { BUILDING_MAX_LEVEL, buildingDef, BuildingId, BUILDINGS } from '../../../rpg/Settlement';
import { art } from '../../Art';
import { heading, offerButton, pips, price } from '../../html';
import { icon } from '../../Icons';
import { baseProgress, build, buildingOffer } from '../../LabEconomy';
import { LabView } from './LabView';

/** The houses at the mouth of the shaft, drawn live behind the panel. */
export class BaseView extends LabView {
  readonly seeThrough = true;
  private selected: BuildingId = 'clinic';
  private signs: { id: BuildingId; el: HTMLElement; half: number; x: number; y: number }[] = [];
  /** Signs stay below the tabs, also for houses that reach the top edge. */
  private signTop = 0;
  /** Window height at the last measurement. */
  private seenAt = 0;
  private panel!: HTMLElement;

  /** Sizes are only known once the screen is on the page. */
  private measure(): void {
    this.seenAt = innerHeight;
    for (const s of this.signs) s.half = s.el.offsetWidth / 2 + 8;
    const panel = this.panel.getBoundingClientRect();
    const upright = panel.width > innerWidth * 0.8;
    const top = upright ? this.panel.parentElement!.getBoundingClientRect().top : panel.top;
    this.signTop = top + Math.max(0, ...this.signs.map((s) => s.el.offsetHeight));
    this.host.scene.setStage(top, upright ? panel.top : innerHeight);
  }

  enter(): void {
    const next = BUILDINGS.find((b) => buildingOffer(b.id).affordable && buildingOffer(b.id).price);
    if (next) this.selected = next.id;
    this.host.scene.setView('base');
    this.host.scene.setLevels(saveStore.data.settlement);
  }

  startFocus(): string {
    return `bld-${this.selected}`;
  }

  html(): string {
    const p = baseProgress();
    return `
      <div class="base">
        <section class="build plate">
          ${heading(art('tab_base'), 'Bygg ut basen', `${p.built}/${p.total}`, 2)}
          <div class="build__list scroll" data-keep="build">
            ${BUILDINGS.map((b) => {
              const lvl = saveStore.getBuildingLevel(b.id);
              const offer = buildingOffer(b.id);
              const on = b.id === this.selected;
              return `<button type="button" class="row${on ? ' is-on' : ''}" aria-pressed="${on}" style="--accent:${b.color}" data-act="select" data-arg="${b.id}" data-nav="bld-${b.id}">
                <span class="row__art">${art(`bld_${b.id}`, '', b.icon)}</span>
                <span class="row__text"><b>${b.name}</b>${pips(lvl, BUILDING_MAX_LEVEL)}</span>
                <span class="row__state num${offer.affordable ? '' : ' is-poor'}">${offer.price ? price(offer.price) : icon('check')}</span></button>`;
            }).join('')}
          </div>
          <div class="build__detail" data-ref="detail">${this.detail()}</div>
        </section>
        <div class="signs" aria-hidden="true">
          ${BUILDINGS.map((b) => `<button type="button" tabindex="-1" class="sign" style="--accent:${b.color}" data-act="select" data-arg="${b.id}"><b>${b.name}</b>${pips(saveStore.getBuildingLevel(b.id), BUILDING_MAX_LEVEL)}</button>`).join('')}
        </div>
      </div>`;
  }

  private detail(): string {
    const b = buildingDef(this.selected);
    const lvl = saveStore.getBuildingLevel(b.id);
    const max = lvl >= BUILDING_MAX_LEVEL;
    return `
      <h3 class="build__name">${b.name}</h3>
      <p class="build__desc">${b.desc}</p>
      <ul class="build__bonus">
        <li>${icon('check')}<span>Nu</span><b>${lvl ? b.bonus(lvl * b.perLevel) : 'Inte byggd än'}</b></li>
        ${max ? '' : `<li class="is-next">${icon('up')}<span>Nivå ${lvl + 1}</span><b>${b.bonus((lvl + 1) * b.perLevel)}</b></li><li class="build__stage">${b.stages[lvl]}</li>`}
      </ul>
      <div class="build__actions">
        ${offerButton(buildingOffer(b.id), 'build', b.id, 'build')}
        ${b.room ? `<button type="button" class="btn btn--ghost" data-act="enter" data-arg="${b.room}" data-nav="enter">${b.roomLabel}${icon('next')}</button>` : ''}
      </div>`;
  }

  mounted(root: HTMLElement): void {
    super.mounted(root);
    this.signs = [...root.querySelectorAll<HTMLElement>('.sign')].map((el) => ({ id: el.dataset.arg as BuildingId, el, half: 0, x: -1, y: -1 }));
    this.panel = root.querySelector<HTMLElement>('.build')!;
    this.mark(this.selected);
  }

  private mark(id: BuildingId): void {
    this.host.scene.highlight(id);
    for (const s of this.signs) {
      s.el.classList.toggle('is-on', s.id === id);
      // The chosen one carries its name and may be wider.
      s.half = 0;
    }
  }

  private select(id: BuildingId): void {
    this.selected = id;
    this.root.querySelectorAll<HTMLElement>('.build .row').forEach((r) => r.classList.toggle('is-on', r.dataset.arg === id));
    this.root.querySelector('[data-ref="detail"]')!.innerHTML = this.detail();
    this.mark(id);
  }

  focus(el: HTMLElement, viaPointer: boolean): void {
    if (el.dataset.act !== 'select') return;
    if (viaPointer) this.mark(el.dataset.arg as BuildingId);
    else this.select(el.dataset.arg as BuildingId);
  }

  act(act: string, arg: string, el: HTMLElement): void {
    if (act === 'enter') {
      this.host.openLab(arg as never);
      return;
    }
    if (act === 'select' && (arg !== this.selected || el.classList.contains('sign'))) {
      sfx.playUiMove();
      this.select(arg as BuildingId);
      this.root.querySelector(`.build .row[data-arg="${arg}"]`)?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (act !== 'select' && act !== 'build') return;
    const id = this.selected;
    const res = build(id);
    if (!res.ok) {
      this.host.refuse(res.reason);
      return;
    }
    sfx.playDopamineReward('epic');
    this.host.scene.setLevels(saveStore.data.settlement);
    this.host.scene.celebrateBuild(id);
    this.refresh();
  }

  update(): void {
    if (this.signs[0]?.half === 0 || this.seenAt !== innerHeight) this.measure();
    for (const s of this.signs) {
      const p = this.host.scene.anchorOf(s.id);
      const x = Math.max(s.half, Math.min(innerWidth - s.half, p.x));
      const y = Math.max(this.signTop, p.y);
      if (Math.abs(x - s.x) < 0.4 && Math.abs(y - s.y) < 0.4) continue;
      s.x = x;
      s.y = y;
      s.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
    }
  }

  leave(): void {
    this.host.scene.highlight(null);
  }
}
