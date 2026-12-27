import { HOUSES } from '../../game/home/Layout';
import type { Build } from '../../game/home/Construction';
import { assemble } from '../../rendering/world/ConstructionArt';
import { worldArt } from '../../rendering/world/WorldArt';
import { sfx } from '../../audio/AudioEngine';
import { celebrateHouse, layHouse } from '../../game/home/Home';
import { tr } from '../../i18n';
import { HOUSE_ART } from '../../rendering/world/HomeArt';
import { saveStore } from '../../rpg/SaveStore';
import { BUILDING_MAX_LEVEL, buildingDef, BuildingId } from '../../rpg/Settlement';
import { PEOPLE } from '../../rpg/catalog/Story';
import { houseOpen, stepOf } from '../../rpg/Story';
import { art } from '../Art';
import { hints, meter, num, offerButton, pips, wallet } from '../html';
import { icon } from '../Icons';
import { build, buildingOffer, layGold } from '../LabEconomy';
import { LivingRoom } from '../LivingRoom';
import type { UiHost } from '../Screen';
import { DialogScreen } from './DialogScreen';

/** One house in Randen: what it gives, what the next level costs, and the way in. */
export class HouseScreen extends DialogScreen {
  private id: BuildingId = 'genelab';
  private trouble = '';
  private room = new LivingRoom();
  /** A level that has been paid for and is being put in place. */
  private growing = false;
  /** The village outside still has to hear about it. */
  private owed: number | null = null;
  private replay: { work: Build; ctx: CanvasRenderingContext2D } | null = null;

  constructor(host: UiHost, private close: () => void) {
    super(host, 'house-dialog');
    // A click beside the panel closes it.
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.back();
    });
  }

  get showing(): BuildingId {
    return this.id;
  }

  prepare(id: BuildingId): void {
    this.replay = null;
    this.growing = false;
    this.owed = null;
    this.id = id;
    this.trouble = '';
  }

  startFocus(): string {
    const { room } = buildingDef(this.id);
    if (!houseOpen(this.id)) return 'back';
    return room && saveStore.getBuildingLevel(this.id) > 0 ? 'enter' : 'build';
  }

  paint(): void {
    this.replay = null;
    const b = buildingDef(this.id);
    const level = saveStore.getBuildingLevel(b.id);
    const open = houseOpen(b.id);
    const step = stepOf(b.id);
    const max = level >= BUILDING_MAX_LEVEL;
    const offer = buildingOffer(b.id);
    const done = saveStore.getBuildingDone(b.id);
    const gold = Math.floor(saveStore.data.gold);
    // Whoever cannot pay for the whole of it lays down what there is.
    const lay = open && !max && !offer.affordable && gold > 0;
    this.el.style.setProperty('--accent', b.color);
    this.el.innerHTML = `
      <div class="house plate plate--riveted${open && level ? ' house--inside' : ''}${this.growing ? ' is-growing' : ''}">
        <button type="button" class="btn btn--icon house__close" data-act="back" data-nav="back" aria-label="${tr`Stäng`}">${icon('close')}</button>
        <div class="house__art${open && level ? '' : ' is-dark'}">${open && level ? `<span class="house__outside">${art(HOUSE_ART[b.id])}</span>` : art(HOUSE_ART[b.id])}
          ${level && !this.growing ? `<button type="button" class="house__replay" data-nav="replay" data-act="replay">${icon('play')}${tr`Se bygget`}</button>` : ''}
        </div>
        <div class="house__text">
          <h1 id="house-name">${b.name}</h1>
          ${open ? pips(level, BUILDING_MAX_LEVEL) : ''}
          <p>${open ? b.desc : step?.who ? tr`Rädda ${PEOPLE[step.who].name} ur schaktet för att börja bygga.` : tr`Tomten är låst.`}</p>
          ${
            open
              ? `<ul class="build__bonus">
                  <li>${icon(level ? 'check' : 'dot')}<span>${tr`Nu`}</span><b>${level ? b.bonus(level * b.perLevel) : tr`Inte byggd än`}</b></li>
                  ${max ? '' : `<li class="is-next">${icon('up')}<span>${tr`Nivå ${level + 1}`}</span><b>${b.bonus((level + 1) * b.perLevel)}</b></li>`}
                </ul>
                ${done && !max ? `<div class="house__laid"><span>${tr`Inlagt`}</span>${meter(done)}<b class="num">${Math.round(done * 100)} %</b></div>` : ''}`
              : `<p class="house__need">${icon('lock')}<span>${step ? tr`${step.goal}, ${step.depth} meter ner.` : ''}</span></p>`
          }
        </div>
        <p class="house__trouble" role="status">${this.trouble}</p>
        <footer class="house__foot">
          ${wallet()}
          ${
            lay
              ? `<button type="button" class="btn btn--gold btn--wide" data-act="lay" data-nav="build"><span>${tr`Lägg in ${num(gold)} guld`}</span><span class="btn__cost">${tr`${num(offer.price!.gold! - gold)} kvar`}</span></button>`
              : open ? offerButton(offer, 'build', b.id, 'build') : ''
          }
          ${b.room && open && level ? `<button type="button" class="btn btn--go" data-act="enter" data-nav="enter" autofocus><span>${tr`Gå in`}</span>${icon('next')}</button>` : ''}
        </footer>
      </div>
      ${hints(['nav', tr`Välj`], ['confirm', tr`Tryck`], ['back', tr`Stäng`])}`;
    if (!open || !level) return this.room.leave();
    this.el.querySelector('.house__art')!.prepend(this.room.el);
    this.room.enter(b.id, this.growing ? level - 1 : level);
  }

  act(act: string): void {
    if (act === 'back') this.back();
    else if (this.growing) return;
    else if (act === 'enter') this.host.openLab(buildingDef(this.id).room!);
    else if (act === 'replay') this.playBuild();
    else if (act === 'build') this.build();
    else if (act === 'lay') this.lay();
  }

  /** Replay the first assembly in the illustration slot. No transaction or world state changes. */
  private playBuild(): void {
    const level = saveStore.getBuildingLevel(this.id);
    if (!level) return;
    // A house with more than walls in it shows how the things got there.
    if (level > 1) {
      this.grow(1, level);
      return;
    }
    if (this.replay) {
      this.replay.work.t = 0;
      return;
    }
    const box = this.el.querySelector<HTMLElement>('.house__art')!;
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.className = 'house__site';
    box.append(canvas);
    this.replay = { work: { id: this.id, tier: 1, t: 0, duration: 5.2, from: 0, to: 1 }, ctx };
  }

  /** One thing after the other, from the floor up. The rest of the panel waits. */
  private grow(from: number, to: number): void {
    this.growing = true;
    this.repaint();
    this.room.enter(this.id, from);
    this.room.build(to, () => {
      this.growing = false;
      sfx.jingle('unlock');
      this.repaint();
    });
  }

  update(dt: number): void {
    this.room.step(dt);
    if (!this.replay) return;
    const { ctx, work } = this.replay;
    work.t += dt;
    if (work.t >= work.duration + .5) {
      this.leave();
      return;
    }
    const o = HOUSES.find(o => o.id === work.id)!;
    const id = HOUSE_ART[o.id];
    const stamp = worldArt.stamp(id, o.size);
    if (!stamp) return;
    ctx.clearRect(0, 0, 640, 512);
    ctx.save();
    ctx.translate(320, 466);
    ctx.scale(420 / o.size, 420 / o.size);
    assemble(ctx, o, stamp, id, work, buildingDef(o.id).color, work.t);
    ctx.restore();
  }

  leave(): void {
    this.room.leave();
    this.growing = false;
    this.replay?.ctx.canvas.remove();
    this.replay = null;
  }

  private build(): void {
    const from = saveStore.getBuildingDone(this.id);
    const res = build(this.id);
    if (!res.ok) {
      // A message in the corner would end up behind the panel.
      this.trouble = res.reason;
      this.host.refuse('');
      this.repaint();
      return;
    }
    this.trouble = '';
    sfx.ui('buy', .8);
    const level = saveStore.getBuildingLevel(this.id);
    // The first level is walls, and walls go up outside. After that it is what is inside that counts.
    if (level > 1) {
      this.owed = from;
      this.grow(level - 1, level);
      return;
    }
    // The house goes up in the village, so the panel steps aside.
    this.close();
    celebrateHouse(this.host.sim, this.id, from);
  }

  private lay(): void {
    const from = saveStore.getBuildingDone(this.id);
    if (!layGold(this.id).ok) return;
    sfx.playDopamineReward('standard');
    this.close();
    layHouse(this.host.sim, this.id, from);
  }

  back(): void {
    const { owed } = this;
    this.owed = null;
    this.close();
    if (owed !== null) celebrateHouse(this.host.sim, this.id, owed);
  }
}
