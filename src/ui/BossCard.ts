import { tr } from '../i18n';
import { BOSS_LIGHT } from '../rendering/world/BossArt';

/** What nobody says about them out loud. */
const GOSSIP: readonly string[] = [
  tr`Har inte fått borra på nio år. Det märks.`,
  tr`Tål inte drag. Tål inte någon annan heller.`,
  tr`Har soppa i magen. Den är från i tisdags.`,
  tr`Löser allt med hammare. Hade vänner förut.`,
  tr`Sjunger falskt, men med full övertygelse.`,
  tr`Sjukanmälde sig en gång. Avslog det själv.`,
];

/**
 * Introduce the real boss inside its existing HUD. Arena time owns the entrance,
 * including slow motion and pause. Skipping only hides the flourish.
 */
export class BossCard {
  private readonly met = new Set<number>();
  private showing = false;

  constructor(private readonly bar: HTMLElement, private readonly note: HTMLElement) {}

  show(tier: number): void {
    this.bar.style.setProperty('--boss', BOSS_LIGHT[tier]);
    this.note.textContent = this.met.has(tier) ? '' : GOSSIP[tier];
    this.met.add(tier);
    this.showing = true;
    this.bar.classList.add('arriving');
  }

  clear(): void {
    if (!this.showing) return;
    this.showing = false;
    this.bar.classList.remove('arriving');
  }
}
