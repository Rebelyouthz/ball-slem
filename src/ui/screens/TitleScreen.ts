import '../../styles/guide.css';
import { contractOpen, contractPay, signedCount } from '../../rpg/Contract';
import { DEMO, DESKTOP, FULL_GAME, HAS_RACE, quitGame } from '../../edition';
import { needsPrologue } from '../../rpg/Mastery';
import { Film } from '../../story/film/Film';
import { collectFace, outtakes } from '../../rpg/Outtakes';
import { input } from '../../input/InputManager';
import { sfx } from '../../audio/AudioEngine';
import { tr } from '../../i18n';
import { toggleSound } from '../../platform/Settings';
import { achievements } from '../../platform/Achievements';
import { STORY } from '../../rpg/catalog/Story';
import { saveStore } from '../../rpg/SaveStore';
import { stepsDone, storyStep, talkWaiting } from '../../rpg/Story';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { DIFFICULTY_MODES, DifficultyId } from '../../rpg/catalog/Difficulty';
import { art, difficultyArt } from '../Art';
import { hints, meter, badge, num, wallet } from '../html';
import { icon, IconName } from '../Icons';
import { logoImg } from '../Logo';
import { memoriesUnread } from '../../rpg/Memories';
import { Screen } from '../Screen';
import { emblemsToTap } from './EmblemsView';

const DIFFICULTIES: readonly DifficultyId[] = ['standard', 'hard', 'very_hard'];

const TILES: readonly { act: string; label: string; art: string; icon: IconName }[] = [
  { act: 'school', label: tr`Skolan`, art: 'btn_jump', icon: 'star' },
  { act: 'daily', label: `${tr`Dagens`}<span class="wide"> ${tr`schakt`}</span>`, art: 'tab_daily', icon: 'calendar' },
  { act: 'fall', label: tr`Fritt fall`, art: 'jm_double', icon: 'next' },
  { act: 'hunt', label: tr`Djupjakten`, art: 'medal_gold', icon: 'trophy' },
  { act: 'codex', label: tr`Arkivet`, art: 'tab_archive', icon: 'eye' },
  { act: 'settings', label: tr`Inställningar`, art: 'set_pad', icon: 'settings' },
];

/** The first thing the player sees. The way in leads to Randen, where everything else is. */
export class TitleScreen extends Screen {
  readonly opaque = true;

  private pending: 'resume' | 'start' | null = null;

  back(): void {
    if (!this.pending) return;
    this.pending = null;
    this.paint();
    this.host.nav.enter(this.el, this.startFocus());
  }

  leave(): void {
    this.pending = null;
  }

  private placed = '';
  private nextPoke = 0;
  private repeat = 0;

  poke(): void {
    const now = performance.now();
    if (now < this.nextPoke) return;
    this.nextPoke = now + 1250;
    const { face, discovered, count } = collectFace(this.repeat);
    if (!discovered) this.repeat++;
    this.host.scene.performFace(face);
    void sfx.audition(face.mood);
    if (discovered) this.host.toasts.push({
      title: face.name, mood: face.mood, art: 'st_memory', color: face.color, seconds: 1.18,
      body: count === outtakes.length ? tr`Alla sex · +1 profilnivå` : `${tr`Bortklippta miner`} · ${count}/${outtakes.length}`,
    });
  }

  keys(): void {
    if (!this.pending && input.consumePress('interact')) this.poke();
  }

  startFocus(): string {
    return achievements.loadSuspendedRun() ? 'resume' : 'start';
  }

  paint(): void {
    this.placed = '';
    const d = saveStore.data;
    if (this.pending) {
      this.el.innerHTML = `<section class="guide-choice" aria-labelledby="guide-title">
        <h2 id="guide-title">${tr`Hur vill du spela?`}</h2>
        <div>
          <button data-nav="normal" data-act="normal">
            ${art('wpn_pistol')}<span><small>${tr`Rekommenderas · Börja här`}</small>
            <strong>${tr`Normal`}</strong>
            ${tr`Så här är spelet tänkt att spelas. Du styr, siktar, skjuter och tajmar dina landningar.`}</span>
          </button>
          <button data-nav="beginner" data-act="beginner">
            ${art('btn_jump')}<span><small>${tr`Ny på spel? Mamma, välj den här!`}</small>
            <strong>${tr`Nybörjare`}</strong>
            ${tr`Svårt med många knappar? Styr, hoppa och använd repet. Vex siktar och skjuter själv. Håll ner för att landa.`}</span>
          </button>
        </div>
        <p>${tr`Du kan byta i Inställningar. Gäller berättelsen.`}</p>
        <button class="btn" data-act="cancel-mode" data-nav="cancel-mode">${tr`Tillbaka`}</button>
      </section>`;
      return;
    }
    const fresh = d.runsPlayed === 0;
    const saved = achievements.loadSuspendedRun();
    const diff = storyRewards.getDifficulty();
    const step = storyStep();
    const talk = talkWaiting();

    this.el.innerHTML = `
      <div class="title-menu">
        <h1 class="logo">${logoImg()}</h1>
        <span class="title-stage" data-keep></span>
        <div class="title-go">
          ${
            saved
              ? `<button type="button" class="btn btn--go title-start" data-act="resume" data-nav="resume">${icon('play')}<span>${tr`Samma dyk · ${num(saved.depth)} m`}</span></button>`
              : ''
          }
          <button type="button" class="btn ${saved ? '' : 'btn--go'} title-start" id="btn-title-start" data-act="start" data-nav="start">
            ${saved ? '' : icon('play')}<span>${saved ? tr`Hem till Randen` : tr`Spela`}</span>
          </button>
        </div>
        <div class="diff" role="radiogroup" aria-label="${tr`Svårighet`}">
          <div class="diff__row">
            ${DIFFICULTIES.map((id) => {
              const m = DIFFICULTY_MODES[id];
              const on = diff.id === id;
              return `<button type="button" class="diff__opt${on ? ' is-on' : ''}" role="radio" aria-checked="${on}" style="--accent:${m.color}" data-act="diff" data-arg="${id}" data-nav="diff-${id}">${difficultyArt(id)}<span>${m.name}</span></button>`;
            }).join('')}
          </div>
          <p class="diff__desc" style="--accent:${diff.color}"><b>${diff.reward}.</b> ${diff.desc}</p>
          ${contractOpen() ? `<button type="button" class="btn contract-open${signedCount() ? ' is-signed' : ''}" data-act="contract" data-nav="contract"><i>§</i><span>${tr`Anställningsavtal`}</span><b class="num">${signedCount() ? `+${contractPay()} %` : tr`Osignerat`}</b></button>` : ''}
        </div>
        <nav class="tiles" aria-label="${tr`Mer`}">
          ${TILES.filter((t) => t.act !== 'hunt' || HAS_RACE).map((t) => `<button type="button" class="tile" data-act="${t.act}" data-nav="${t.act}"><span class="tile__art">${art(t.art, '', t.icon)}${t.act === 'codex' ? badge(emblemsToTap() + memoriesUnread()) : ''}</span><span>${t.label}</span></button>`).join('')}
        </nav>
      </div>

      <div class="title-top">
        ${fresh ? '' : wallet()}
        ${DEMO ? `<a class="btn btn--gold" href="${FULL_GAME}" target="_blank" rel="noopener" data-nav="full-game"><span>${tr`Demo`} · ${tr`Hela spelet`}</span></a>` : ''}
        ${DESKTOP ? `<button type="button" class="btn btn--icon" data-act="quit" data-nav="quit" aria-label="${tr`Avsluta spelet`}">${icon('close')}</button>` : ''}
        <button type="button" class="btn btn--icon" data-act="mute" data-nav="mute" aria-label="${sfx.muted ? tr`Slå på ljudet` : tr`Stäng av ljudet`}">${icon(sfx.muted ? 'mute' : 'sound')}</button>
      </div>

      <aside class="mission">
        <p class="mission__act">${step ? tr`Kapitel ${stepsDone() + 1} av ${STORY.length}` : tr`Efterspel`}</p>
        <h2>${fresh ? tr`Halva Randen är borta` : step ? step.title : tr`Randen är räddad`}</h2>
        <p>${fresh ? tr`Overseer-9 rev ner byn i schaktet. Hämta hem dem som är kvar där nere.` : talk ? tr`Någon hemma i Randen vill prata med dig.` : step ? step.goal : tr`Kartan tar slut före schaktet. Hur djupt går det?`}</p>
        ${step && !fresh ? meter(d.bestDepth / step.depth) : ''}
        <dl class="mission__facts num">
          <div><dt>${tr`Rekord`}</dt><dd>${num(d.bestDepth)} m</dd></div>
          <div><dt>${tr`Dyk`}</dt><dd>${num(d.runsPlayed)}</dd></div>
          <div><dt>${tr`Bästa combo`}</dt><dd>x${num(d.maxCombo)}</dd></div>
        </dl>
      </aside>
      ${hints(['nav', tr`Välj`], ['confirm', tr`Öppna`], ['tabNext', tr`Byt svårighet`], ['interact', tr`Peta på Vex`])}`;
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
    if (this.pending) {
      if (act === 'cancel-mode') return this.back();
      if (act !== 'normal' && act !== 'beginner') return;
      saveStore.data.settings.beginner = act === 'beginner';
      saveStore.save();
      act = this.pending;
      this.pending = null;
      this.paint();
      this.host.nav.enter(this.el, act);
      input.clearPresses();
    } else if ((act === 'start' || act === 'resume') && saveStore.data.settings.beginner == null) {
      this.pending = act;
      this.paint();
      this.host.nav.enter(this.el, 'normal');
      return;
    }
    switch (act) {
      case 'contract':
        return host.openContract();
      case 'start':
        const go = () => (needsPrologue() ? host.startPrologue() : host.openHome());
        if (Film.wanted) new Film(go);
        else go();
        break;
      case 'hunt':
        host.openHunt();
        break;
      case 'fall':
        host.openFall();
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
      case 'school':
        host.openSchool();
        break;
      case 'codex':
        host.openCodex('emblems');
        break;
      case 'mute':
        toggleSound();
        this.repaint();
        break;
      case 'quit':
        saveStore.save();
        quitGame();
        break;
      case 'settings':
        host.openSettings();
        break;
    }
  }

  tab(dir: 1 | -1): void {
    if (this.pending) return;
    const i = DIFFICULTIES.indexOf(storyRewards.getDifficulty().id);
    this.setDifficulty(DIFFICULTIES[(i + dir + DIFFICULTIES.length) % DIFFICULTIES.length]);
  }

  private setDifficulty(id: DifficultyId): void {
    storyRewards.setDifficulty(id);
    sfx.playUiMove();
    this.repaint();
  }
}
