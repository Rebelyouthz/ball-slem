import { completedPairs } from '../../rpg/CardPairs';
import { saveStore } from '../../rpg/SaveStore';
import { stuntCard } from '../../game/dive/Stunts';
import { buildGoal, buildPath } from '../../rpg/Build';
import { grade } from '../../rpg/Grade';
import { sfx } from '../../audio/AudioEngine';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { rpg } from '../../rpg/Progression';
import { SkillNodeDef } from '../../rpg/catalog/Skills';
import { getSkillStatLines } from '../../rpg/StatLines';
import { mutationArt } from '../Art';
import { hints, key, statList } from '../html';
import { icon } from '../Icons';
import { Screen, UiHost } from '../Screen';
import { coach } from '../TutorialCoach';
import { HP } from '../../rpg/Vitality';

const REROLL_COST = 10;
const LEAVE_SECONDS = 0.46;

/** Three mutations, one choice. The picked card lights up and the dive goes on by itself. */
export class LevelUpScreen extends Screen {
  private level = 1;
  private leaving = 0;
  private rerolled = false;

  constructor(host: UiHost) {
    super(host, 'levelup-modal');
  }

  prepare(level: number): void {
    this.level = level;
    this.leaving = 0;
    this.rerolled = false;
  }

  startFocus(): string {
    return `card-${Math.min(1, rpg.pendingSkillChoices.length - 1)}`;
  }

  paint(): void {
    const cards = rpg.pendingSkillChoices;
    const goal = this.host.sim.isDailyRun || this.host.sim.race ? null : buildGoal(rpg.unlockedSkills);
    const need = goal && stuntCard(saveStore.data.stuntTarget);
    const path = need ? buildPath([need]) : [];
    const canReroll = !this.rerolled && rpg.canRedraw();
    this.el.innerHTML = `
      <div class="draft">
        <header class="draft__head">
          <h2>${this.level ? `${tr`Nivå`} <b class="num">${this.level}</b>` : tr`Kaelens provrör`}</h2>
          <p>${tr`Välj en mutation för resten av dyket.`}${this.level ? ` ${tr`Du fick också`} <b>+${HP.level} max HP</b> ${tr`och`} <b>+${HP.levelHeal} HP</b>.` : tr` Skaka väl, svälj fort.`}</p>
        </header>
        <div class="draft__cards${this.rerolled ? ' is-reroll' : ''}" id="levelup-grid">${cards.map((n, i) => this.card(n, i, !!goal?.missing.includes(n), path.includes(n))).join('')}</div>
        <footer class="draft__foot">
          ${goal?.cards.length ? `<span class="draft-goal">★ ${goal.missing.length ? tr`Kortmål` : tr`Kortmålet klart`} · ${goal.count}/${goal.cards.length}</span>` : ''}
          ${
            canReroll
              ? `<button type="button" class="btn" data-act="reroll" data-nav="reroll"${rpg.gems < REROLL_COST ? ' aria-disabled="true"' : ''}>${icon('reroll')}<span>${tr`Nya kort`}</span><span class="btn__cost">${icon('gem')}${REROLL_COST}</span></button>`
              : ''
          }
        </footer>
      </div>
      ${input.device === 'kb' ? `<footer class="hints"><span>${['1', '2', '3'].slice(0, cards.length).map((k) => `<kbd>${k}</kbd>`).join('')}${tr`Välj kort direkt`}</span>${canReroll ? `<span>${key('tabNext')}${tr`Nya kort`}</span>` : ''}</footer>` : hints(['nav', tr`Bläddra`], ['confirm', tr`Välj`], ['tabNext', tr`Nya kort`])}`;
  }

  private card(n: SkillNodeDef, i: number, tracked: boolean, stunt: boolean): string {
    const pairs = this.host.sim.isDailyRun || this.host.sim.race ? [] : completedPairs(n.id,rpg.unlockedSkills);
    const rarity = grade(n.id, rpg.variant(n.id));

    return `<button type="button" class="draft-card" style="--accent:${rarity.color};--i:${i}" data-act="pick" data-arg="${i}" data-nav="card-${i}">
      ${n.cell === undefined
        ? `<span class="draft-card__art" style="${mutationArt(n)}"></span>`
        : `<span class="draft-card__art draft-card__atlas"><i style="${mutationArt(n)}"></i></span>`}
      <span class="draft-card__body">
        <span class="draft-card__branch"><span style="color:${n.color}">${n.branch}</span><span class="grade-label">${rarity.label}</span></span>
        <b class="draft-card__name">${n.name}</b>
        ${statList(getSkillStatLines(n))}
      </span>
      ${pairs.length ? `<span class="draft-pair" style="color:${pairs[0].color}">${pairs.map(p=>`<span style="color:${p.color}">+ ${p.name}</span>`).join('<br>')}</span>` : ''}
      ${input.device === 'kb' ? `<kbd class="draft-card__key">${i + 1}</kbd>` : ''}
      ${tracked || stunt ? `<span class="draft-star${stunt ? ' stunt-mark' : ''}${stunt && tracked ? ' both' : ''}" role="img"
        aria-label="${[tracked && tr`Kortmål`, stunt && tr`Stuntkort`].filter(Boolean).join(', ')}">${tracked ? '★' : ''}${stunt ? '◆' : ''}</span>` : ''}
      <i class="draft-card__sheen"></i></button>`;
  }

  act(act: string, arg: string): void {
    if (this.leaving > 0) return;
    if (act === 'pick') this.pick(Number(arg));
    if (act === 'reroll') this.reroll();
  }

  private pick(i: number): void {
    const n = rpg.pendingSkillChoices[i];
    if (!n || this.leaving > 0) return;
    const goal = this.host.sim.isDailyRun || this.host.sim.race ? null : buildGoal(rpg.unlockedSkills);
    rpg.takeSkill(n);
    if (goal?.missing.length === 1 && goal.missing[0] === n && rpg.hasSkill(n.id)) {
      this.host.toasts.push({ title: tr`Kortmålet klart`, body: n.name, art: 'record', color: '#ffda7c', seconds: 2.4 });
    }
    coach.completeCurrent(false);
    sfx.playDopamineReward('epic');
    this.leaving = LEAVE_SECONDS;
    this.el.querySelectorAll<HTMLElement>('.draft-card').forEach((c, k) => c.classList.add(k === i ? 'is-picked' : 'is-passed'));
    this.host.refreshHud();
  }

  private reroll(): void {
    if (this.rerolled || !this.el.querySelector('[data-act="reroll"]')) return;
    if (rpg.gems < REROLL_COST) {
      this.host.refuse(tr`Saknar ${REROLL_COST - rpg.gems} kristaller`);
      return;
    }
    if (!rpg.rollLevelUpSkillChoices(3, true).length) return;
    rpg.gems -= REROLL_COST;
    this.rerolled = true;
    sfx.playUiMove();
    this.repaint();
    this.host.refreshHud();
  }

  tab(): void {
    this.reroll();
  }

  keys(): void {
    if (input.consumePress('pick1')) this.pick(0);
    else if (input.consumePress('pick2')) this.pick(1);
    else if (input.consumePress('pick3')) this.pick(2);
  }

  update(dt: number): void {
    if (this.leaving > 0 && (this.leaving -= dt) <= 0) this.host.closeRunScreen();
  }
}
