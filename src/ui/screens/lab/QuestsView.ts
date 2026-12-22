import { saveStore } from '../../../rpg/SaveStore';
import { storyRewards } from '../../../rpg/StoryAndRewards';
import { QuestDef, STORY_ACTS } from '../../../rpg/catalog/Quests';
import { art, artUrl, chestArt } from '../../Art';
import { claimQuest } from '../../Claims';
import { heading, loot, meter, num } from '../../html';
import { icon } from '../../Icons';
import { LabView } from './LabView';

/** The story so far, what to do next and Kaelen's contracts. */
export class QuestsView extends LabView {
  startFocus(): string | undefined {
    const ready = [storyRewards.getActiveMainQuest(), ...storyRewards.getActiveSideQuests()].find((q) => q && storyRewards.isQuestReadyToClaim(q));
    return ready ? `quest-${ready.id}` : undefined;
  }

  html(): string {
    const act = storyRewards.getCurrentStoryAct();
    const main = storyRewards.getActiveMainQuest();
    const next = STORY_ACTS.find((a) => a.act === act.act + 1);
    const best = saveStore.data.bestDepth;
    return `
      <div class="quests scroll" data-keep="quests">
        <section class="act plate" style="--accent:${act.color};--art:url('${artUrl(`act_${act.act}`)}')">
          <div class="act__text">
            <p>Akt ${act.act} av ${STORY_ACTS.length}</p>
            <h2>${act.title}</h2>
            <p class="act__synopsis">${act.synopsis}</p>
            ${next ? `<div class="act__next"><span>Nästa akt vid ${num(next.minDepth)} m</span><b class="num">${num(best)} m</b>${meter((best - act.minDepth) / (next.minDepth - act.minDepth))}</div>` : ''}
          </div>
          ${main ? this.quest(main, true) : `<p class="act__done">${icon('crown')}Alla huvuduppdrag är klara.</p>`}
        </section>
        <section>
          ${heading(art('tab_quests'), 'Sidouppdrag')}
          <div class="cards3">${storyRewards.getActiveSideQuests().map((q) => this.quest(q, false)).join('') || '<p class="note">Alla sidouppdrag är klara.</p>'}</div>
        </section>
        <section>
          ${heading(art('contract'), 'Kontrakt', 'Betalas ut direkt i dyket')}
          <div class="cards3">${
            saveStore
              .getActiveContracts()
              .map((c) => `<article class="quest plate">${art('contract')}<div><h4>${c.title}</h4><p>${c.desc}</p>${loot(c.rewardGold, c.rewardShards, c.grantsBlueprint)}</div></article>`)
              .join('') || '<p class="note">Alla kontrakt är uppfyllda.</p>'
          }</div>
        </section>
      </div>`;
  }

  private quest(q: QuestDef, main: boolean): string {
    const value = Math.min(q.target, storyRewards.getMetricValue(q.metric));
    const ready = storyRewards.isQuestReadyToClaim(q);
    return `<article class="quest plate${main ? ' quest--main' : ''}${ready ? ' is-ready' : ''}">
      ${chestArt(q.chestTier)}
      <div>
        <h4>${q.title}</h4>
        <p>${q.objectiveText}</p>
        ${main && q.storyQuote ? `<blockquote>${q.storyQuote}</blockquote>` : ''}
        ${
          ready
            ? `<button type="button" class="btn btn--gold btn--wide" data-act="claim" data-arg="${q.id}" data-nav="quest-${q.id}"><span>Öppna kistan</span></button>`
            : `<div class="quest__prog">${meter(value / q.target)}<b class="num">${num(value)}/${num(q.target)}</b></div>${loot(q.rewardGold, q.rewardShards, q.grantsBlueprint)}`
        }
      </div></article>`;
  }

  act(act: string, arg: string): void {
    if (act !== 'claim') return;
    const payload = claimQuest(arg);
    if (!payload) return;
    this.refresh();
    this.host.celebrate(payload);
  }
}
