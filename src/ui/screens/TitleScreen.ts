import { sfx } from '../../audio/AudioEngine';
import { toggleSound } from '../../platform/Settings';
import { achievements } from '../../platform/Achievements';
import { saveStore } from '../../rpg/SaveStore';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { DIFFICULTY_MODES, DifficultyId } from '../../rpg/catalog/Difficulty';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { art, difficultyArt } from '../Art';
import { badge, hints, meter, num, wallet } from '../html';
import { icon } from '../Icons';
import { affordableCount } from '../LabEconomy';
import { logoImg } from '../Logo';
import { LabTab, Screen } from '../Screen';

const DIFFICULTIES: readonly DifficultyId[] = ['standard', 'hard', 'very_hard'];

interface Tile {
  id: LabTab | 'codex';
  label: string;
  art: string;
  count: () => number;
}

const TILES: readonly Tile[] = [
  { id: 'base', label: 'Basen', art: 'tab_base', count: () => affordableCount('base') },
  { id: 'meta', label: 'Genetik', art: 'tab_genetics', count: () => affordableCount('meta') },
  { id: 'armory', label: 'Vapen', art: '', count: () => affordableCount('armory') },
  { id: 'ripper', label: 'Ripperdoc', art: 'tab_ripper', count: () => affordableCount('ripper') },
  { id: 'story', label: 'Uppdrag', art: 'tab_quests', count: readyQuests },
  { id: 'rewards', label: 'Belöningar', art: 'chest_gold', count: () => storyRewards.countTotalUnclaimedRewards() - readyQuests() },
  { id: 'codex', label: 'Arkiv', art: 'tab_archive', count: () => 0 },
];

export function readyQuests(): number {
  if (saveStore.data.runsPlayed < 1) return 0;
  const main = storyRewards.getActiveMainQuest();
  return [main, ...storyRewards.getActiveSideQuests()].filter((q) => q && storyRewards.isQuestReadyToClaim(q)).length;
}

/** The first thing the player sees: dive, or walk into the base behind the menu. */
export class TitleScreen extends Screen {
  readonly opaque = true;

  private placed = '';

  startFocus(): string {
    return achievements.loadSuspendedRun() ? 'resume' : 'start';
  }

  paint(): void {
    this.placed = '';
    const d = saveStore.data;
    const fresh = d.runsPlayed === 0;
    const saved = achievements.loadSuspendedRun();
    const diff = storyRewards.getDifficulty();
    const quest = storyRewards.getActiveMainQuest();
    const act = storyRewards.getCurrentStoryAct();
    const progress = quest ? Math.min(1, storyRewards.getMetricValue(quest.metric) / quest.target) : 1;

    this.el.innerHTML = `
      <div class="title-menu">
        <h1 class="logo">${logoImg()}</h1>
        <span class="title-stage" data-keep></span>
        <div class="title-go">
          ${
            saved
              ? `<button type="button" class="btn btn--go title-start" data-act="resume" data-nav="resume">${icon('play')}<span>Fortsätt på ${num(saved.depth)} m</span></button>`
              : ''
          }
          <button type="button" class="btn ${saved ? '' : 'btn--go'} title-start" id="btn-title-start" data-act="start" data-nav="start">
            ${saved ? '' : icon('play')}<span>${saved ? 'Börja om från ytan' : 'Starta dyk'}</span>
          </button>
        </div>
        <div class="diff" role="radiogroup" aria-label="Svårighet">
          <div class="diff__row">
            ${DIFFICULTIES.map((id) => {
              const m = DIFFICULTY_MODES[id];
              const on = diff.id === id;
              return `<button type="button" class="diff__opt${on ? ' is-on' : ''}" role="radio" aria-checked="${on}" style="--accent:${m.color}" data-act="diff" data-arg="${id}" data-nav="diff-${id}">${difficultyArt(id)}<span>${m.name}</span></button>`;
            }).join('')}
          </div>
          <p class="diff__desc" style="--accent:${diff.color}"><b>${diff.reward}.</b> ${diff.desc}</p>
        </div>
        <nav class="tiles" aria-label="Basen">
          ${TILES.map((t) => {
            const locked = fresh && t.id !== 'codex';
            const n = locked ? 0 : t.count();
            return `<button type="button" class="tile${locked ? ' is-locked' : ''}" data-act="room" data-arg="${t.id}" data-nav="room-${t.id}"${locked ? ' aria-disabled="true"' : ''}>
              <span class="tile__art">${art(t.art || slimeware.equipped.weapon)}${locked ? icon('lock', 'tile__lock') : badge(n)}</span><span>${t.label}</span></button>`;
          }).join('')}
          <button type="button" class="tile" data-act="daily" data-nav="daily" title="Samma schakt för alla i dag"><span class="tile__art">${art('tab_daily', '', 'calendar')}</span><span>Dagens<span class="wide"> schakt</span></span></button>
        </nav>
        ${fresh ? `<p class="note">${icon('lock')}Basen öppnar efter ditt första dyk.</p>` : ''}
      </div>

      <div class="title-top">
        ${fresh ? '' : wallet()}
        <button type="button" class="btn btn--icon" data-act="mute" data-nav="mute" aria-label="${sfx.muted ? 'Slå på ljudet' : 'Stäng av ljudet'}">${icon(sfx.muted ? 'mute' : 'sound')}</button>
        <button type="button" class="btn btn--icon" data-act="settings" data-nav="settings" aria-label="Inställningar">${icon('settings')}</button>
      </div>

      <aside class="mission" style="--accent:${act.color}">
        <p class="mission__act">Akt ${act.act}</p>
        <h2>${act.title}</h2>
        ${quest ? `<p>${progress >= 1 && !fresh ? 'Klart! Kistan väntar bland uppdragen.' : quest.objectiveText}</p>${meter(progress)}` : '<p>Alla huvuduppdrag är klara.</p>'}
        <dl class="mission__facts num">
          <div><dt>Rekord</dt><dd>${num(d.bestDepth)} m</dd></div>
          <div><dt>Dyk</dt><dd>${num(d.runsPlayed)}</dd></div>
          <div><dt>Bästa combo</dt><dd>x${num(d.maxCombo)}</dd></div>
        </dl>
      </aside>
      ${hints(['nav', 'Välj'], ['confirm', 'Öppna'], ['tabNext', 'Byt svårighet'])}`;
  }

  /** Upright, Vex stands in the gap between the logo and the mission. */
  update(): void {
    const stage = this.el.querySelector('.title-stage');
    if (!stage) return;
    // Fonts and pictures that arrive late move the gap, so its place is part of the key.
    const gap = stage.getBoundingClientRect();
    const key = `${innerWidth} ${innerHeight} ${gap.top} ${gap.bottom}`;
    if (key === this.placed) return;
    this.placed = key;
    const upright = document.documentElement.classList.contains('is-upright');
    this.host.scene.setStage(upright ? gap.top : 0, upright ? gap.bottom : innerHeight);
  }

  act(act: string, arg: string): void {
    const { host } = this;
    switch (act) {
      case 'start':
        host.startRun(false);
        break;
      case 'daily':
        host.startRun(true);
        break;
      case 'resume':
        host.resumeRun();
        break;
      case 'diff':
        this.setDifficulty(arg as DifficultyId);
        break;
      case 'room':
        if (arg === 'codex') host.openCodex('trophies');
        else host.openLab(arg as LabTab);
        break;
      case 'mute':
        toggleSound();
        this.repaint();
        break;
      case 'settings':
        host.openSettings();
        break;
    }
  }

  tab(dir: 1 | -1): void {
    const i = DIFFICULTIES.indexOf(storyRewards.getDifficulty().id);
    this.setDifficulty(DIFFICULTIES[(i + dir + DIFFICULTIES.length) % DIFFICULTIES.length]);
  }

  private setDifficulty(id: DifficultyId): void {
    storyRewards.setDifficulty(id);
    sfx.playUiMove();
    this.repaint();
  }
}
