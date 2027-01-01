import { sfx } from '../audio/AudioEngine';
import { tr } from '../i18n';
import { input } from '../input/InputManager';
import { type MoveId, schooled } from '../rpg/Mastery';
import { saveStore } from '../rpg/SaveStore';
import { art } from './Art';
import { key } from './html';

export type TutorialStepId =
  | 'tut_lab_move_jump'
  | 'tut_lab_fire_recoil'
  | 'tut_lab_dash'
  | 'tut_chest_wood'
  | 'tut_key_pickup'
  | 'tut_chest_locked'
  | 'tut_outpost_station'
  | 'tut_lab_meta_gold'
  | 'tut_lab_ripper_tab'
  | 'tut_shaft_grapple_slam'
  | 'tut_shaft_beetle'
  | 'tut_shaft_landing'
  | 'tut_shaft_gear'
  | 'tut_air_trick'
  | 'tut_whirl'
  | 'tut_shaft_secret'
  | 'tut_home_pit'
  | 'tut_shaft_door';

interface Step {
  title: string;
  art: string;
  /** Element on a menu that the tip points at. Without one the tip sits at the bottom of the shaft. */
  target?: string;
  /** Seconds before doing the thing counts as having learned it. */
  min: number;
  max: number;
  text: () => string;
}

const STEPS: Record<TutorialStepId, Step> = {
  tut_lab_move_jump: {
    title: tr`Rulla och studsa`,
    art: 'npc_kaelen',
    min: 0.4,
    max: 20,
    text: () => tr`Styr med ${key('move')} och hoppa med ${key('jump')}. Landa på fiendernas huvuden för en flip och högre combo.`,
  },
  tut_lab_fire_recoil: {
    title: tr`Skjut neråt`,
    art: 'wpn_pistol',
    min: 0.4,
    max: 18,
    text: () => tr`Skjut med ${key('fire')}. Rekylen lyfter dig, så ett skott neråt är nästan ett extra hopp.`,
  },
  tut_lab_dash: {
    title: tr`Dasha`,
    art: 'thr_tendons',
    min: 0.4,
    max: 18,
    text: () => tr`Tryck ${key('dash')} för ett snabbt ryck. Det tar dig genom lådor, kistor och faror.`,
  },
  tut_chest_wood: {
    title: tr`En träkista`,
    art: 'chest_wood',
    min: 0.5,
    max: 11,
    text: () => tr`Rulla in i den, hoppa på den eller skjut den. Guldet är ditt för alltid.`,
  },
  tut_key_pickup: {
    title: tr`En gruvnyckel`,
    art: 'cur_key',
    min: 0.5,
    max: 11,
    text: () => tr`Ta den. Med en nyckel öppnar du guldkistor och cyberkistor längre ner.`,
  },
  tut_chest_locked: {
    title: tr`Den här är låst`,
    art: 'chest_gold',
    min: 0.5,
    max: 12,
    text: () => tr`Den kräver en nyckel. Guldkistor ger reliker och cyberkistor ger ritningar till nya vapen och implantat.`,
  },
  tut_outpost_station: {
    title: tr`En trygg plats`,
    art: 'shop_heal',
    target: '#outpost-shop-grid',
    min: 0.5,
    max: 25,
    text: () => tr`Sågtaket väntar här. Kristallerna gäller bara i det här dyket, så handla innan du öppnar luckan.`,
  },
  tut_lab_meta_gold: {
    title: tr`Starkare för alltid`,
    art: 'tab_genetics',
    target: '#lab-meta-grid',
    min: 0.5,
    max: 25,
    text: () => tr`Guld får trädet att växa, och det som har vuxit gäller i alla dyk. Tryck på en kapsel så visar Vex vad den gör.`,
  },
  tut_lab_ripper_tab: {
    title: tr`Skarvs operationssal`,
    art: 'npc_kaelen',
    target: '#implant-list',
    min: 0.5,
    max: 25,
    text: () => tr`Välj en kroppsdel på Vex och sedan vad som ska sitta där. Nya ritningar finns i cyberkistor och hos bossar.`,
  },
  tut_shaft_grapple_slam: {
    title: tr`Fler rörelser`,
    art: 'thr_microjets',
    min: 0.8,
    max: 12,
    text: () => tr`${key('grapple')} svingar i lyktor, släpp på väg upp. ${key('chrono')} parerar skott och ${key('slam')} ger ett markslag.`,
  },
  tut_shaft_landing: {
    title: tr`Du faller för långt`,
    art: 'npc_kaelen',
    min: 0.8,
    max: 12,
    text: () => tr`${key('land')} strax före marken, och ${key('catch')} i samma stund som du slår i. Båda spakarna upp vid marken går också. Hoppknappen räddar bara hälften.`,
  },
  tut_shaft_gear: {
    title: tr`Kugghjul`,
    art: 'npc_kaelen',
    min: 0.8,
    max: 12,
    text: () => tr`De går fram och tillbaka längs skenan. Vänta tills hjulet vänder och släpp dig förbi. Ett bett tar nästan allt du har.`,
  },
  tut_air_trick: {
    title: tr`Trick i luften`,
    art: 'npc_kaelen',
    min: 0.8,
    max: 12,
    text: () => tr`${key('jump')} en gång till i luften. Spaken framåt, bakåt, upp eller i mitten väljer trick. Landa med tricket klart så får du plasma.`,
  },
  tut_whirl: {
    title: tr`Kulsnurr`,
    art: 'npc_kaelen',
    min: 0.8,
    max: 12,
    text: () => tr`${key('whirl')} ett helt varv, så skjuter du åt alla håll på en gång.`,
  },
  tut_shaft_beetle: {
    title: tr`Taggar på ryggen`,
    art: 'npc_kaelen',
    min: 0.8,
    max: 12,
    text: () => tr`Landa tungt bredvid skalbaggen, eller gör ett markslag (${key('slam')}), så välter den. Sedan går den att studsa på.`,
  },
  tut_home_pit: {
    title: tr`Schakt 9`,
    art: 'npc_kaelen',
    min: 0.8,
    max: 14,
    text: () => tr`Hoppa ner i det gröna hålet när du är redo. Husen och folket finns kvar när du kommer hem.`,
  },
  tut_shaft_door: {
    title: tr`En dörr in i berget`,
    art: 'npc_kaelen',
    min: 0.8,
    max: 12,
    text: () => tr`${input.device === 'kb' ? tr`Tryck ${key('interact')} vid dörren eller rulla rakt in` : tr`Tryck på knappen över dörren, eller håll vänster spak rakt upp`}. Där inne finns bytet, men sågarna följer efter.`,
  },
  tut_shaft_secret: {
    title: tr`En spricka i väggen`,
    art: 'chest_cyber',
    min: 0.8,
    max: 12,
    text: () => tr`Dasha in i den gröna sprickan med ${key('dash')} eller spräng den med dynamit.`,
  },
};

const GAP = 14;
/** Said together before the first dive, one after the other. Every other tip about the shaft waits for the next time it fits. */
/** Tips about a move, and the lesson that makes them needless. */
const TAUGHT: Partial<Record<TutorialStepId, MoveId>> = {
  tut_lab_move_jump: 'hop', tut_lab_fire_recoil: 'shoot', tut_lab_dash: 'dash', tut_shaft_grapple_slam: 'rope', tut_shaft_landing: 'land', tut_air_trick: 'flip', tut_whirl: 'whirl',
};
const IN_ORDER: readonly TutorialStepId[] = ['tut_lab_move_jump', 'tut_home_pit'];

/** How much it matters that a tip leaves this part of a page free. A locked room can wait. */
function weightOf(e: Element): number {
  if (e.classList.contains('is-locked')) return 0.2;
  if (e.tagName === 'P') return 1;
  return e.tagName === 'BUTTON' ? 4 : 2;
}

/** Short tips the first time something new shows up. Never more than one at a time. */
export class TutorialCoachManager {
  public activeStep: TutorialStepId | null = null;
  private timer = 0;
  private queue: TutorialStepId[] = [];
  private el: HTMLElement | null = null;
  private target: HTMLElement | null = null;
  private placed = '';
  /** Somebody talks on the radio, in the same spot. */
  private hushed = false;

  init(): void {
    this.el = document.getElementById('coach-bubble');
    this.el?.addEventListener('click', () => this.completeCurrent(true));
    input.onDeviceChange(() => this.refreshActiveContent());
  }

  hasSeen(id: TutorialStepId): boolean {
    return saveStore.data.tutorialsSeen.includes(id);
  }

  tryTrigger(id: TutorialStepId): boolean {
    if (saveStore.data.settings.tutorialEnabled === false) return false;
    if (saveStore.data.settings.beginner && (TAUGHT[id] || id === 'tut_home_pit')) return false;
    const move = TAUGHT[id];
    if (move && schooled(move)) return false;
    if (this.hasSeen(id) || this.activeStep === id || this.queue.includes(id)) return false;
    // A tip about the menu in front of the player goes before one about the shaft. In the shaft
    // there is one voice at a time, and a tip that had to wait would come when the thing is gone.
    if (!STEPS[id].target) {
      if (this.activeStep && IN_ORDER.includes(id)) {
        this.queue.push(id);
        return true;
      }
      if (this.activeStep || (this.hushed && !IN_ORDER.includes(id))) return false;
    }
    this.showStep(id);
    return true;
  }

  private showStep(id: TutorialStepId): void {
    if (!this.hasSeen(id)) {
      saveStore.data.tutorialsSeen.push(id);
      saveStore.save();
    }
    // Without a page (the bots) there is nothing to show, but the tip is still used up.
    if (!this.el) return;
    this.unmark();
    this.activeStep = id;
    this.timer = 0;
    this.refreshActiveContent();
    this.el.classList.add('show');
    sfx.playUiHover();
  }

  private unmark(): void {
    this.target?.classList.remove('is-coached');
    this.target = null;
    this.placed = '';
  }

  refreshActiveContent(): void {
    if (!this.activeStep || !this.el) return;
    const step = STEPS[this.activeStep];
    this.el.innerHTML = `${art(step.art)}<div><b>${step.title}</b><p>${step.text()}</p></div>`;
    this.el.classList.toggle('coach--shaft', !step.target);
    if (step.target && !this.target?.isConnected) {
      this.target = document.querySelector<HTMLElement>(step.target);
      this.target?.classList.add('is-coached');
    }
    this.el.style.cssText = '';
    if (step.target) this.place();
    else this.settle();
  }

  /** Where the radio talks: that spot is kept clear of the way ahead on every screen. */
  private settle(): void {
    const radio = document.querySelector<HTMLElement>('.hud-comms');
    if (!this.el || !radio || document.documentElement.classList.contains('at-home')) return;
    const r = radio.getBoundingClientRect();
    const low = r.top > innerHeight / 2;
    const spot = `${low ? innerHeight - r.bottom : r.top} ${low}`;
    if (spot === this.placed) return;
    this.placed = spot;
    const side = document.documentElement.matches('.is-upright, .in-side') ? '' : `${radio.offsetParent!.getBoundingClientRect().left + radio.offsetLeft}px`;
    Object.assign(this.el.style, {
      top: low ? 'auto' : `${r.top}px`,
      bottom: low ? `${innerHeight - r.bottom}px` : 'auto',
      left: side,
      transform: side && 'none',
    });
  }

  /** Vex went through a door: a tip about the place behind means nothing any more. */
  leavePlace(): void {
    if (this.activeStep && !STEPS[this.activeStep].target) this.completeCurrent(false);
  }

  /** Next to the thing it talks about, wherever it hides the least. */
  private place(): void {
    if (!this.target || !this.el) return;
    const t = this.target.getBoundingClientRect();
    if (t.width < 1) return;
    const w = this.el.offsetWidth;
    const h = this.el.offsetHeight;
    const situation = `${t.x | 0} ${t.y | 0} ${t.width | 0} ${t.height | 0} ${w} ${h} ${innerWidth} ${innerHeight}`;
    if (situation === this.placed) return;
    this.placed = situation;

    const midX = t.left + t.width / 2 - w / 2;
    const midY = t.top + t.height / 2 - h / 2;
    const right = innerWidth - w - GAP;
    const inset = (side: string) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(side)) || 0;
    const top = GAP + inset('--inset-t');
    const bottom = innerHeight - h - GAP - inset('--inset-b');
    // Best first: an equal amount of cover goes to the earlier spot.
    const spots = [
      [t.right + GAP, midY],
      [midX, t.top - GAP - h],
      [midX, t.bottom + GAP],
      [t.left - GAP - w, midY],
      [midX, bottom],
      [(innerWidth - w) / 2, bottom],
      [right, bottom],
      [GAP, bottom],
      [midX, top],
      [right, top],
    ];
    // Upright there is seldom room beside the target: look for a gap all the way down the page.
    if (innerHeight > innerWidth) for (let k = 1; k < 60; k++) spots.push([(innerWidth - w) / 2, top + ((bottom - top) * k) / 60]);
    const taken = [...document.querySelectorAll('.show [data-nav], .show button, .show h1, .show h2, .show h3, .show p, .show [data-keep]')]
      .filter((e) => !this.el!.contains(e))
      .map((e) => ({ r: e.getBoundingClientRect(), weight: weightOf(e) }));
    let best = Infinity;
    let at = '';
    for (const [sx, sy] of spots) {
      const x = Math.round(Math.max(GAP, Math.min(right, sx)));
      const y = Math.round(Math.max(top, Math.min(bottom, sy)));
      let hidden = 0;
      for (const { r, weight } of taken) {
        const ox = Math.min(x + w, r.right) - Math.max(x, r.left);
        const oy = Math.min(y + h, r.bottom) - Math.max(y, r.top);
        if (ox > 0 && oy > 0) hidden += ox * oy * weight;
      }
      if (hidden < best) {
        best = hidden;
        at = `translate(${x}px,${y}px)`;
      }
      if (hidden === 0) break;
    }
    this.el.style.transform = at;
  }

  completeIfActive(id: TutorialStepId, nextId?: TutorialStepId): void {
    if (this.activeStep === id && this.timer >= STEPS[id].min) {
      this.completeCurrent(false);
      if (nextId) this.tryTrigger(nextId);
    } else if (nextId && this.hasSeen(id) && !this.hasSeen(nextId)) {
      this.tryTrigger(nextId);
    }
  }

  completeCurrent(playSound = false): void {
    if (!this.activeStep) return;
    this.activeStep = null;
    this.unmark();
    this.el?.classList.remove('show');
    if (playSound) sfx.playUiMove();
    const next = this.queue.shift();
    if (next) this.showStep(next);
  }

  /** Menu tips end with the menu. Tips about the shaft wait while a menu is open. */
  leaveMenu(): void {
    if (this.activeStep && STEPS[this.activeStep].target) this.completeCurrent(false);
  }

  resetAllTutorials(): void {
    saveStore.data.tutorialsSeen = [];
    saveStore.data.guidedFalls = 0;
    saveStore.data.settings.tutorialEnabled = true;
    saveStore.save();
    this.queue = [];
    this.completeCurrent(false);
  }

  /** `ceremony` is true while a reward is shown on top of everything else. */
  update(dt: number, menuOpen: boolean, ceremony = false, radio = false): void {
    this.hushed = radio;
    if (!this.activeStep || !this.el) return;
    const step = STEPS[this.activeStep];
    const waiting = ceremony || ((menuOpen || radio) && !step.target);
    this.el.classList.toggle('is-waiting', waiting);
    if (waiting) return;
    // With Vex behind it the tip is see-through and hard to read: that time hardly counts.
    this.timer += this.el.classList.contains('is-over-vex') ? dt * 0.3 : dt;
    if (step.target) {
      // A screen that repainted has a new element with the same id.
      if (!this.target?.isConnected) this.refreshActiveContent();
      this.place();
    } else this.settle();
    if (this.timer >= step.max) this.completeCurrent(false);
  }
}

export const coach = new TutorialCoachManager();
