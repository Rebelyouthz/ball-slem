import { sfx } from '../../audio/AudioEngine';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { rpg } from '../../rpg/Progression';
import { SKILL_NODES, SkillNodeDef } from '../../rpg/catalog/Skills';
import { getSkillStatLines } from '../../rpg/StatLines';
import { artUrl } from '../../assets/artFiles';
import { hints, key, pips, statList } from '../html';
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
    const poolLeft = SKILL_NODES.filter((n) => !rpg.unlockedSkills.has(n.id)).length;
    const canReroll = !this.rerolled && poolLeft > cards.length;
    this.el.innerHTML = `
      <div class="draft">
        <header class="draft__head">
          <h2>${this.level ? `${tr`Nivå`} <b class="num">${this.level}</b>` : tr`Kaelens provrör`}</h2>
          <p>${tr`Välj en mutation för resten av dyket.`}${this.level ? ` ${tr`Du fick också`} <b>+${HP.level} max HP</b> ${tr`och`} <b>+${HP.levelHeal} HP</b>.` : tr` Skaka väl, svälj fort.`}</p>
        </header>
        <div class="draft__cards${this.rerolled ? ' is-reroll' : ''}" id="levelup-grid">${cards.map((n, i) => this.card(n, i)).join('')}</div>
        <footer class="draft__foot">
          ${
            canReroll
              ? `<button type="button" class="btn" data-act="reroll" data-nav="reroll"${rpg.gems < REROLL_COST ? ' aria-disabled="true"' : ''}>${icon('reroll')}<span>${tr`Nya kort`}</span><span class="btn__cost">${icon('gem')}${REROLL_COST}</span></button>`
              : ''
          }
        </footer>
      </div>
      ${input.device === 'kb' ? `<footer class="hints"><span>${['1', '2', '3'].slice(0, cards.length).map((k) => `<kbd>${k}</kbd>`).join('')}${tr`Välj kort direkt`}</span>${canReroll ? `<span>${key('tabNext')}${tr`Nya kort`}</span>` : ''}</footer>` : hints(['nav', tr`Bläddra`], ['confirm', tr`Välj`], ['tabNext', tr`Nya kort`])}`;
  }

  private card(n: SkillNodeDef, i: number): string {
    const branch = SKILL_NODES.filter((s) => s.branch === n.branch);
    const owned = branch.filter((s) => rpg.unlockedSkills.has(s.id)).length;
    return `<button type="button" class="draft-card" style="--accent:${n.color};--i:${i};--art:url('${artUrl(n.id)}')" data-act="pick" data-arg="${i}" data-nav="card-${i}">
      <span class="draft-card__art"></span>
      <span class="draft-card__body">
        <span class="draft-card__branch">${n.branch}${pips(owned + 1, branch.length)}</span>
        <b class="draft-card__name">${n.name}</b>
        ${statList(getSkillStatLines(n))}
      </span>
      ${input.device === 'kb' ? `<kbd class="draft-card__key">${i + 1}</kbd>` : ''}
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
    rpg.unlockedSkills.add(n.id);
    rpg.pendingSkillChoices = [];
    if (n.id === 'v1') {
      rpg.maxHp += HP.membrane;
      rpg.hp += HP.membrane;
    }
    if (n.id === 'v5') rpg.gainLife();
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
    const before = new Set(rpg.pendingSkillChoices.map((n) => n.id));
    // A paid roll should not deal the very same hand again.
    for (let tries = 0; tries < 8; tries++) {
      if (rpg.rollLevelUpSkillChoices(3).some((n) => !before.has(n.id))) break;
    }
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
