import { artUrl } from '../../assets/artFiles';
import { sfx } from '../../audio/AudioEngine';
import { ONE } from '../../audio/One';
import { tr } from '../../i18n';
import { knows, limbs, type MoveId, MOVES, nextMove, stageOf, starsInAll } from '../../rpg/Mastery';
import { art } from '../Art';
import { hints } from '../html';
import { icon } from '../Icons';
import { Screen } from '../Screen';

const STAGES = [tr`Långsamt`, tr`Full fart`, tr`På riktigt`];

/** The school: every move there is, and how far each one has come. */
export class SchoolScreen extends Screen {
  readonly opaque = true;
  private greeted = false;

  startFocus(): string {
    return `move-${(nextMove() ?? MOVES[0]).id}`;
  }

  paint(): void {
    this.el.style.setProperty('--gym', `url("${artUrl('zone-gym')}")`);
    const next = nextMove();
    const all = MOVES.length * 3;
    this.el.innerHTML = `
      <header class="lab-bar">
        <button type="button" class="btn btn--icon" data-act="back" data-nav="back" aria-label="${tr`Tillbaka`}">${icon('back')}</button>
        <h1 class="lab-bar__title">${tr`Skolan`}</h1>
        <span class="school-sum num">${icon('star')}${starsInAll()}/${all}</span>
      </header>
      <main class="school-menu scroll">
        <section class="school-teacher">
          <span class="school-coach" aria-hidden="true"></span>
          <div>
            <p><b>${tr`Ettan`}</b>${!limbs().length ? tr`Kom tillbaka när du har hittat en fot.` : next ? ONE[312] : limbs().length < MOVES.length ? tr`Resten av mig ligger kvar i schaktet. Var rädd om den.` : tr`Du kan allt jag kan. Och du lever. Det är nästan lite irriterande.`}</p>
            ${next ? `<button type="button" class="btn btn--go" data-act="lesson" data-arg="${next.id}" data-nav="next">${icon('play')}<span>${stageOf(next.id) ? tr`Fortsätt: ${next.name}` : tr`Lär dig: ${next.name}`}</span></button>` : ''}
          </div>
        </section>
        <ul class="school-moves">${MOVES.map((m) => {
          const stage = stageOf(m.id);
          if (!knows(m.id)) return `<li><div class="school-move is-locked" style="--move:${m.color}"><span class="school-move__art">${art(m.art)}</span><span class="school-move__text"><b>${m.limb}</b><small>${tr`Ligger någonstans där nere.`}</small></span><span class="school-move__stars">${icon('lock')}</span></div></li>`;
          return `<li><button type="button" class="school-move${stage === 3 ? ' is-mastered' : stage ? ' is-begun' : ''}" style="--move:${m.color}" data-act="lesson" data-arg="${m.id}" data-nav="move-${m.id}">
            <span class="school-move__art">${art(m.art)}</span>
            <span class="school-move__text"><b>${m.name}</b><small>${m.what}</small></span>
            <span class="school-move__stars">${STAGES.map((s, i) => `<i class="${i < stage ? 'is-on' : ''}" title="${s}">${icon('star')}</i>`).join('')}<small>${stage === 3 ? tr`Bemästrad` : stage ? tr`Nästa: ${STAGES[stage].toLowerCase()}` : m.limb}</small></span>
          </button></li>`;
        }).join('')}</ul>
        <section class="school-more">
          <button type="button" class="btn" data-act="stunts" data-nav="stunts"><b>${tr`Stuntskola`}</b><span>${tr`Öva på att svinga och parera i luften.`}</span></button>
          <button type="button" class="btn" data-act="falls" data-nav="falls"><b>${tr`Landningsträning`}</b><span>${tr`Öva långfall utan att förlora liv.`}</span></button>
        </section>
      </main>
      ${hints(['nav', tr`Välj`], ['confirm', tr`Öva`], ['back', tr`Tillbaka`])}`;
  }

  override show(): void {
    super.show();
    if (this.greeted || !nextMove()) return;
    this.greeted = true;
    void sfx.recorded('one-312', { near: true });
  }

  override leave(): void {
    sfx.stopLine();
  }

  act(act: string, arg: string): void {
    if (act === 'back') this.back();
    else if (act === 'lesson') this.host.startLesson(arg as MoveId);
    else if (act === 'stunts') this.host.openStuntSchool();
    else if (act === 'falls') this.host.openFallSchool();
  }

  back(): void {
    this.host.openTitle();
  }
}
