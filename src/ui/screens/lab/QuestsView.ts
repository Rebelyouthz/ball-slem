import { tr } from '../../../i18n';
import { saveStore } from '../../../rpg/SaveStore';
import { storyRewards } from '../../../rpg/StoryAndRewards';
import { buildingDef } from '../../../rpg/Settlement';
import { stepsDone, storyStep, storyHouse, talkWaiting } from '../../../rpg/Story';
import { QuestDef } from '../../../rpg/catalog/Quests';
import { PEOPLE, STORY } from '../../../rpg/catalog/Story';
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
    const main = storyRewards.getActiveMainQuest();
    const step = storyStep();
    const house = storyHouse();
    const waiting = talkWaiting();
    const next = waiting ? tr`Någon hemma i Randen vill prata med dig.` : house ? tr`Bygg ${buildingDef(house).name}` : '';
    const done = stepsDone();
    const best = saveStore.data.bestDepth;
    return `
      <div class="quests scroll" data-keep="quests">
        <section class="act plate" style="--art:url('${artUrl(`act_${1 + Math.min(5, Math.floor((done * 6) / STORY.length))}`)}')">
          <div class="act__text">
            <p>${step ? tr`Kapitel ${done + 1} av ${STORY.length}` : tr`Randen är räddad`}</p>
            <h2>${step ? step.title : tr`Någon väntar längst ner`}</h2>
            <p class="act__synopsis">${next || (step ? `${step.goal}. ${step.door ? tr`Leta efter en dörr med gyllene skylt i schaktets vägg.` : ''}` : tr`Alla är hemma, och berget vet vad ni heter. Dyk så djupt du vill. Hon håller i.`)}</p>
            ${step && !next ? `<div class="act__next"><span>${tr`Djupt nog vid ${num(step.depth)} m`}</span><b class="num">${num(best)} m</b>${meter(best / step.depth)}</div>` : ''}
          </div>
          <ol class="chapters">${STORY.map((s, i) => this.chapter(s, i, done)).join('')}</ol>
        </section>
        ${main ? `<section>${heading(art('record'), tr`Milstolpe`)}${this.quest(main, true)}</section>` : ''}
        <section>
          ${heading(art('tab_quests'), tr`Sidouppdrag`)}
          <div class="cards3">${storyRewards.getActiveSideQuests().map((q) => this.quest(q, false)).join('') || `<p class="note">${tr`Alla sidouppdrag är klara.`}</p>`}</div>
        </section>
        <section>
          ${heading(art('contract'), tr`Kontrakt`, tr`Betalas ut direkt i dyket`)}
          <div class="cards3">${
            saveStore
              .getActiveContracts()
              .map((c) => `<article class="quest plate">${art('contract')}<div><h4>${c.title}</h4><p>${c.desc}</p>${loot(c.rewardGold, c.rewardShards, c.grantsBlueprint)}</div></article>`)
              .join('') || `<p class="note">${tr`Alla kontrakt är uppfyllda.`}</p>`
          }</div>
        </section>
      </div>`;
  }

  /** One stop on the way down: who or what waits there, once it is known. */
  private chapter(s: (typeof STORY)[number], i: number, done: number): string {
    const state = i < done ? 'is-done' : i === done ? 'is-now' : 'is-dark';
    const picture = art(s.who ? PEOPLE[s.who].face : s.door ? s.door.item : PEOPLE.overseer.face);
    return `<li class="${state}"${i === done ? ' aria-current="step"' : ''}>${picture}<span><b>${i > done ? tr`Okänt` : s.title}</b><small class="num">${num(s.depth)} m</small></span>${i < done ? icon('check') : ''}</li>`;
  }

  private quest(q: QuestDef, main: boolean): string {
    const value = Math.min(q.target, storyRewards.getMetricValue(q.metric));
    const ready = storyRewards.isQuestReadyToClaim(q);
    return `<article class="quest plate${main ? ' quest--main' : ''}${ready ? ' is-ready' : ''}">
      ${chestArt(q.chestTier)}
      <div>
        <h4>${q.title}</h4>
        <p>${q.objectiveText}</p>
        ${(main || q.reply) && q.storyQuote ? `<blockquote>${q.storyQuote}</blockquote>` : ''}
        ${
          ready
            ? `<button type="button" class="btn btn--gold btn--wide" data-act="claim" data-arg="${q.id}" data-nav="quest-${q.id}"><span>${tr`Öppna kistan`}</span></button>`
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
