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
import type { UiHost } from '../Screen';
import { DialogScreen } from './DialogScreen';

/** One house in Randen: what it gives, what the next level costs, and the way in. */
export class HouseScreen extends DialogScreen {
  private id: BuildingId = 'genelab';
  private trouble = '';

  constructor(host: UiHost, private close: () => void) {
    super(host, 'house-dialog');
    // A click beside the panel closes it.
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.back();
    });
  }

  prepare(id: BuildingId): void {
    this.id = id;
    this.trouble = '';
  }

  startFocus(): string {
    const { room } = buildingDef(this.id);
    if (!houseOpen(this.id)) return 'back';
    return room && saveStore.getBuildingLevel(this.id) > 0 ? 'enter' : 'build';
  }

  paint(): void {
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
      <div class="house plate plate--riveted">
        <button type="button" class="btn btn--icon house__close" data-act="back" data-nav="back" aria-label="${tr`Stäng`}">${icon('close')}</button>
        <div class="house__art${open && level ? '' : ' is-dark'}">${art(HOUSE_ART[b.id])}</div>
        <div class="house__text">
          <h1 id="house-name">${b.name}</h1>
          ${open ? pips(level, BUILDING_MAX_LEVEL) : ''}
          <p>${open ? b.desc : step?.who ? tr`Här är det mörkt. ${PEOPLE[step.who].name} har nyckeln och är kvar i schaktet.` : tr`Dörren är låst.`}</p>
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
              ? `<button type="button" class="btn btn--gold btn--wide" data-act="lay" data-nav="build"><span>${tr`Lägg in ${num(gold)} guld`}</span><span class="btn__cost">${tr`${num(offer.price!.gold!)} kvar`}</span></button>`
              : open ? offerButton(offer, 'build', b.id, 'build') : ''
          }
          ${b.room && open && level ? `<button type="button" class="btn btn--go" data-act="enter" data-nav="enter" autofocus><span>${tr`Gå in`}</span>${icon('next')}</button>` : ''}
        </footer>
      </div>
      ${hints(['nav', tr`Välj`], ['confirm', tr`Tryck`], ['back', tr`Stäng`])}`;
  }

  act(act: string): void {
    if (act === 'back') this.back();
    else if (act === 'enter') this.host.openLab(buildingDef(this.id).room!);
    else if (act === 'build') this.build();
    else if (act === 'lay') this.lay();
  }

  private build(): void {
    const from = saveStore.getBuildingLevel(this.id) ? 1 : saveStore.getBuildingDone(this.id);
    const res = build(this.id);
    if (!res.ok) {
      // A message in the corner would end up behind the panel.
      this.trouble = res.reason;
      this.host.refuse('');
      this.repaint();
      return;
    }
    this.trouble = '';
    sfx.playDopamineReward('epic');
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
    this.close();
  }
}
