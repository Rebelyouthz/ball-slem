import type { Sprint } from '../race/Online';
import type { GameSimulation } from '../game/GameSimulation';
import type { RewardShowcasePayload } from '../core/EventBus';
import type { SurfaceScene } from '../rendering/SurfaceScene';
import type { FocusNav } from './FocusNav';
import type { Paperdoll } from './Paperdoll';
import type { Toasts } from './Toasts';

export type LabTab = 'meta' | 'armory' | 'ripper' | 'classes' | 'story' | 'rewards';
export type CodexTab = 'emblems' | 'profile' | 'tricks' | 'bestiary' | 'relics' | 'memories';

/** What a screen may ask of the interface around it. */
export interface UiHost {
  readonly sim: GameSimulation;
  readonly nav: FocusNav;
  readonly toasts: Toasts;
  readonly scene: SurfaceScene;
  readonly doll: Paperdoll;
  openHunt(): void;
  startSprint(s: Sprint): void;
  startRun(daily: boolean): void;
  openFall(): void;
  /** The two last chapters: what was signed, and the way home with Elva. */
  playSigned(again?: boolean, then?: () => void): void;
  playTree(again?: boolean): void;
  playHomecoming(again?: boolean, then?: () => void): void;
  startFall(): void;
  resumeRun(): void;
  openTitle(): void;
  /** Randen, the village where every dive starts. */
  openHome(): void;
  rideCart(again?: boolean): void;
  operate(again?: boolean): void;
  tuneRadio(again?: boolean): void;
  walkStreet(): void;
  bePipe(again?: boolean): void;
  stampPapers(again?: boolean): void;
  rollCredits(again?: boolean): void;
  lastNight(again?: boolean): void;
  teachNova(again?: boolean): void;
  startPrologue(again?: boolean): void;
  openLab(tab: LabTab): void;
  openCodex(tab: CodexTab): void;
  playMemory(id: string): void;
  playLetter(id: string): void;
  replayStory(index: number, continuous?: boolean):void;
  openSettings(): void;
  openContract(): void;
  openStuntSchool(): void;
  openFallSchool(): void;
  openSchool(): void;
  startLesson(id: import('../rpg/Mastery').MoveId): void;
  /** Closes the current blocking screen and lets the run continue. */
  closeRunScreen(): void;
  celebrate(payload: RewardShowcasePayload): void;
  /** Something has become better: the short scene that every upgrade has. */
  better(b: import('./UpgradeShow').Better): void;
  /** Turns the live surface scene behind the menus on or off. */
  showSurface(on: boolean): void;
  refreshHud(): void;
  /** A purchase or choice went wrong: sound and a short reason. */
  refuse(reason: string): void;
}

/**
 * One full-window screen. The controller shows one at a time, sends it clicks on `data-act`
 * elements, focus changes and shoulder buttons, and calls `update` while it is open.
 */
export abstract class Screen {
  readonly el: HTMLElement;
  /** True when nothing of the game can be seen behind this screen. */
  readonly opaque: boolean = false;

  constructor(
    protected host: UiHost,
    id: string
  ) {
    this.el = document.getElementById(id)!;
  }

  show(): void {
    this.el.classList.add('show');
  }
  hide(): void {
    this.el.classList.remove('show');
  }

  /** Builds the markup. Called on open and whenever something it shows has changed. */
  abstract paint(): void;
  /** `data-nav` key that starts focused. */
  startFocus(): string | undefined {
    return undefined;
  }
  act(_act: string, _arg: string, _el: HTMLElement): void {}
  focus(_el: HTMLElement, _viaPointer: boolean): void {}
  back(): void {}
  tab(_dir: 1 | -1): void {}
  /** Any other button, for example 1/2/3 on the level-up cards. */
  keys(): void {}
  update(_dt: number): void {}
  leave(): void {}

  repaint(): void {
    this.paint();
    this.host.nav.refresh();
  }
}
