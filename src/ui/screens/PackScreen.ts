import { sfx } from '../../audio/AudioEngine';
import { midway, tr } from '../../i18n';
import { pack, packedNow, packRoom, PACKS } from '../../rpg/Pack';
import { saveStore } from '../../rpg/SaveStore';
import { BUILDINGS, BuildingId, buildingDef } from '../../rpg/Settlement';
import { houseOpen } from '../../rpg/Story';
import { art } from '../Art';
import { hints } from '../html';
import { icon } from '../Icons';
import type { UiHost } from '../Screen';
import { DialogScreen } from './DialogScreen';

/** The crate by the shaft: one thing from every house, and room for a few of them. */
export class PackScreen extends DialogScreen {
  constructor(host: UiHost, private close: () => void) {
    super(host, 'pack-dialog');
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.back();
    });
  }

  startFocus(): string {
    return `pack-${packedNow()[0] ?? BUILDINGS.find((b) => saveStore.getBuildingLevel(b.id))?.id}`;
  }

  paint(): void {
    const room = packRoom();
    const now = packedNow();
    const lab = saveStore.getBuildingLevel('genelab');
    this.el.innerHTML = `
      <div class="pack plate plate--riveted">
        <button type="button" class="btn btn--icon house__close" data-act="back" data-nav="back" aria-label="${tr`Stäng`}">${icon('close')}</button>
        <header class="pack__head">
          <h1 id="pack-title">${tr`Packa inför dyket`}</h1>
          <p>${room === 1 ? tr`Välj en sak att ta med.` : tr`Välj ${room === 2 ? tr`två` : tr`tre`} saker att ta med.`} ${lab < 3 ? tr`Genlabbet på nivå ${Math.max(2, lab + 1)} ger plats för en till.` : ''}</p>
        </header>
        <ul class="pack__items">${BUILDINGS.map((b) => this.item(b.id, now.includes(b.id))).join('')}</ul>
        <footer class="pack__foot">
          <span class="pack__room" aria-hidden="true">${Array.from({ length: room }, (_, i) => `<i>${now[i] ? art(PACKS[now[i]].art) : ''}</i>`).join('')}</span>
          <button type="button" class="btn btn--go" data-act="back" data-nav="done"><span>${tr`Klart`}</span>${icon('check')}</button>
        </footer>
      </div>
      ${hints(['nav', tr`Välj`], ['confirm', tr`Packa`], ['back', tr`Klart`])}`;
  }

  private item(id: BuildingId, on: boolean): string {
    const p = PACKS[id];
    const b = buildingDef(id);
    if (!saveStore.getBuildingLevel(id)) {
      return `<li class="packed is-locked">${art(p.art, 'packed__art')}<span><b>${houseOpen(id) ? tr`Bygg ${midway(b.name)}` : tr`Ingen är hemma där än`}</b><small>${p.text}</small></span>${icon('lock')}</li>`;
    }
    return `<li><button type="button" class="packed" style="--accent:${b.color}" data-act="pack" data-arg="${id}" data-nav="pack-${id}" aria-pressed="${on}">
      ${art(p.art, 'packed__art')}<span><b>${p.name}</b><small>${p.text}</small></span><i class="packed__tick">${on ? icon('check') : ''}</i>
    </button></li>`;
  }

  act(act: string, arg: string): void {
    if (act === 'back') return this.back();
    if (act !== 'pack') return;
    pack(arg as BuildingId);
    sfx.playUiMove();
    this.repaint();
  }

  back(): void {
    this.close();
  }
}
