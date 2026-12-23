import { sfx } from '../audio/AudioEngine';
import { input } from '../input/InputManager';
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
  | 'tut_levelup_draft'
  | 'tut_outpost_station'
  | 'tut_gameover_to_lab'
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
    title: 'Rulla och studsa',
    art: 'npc_kaelen',
    min: 0.4,
    max: 20,
    text: () => `Styr med ${key('move')} och hoppa med ${key('jump')}. Landa på fiendernas huvuden för en flip och högre combo.`,
  },
  tut_lab_fire_recoil: {
    title: 'Skjut neråt',
    art: 'wpn_pistol',
    min: 0.4,
    max: 18,
    text: () => `Skjut med ${key('fire')}. Rekylen lyfter dig, så ett skott neråt är nästan ett extra hopp.`,
  },
  tut_lab_dash: {
    title: 'Dasha',
    art: 'thr_tendons',
    min: 0.4,
    max: 18,
    text: () => `Tryck ${key('dash')} för ett snabbt ryck. Det tar dig genom lådor, kistor och faror.`,
  },
  tut_chest_wood: {
    title: 'En träkista',
    art: 'chest_wood',
    min: 0.5,
    max: 11,
    text: () => 'Rulla in i den, hoppa på den eller skjut den. Guldet är ditt för alltid.',
  },
  tut_key_pickup: {
    title: 'En gruvnyckel',
    art: 'cur_key',
    min: 0.5,
    max: 11,
    text: () => 'Ta den. Med en nyckel öppnar du guldkistor och cyberkistor längre ner.',
  },
  tut_chest_locked: {
    title: 'Den här är låst',
    art: 'chest_gold',
    min: 0.5,
    max: 12,
    text: () => 'Den kräver en nyckel. Guldkistor ger reliker och cyberkistor ger ritningar till nya vapen och implantat.',
  },
  tut_levelup_draft: {
    title: 'Nivå upp',
    art: 'cur_xp',
    target: '#levelup-grid',
    min: 0.5,
    max: 25,
    text: () => 'Välj ett kort. Mutationen gäller resten av dyket, och grönt betyder bättre.',
  },
  tut_outpost_station: {
    title: 'En trygg plats',
    art: 'shop_heal',
    target: '#outpost-shop-grid',
    min: 0.5,
    max: 25,
    text: () => 'Sågtaket väntar här. Kristallerna gäller bara i det här dyket, så handla innan du öppnar luckan.',
  },
  tut_gameover_to_lab: {
    title: 'Du behåller bytet',
    art: 'tab_base',
    target: '#btn-go-lab',
    min: 0.5,
    max: 30,
    text: () => 'Allt guld och alla skärvor följer med hem. Bygg eller köp något, så kommer du längre nästa gång.',
  },
  tut_lab_meta_gold: {
    title: 'Starkare för alltid',
    art: 'tab_genetics',
    target: '#lab-meta-grid',
    min: 0.5,
    max: 25,
    text: () => 'Guld köper uppgraderingar som gäller i alla dyk. Peka på en så visar Vex vad den gör.',
  },
  tut_lab_ripper_tab: {
    title: 'Skarvs operationssal',
    art: 'npc_kaelen',
    target: '#implant-list',
    min: 0.5,
    max: 25,
    text: () => 'Välj en kroppsdel på Vex och sedan vad som ska sitta där. Nya ritningar finns i cyberkistor och hos bossar.',
  },
  tut_shaft_grapple_slam: {
    title: 'Fler rörelser',
    art: 'thr_microjets',
    min: 0.8,
    max: 12,
    text: () => `${key('grapple')} svingar i lyktor, släpp på väg upp. ${key('chrono')} parerar skott och ${key('slam')} ger ett markslag.`,
  },
  tut_shaft_landing: {
    title: 'Du faller för långt',
    art: 'npc_kaelen',
    min: 0.8,
    max: 12,
    text: () => `${key('land')} precis när du tar mark räddar dig. Rakt upp: du hoppar vidare. Snett: du rullar. Missar du kraschar du.`,
  },
  tut_shaft_gear: {
    title: 'Kugghjul',
    art: 'npc_kaelen',
    min: 0.8,
    max: 12,
    text: () => 'De går fram och tillbaka längs skenan. Vänta tills hjulet vänder och släpp dig förbi. Ett bett tar nästan allt du har.',
  },
  tut_air_trick: {
    title: 'Trick i luften',
    art: 'npc_kaelen',
    min: 0.8,
    max: 12,
    text: () => `${key('jump')} en gång till i luften. Spaken framåt, bakåt, upp eller i mitten väljer trick. Landa med tricket klart så får du plasma.`,
  },
  tut_whirl: {
    title: 'Kulsnurr',
    art: 'npc_kaelen',
    min: 0.8,
    max: 12,
    text: () => `${key('whirl')} ett helt varv, så skjuter du åt alla håll på en gång.`,
  },
  tut_shaft_beetle: {
    title: 'Taggar på ryggen',
    art: 'npc_kaelen',
    min: 0.8,
    max: 12,
    text: () => `Landa tungt bredvid skalbaggen, eller gör ett markslag (${key('slam')}), så välter den. Sedan går den att studsa på.`,
  },
  tut_home_pit: {
    title: 'Schakt 9',
    art: 'npc_kaelen',
    min: 0.8,
    max: 14,
    text: () => 'Hoppa ner i det gröna hålet när du är redo. Husen och folket finns kvar när du kommer hem.',
  },
  tut_shaft_door: {
    title: 'En dörr med gyllene skylt',
    art: 'npc_kaelen',
    min: 0.8,
    max: 12,
    text: () => 'Gå in i öppningen i väggen. Där inne finns det du letar efter, och sågarna följer efter.',
  },
  tut_shaft_secret: {
    title: 'En spricka i väggen',
    art: 'chest_cyber',
    min: 0.8,
    max: 12,
    text: () => `Dasha in i den gröna sprickan med ${key('dash')} eller spräng den med dynamit.`,
  },
};

const GAP = 14;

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
    if (this.hasSeen(id) || this.activeStep === id || this.queue.includes(id)) return false;
    // A tip about the menu in front of the player goes before one about the shaft.
    if (this.activeStep && !STEPS[id].target) this.queue.push(id);
    else this.showStep(id);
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
    if (!step.target) this.el.style.transform = '';
    this.place();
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
    saveStore.data.settings.tutorialEnabled = true;
    saveStore.save();
    this.queue = [];
    this.completeCurrent(false);
  }

  /** `ceremony` is true while a reward is shown on top of everything else. */
  update(dt: number, menuOpen: boolean, ceremony = false): void {
    if (!this.activeStep || !this.el) return;
    const step = STEPS[this.activeStep];
    const waiting = ceremony || (menuOpen && !step.target);
    this.el.classList.toggle('is-waiting', waiting);
    if (waiting) return;
    this.timer += dt;
    if (step.target) {
      // A screen that repainted has a new element with the same id.
      if (!this.target?.isConnected) this.refreshActiveContent();
      this.place();
    }
    if (this.timer >= step.max) this.completeCurrent(false);
  }
}

export const coach = new TutorialCoachManager();
