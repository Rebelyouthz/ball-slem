import { framedPortrait } from '../../ProfileFrame';
import { workerIcon } from '../../NightBook';
import { slimeware } from '../../../slimeware/SlimewareSystem';
import { isJob, jobs, schedule } from '../../../game/home/Festival';
import { TRICKS } from '../../../game/Tricks';
import { bookedScene, bookScene, scenes, isScene, sceneFinished, scenesPlayed, sceneIds, directorGoal } from '../../../rpg/Scenes';
import { nextFilm, scripts, requestFilm } from '../../../rpg/Nova';
import { filmPortrait } from '../../Portraits';
import { equipFrame, frameOf, portraitOptions, profile, day, goals, swapGoal, shiftHint } from '../../../rpg/Profile';
import { answer, canAnswer, chosen, letters } from '../../../rpg/Letters';
import { lang, tr } from '../../../i18n';
import { saveStore } from '../../../rpg/SaveStore';
import { storyRewards } from '../../../rpg/StoryAndRewards';
import { buildingDef } from '../../../rpg/Settlement';
import { stepsDone, storyStep, storyHouse, talkWaiting } from '../../../rpg/Story';
import { QuestDef, TALES } from '../../../rpg/catalog/Quests';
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
        ${this.today()}
        ${main ? `<section>${heading(art('record'), tr`Milstolpe`)}${this.quest(main, true)}</section>` : ''}
        <section>
          ${heading(art('tab_quests'), tr`Sidouppdrag`)}
          <div class="cards3">${storyRewards.getActiveSideQuests().map((q) => this.quest(q, false)).join('') || `<p class="note">${tr`Alla sidouppdrag är klara.`}</p>`}</div>
        </section>
        ${this.letters()}
        <section>
          ${heading(art('contract'), tr`Kontrakt`, tr`Betalas ut direkt i dyket`)}
          <div class="cards3">${
            saveStore
              .getActiveContracts()
              .map((c) => `<article class="quest plate">${art('contract')}<div><h4>${c.title}</h4><p>${c.desc}</p>${loot(c.rewardGold, c.rewardShards, c.grantsBlueprint && slimeware.canDiscoverBlueprint())}</div></article>`)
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

  private listen(q: QuestDef, full: boolean): string {
    if (lang !== 'en' || !q.reply || !letters[q.id]) return '';
    const actor = PEOPLE[letters[q.id].who];
    return `<button type="button" class="btn quest__listen" style="--ink:${actor.color}" data-nav="play-${q.id}" data-act="play-letter" data-arg="${q.id}">
      ${icon('sound')} ${full ? tr`Lyssna på brevet` : tr`Läs upp`}
    </button>`;
  }

  private quest(q: QuestDef, main: boolean): string {
    const value = Math.min(q.target, storyRewards.getMetricValue(q.metric));
    const ready = storyRewards.isQuestReadyToClaim(q);
    return `<article class="quest plate${main ? ' quest--main' : ''}${ready ? ' is-ready' : ''}">
      ${chestArt(q.chestTier)}
      <div>
        <h4>${q.title}</h4>
        <p>${q.objectiveText}</p>
        ${this.listen(q, false)}
        ${(main || q.reply) && q.storyQuote ? `<blockquote>${q.storyQuote}</blockquote>` : ''}
        ${
          ready
            ? `<button type="button" class="btn btn--gold btn--wide" data-act="claim" data-arg="${q.id}" data-nav="quest-${q.id}"><span>${tr`Öppna kistan`}</span></button>`
            : `<div class="quest__prog">${meter(value / q.target)}<b class="num">${num(value)}/${num(q.target)}</b></div>${loot(q.rewardGold, q.rewardShards, q.grantsBlueprint && slimeware.canDiscoverBlueprint())}`
        }
      </div></article>`;
  }

  private today() {
    const d=day(), jobs=goals(d);
    return `<section>${heading(art('tab_daily'), tr`Dagens tre mål`,d.earned?tr`Dagsmärke klart`:d.changed?tr`Gratisbytet använt`:tr`Klara två för ett dagsmärke · ett gratis byte`)}
      <div class="day-stamp${d.earned?' earned':''}">${art('medal_gold')}<b>${d.earned?tr`Dagens märke`:tr`Två mål ger ett märke`}</b>
        <span>${jobs.filter(j=>j.done).length}/3</span>
        ${jobs.map(j=>`<i class="${j.done?'done':''}"></i>`).join('')}
      </div>
      <p class="shift-prize${d.paid?' paid':''}">${art('cur_shards')}${shiftHint(!!d.paid)}</p>
      <div class="cards3">${jobs.map((j,i)=>`<article class="quest plate letter">
        ${j.done?art('medal_gold'):j.event==='night'?workerIcon(1):art(j.art)}<div>
          <h4>${j.name}</h4>${j.hint?`<p>${j.hint}</p>`:''}
          <div class="quest__prog">${meter(j.count/j.target)}<b>${j.count}/${j.target}</b></div>
          ${!d.changed&&!j.done?`<button class="btn" data-act="swap" data-nav="swap-${i}" data-arg="${i}">${tr`Byt mål`}</button>`:''}
        </div></article>`).join('')}</div></section>`;
  }

  private studio() {
    const next=bookedScene()?undefined:nextFilm();
    const films=saveStore.data.story.cinema?.films;
    return `<div class="nova-studio"><b>${tr`Novas filmstudio`}</b>
      ${next!==undefined?`<p>${tr`Hitta den lila dörren i ett vanligt dyk.`} ${next===0?tr`Följ bågen och studsa på ballongen.`:tr`Svinga över pendeln och landa på nödstoppet.`}</p>`:''}
      ${([0,1] as const).map(route=>{
        const reel=films?.[route];
        return `${reel?`<div class="nova-reel" data-route="${route}">${reel.poses.map((_,i)=>`<img src="${filmPortrait(reel,i)}" alt="">`).join('')}</div>
          <p>${reel.miss?tr`Vi klipper bort skriket. Mitt, alltså.`:route===0?tr`Nu ser det ut som att du kan flyga.`:reel.perfect?tr`Snyggt! Kameran var vänd åt fel håll.`:tr`Tagning klar!`}</p>`:''}
          <button class="btn" data-act="film" data-nav="film-${route}" data-arg="${route}" ${next===route?'disabled':''}>${next===route?tr`Nästa scen`:reel?tr`Spela igen`:tr`Välj scen`} · ${scripts[route]}</button>`;
      }).join('')}</div>`;
  }

  private letters() {
    const freight=saveStore.data.story.stage;
    const count=scenesPlayed();
    const list=TALES.filter(t=>canAnswer(t.id));
    if (!list.length) return '';
    return `<section>${heading(art('npc_nova'),tr`Brev från Randen`,list.filter(q=>chosen(q.id)?.complete).length+' / '+TALES.length)}
      <p class="note">${tr`Välj en väg. Du kan byta tills uppdraget är klart.`}</p>
      <div class="scene-roll">
        <div class="scene-roll__prize">
          ${framedPortrait(portraitOptions(profile().level),'director')}
          ${count<directorGoal ? '' : frameOf()==='director' ? `<b>✓ ${tr`Vald ram`}</b>` :
            `<button type="button" class="btn" data-act="equip-director" data-nav="equip-director">${tr`Välj ram`}</button>`}
        </div>
        <div class="scene-roll__info">
          <b>${tr`Brevscener`} · ${count}/${sceneIds.length}</b>
          <span aria-hidden="true">${sceneIds.map(id=>`<i style="--ink:${scenes[id].color}">${sceneFinished(id)?'✓':''}</i>`).join('')}</span>
          <p>${count===sceneIds.length ? tr`Alla sex scener är klara. Guldrullen är din!` : count<directorGoal ? tr`Varje ny scen ger en profilpoäng. Tre olika scener låser upp ramen Regissören.` :
            tr`Regissören är upplåst. Klara alla sex scener för en guldrulle.`}</p>
        </div>
      </div>
      <div class="cards3">${list.map(q=>{
        const path=chosen(q.id), letter=letters[q.id], who=PEOPLE[letter.who];
        return `<article class="quest plate letter">${art(who.face)}<div>
          <h4>${q.title} · ${who.name}</h4>
          ${this.listen(q, true)}
          <p>${path?.complete ? path.reply : letter.ask}</p>
          ${path ? `<b style="color:${who.color}">${path.label} · ${path.complete?tr`Färdigt`:path.progress+'/'+path.target}</b>
            ${path.complete?'':`<p>${path.goal}</p>${meter(path.progress/path.target)}`}` : ''}
          ${q.id==='tale_parcel' && freight?.parcel!==undefined?`<p>${freight.parcel?tr`Paket på väg · gå till Nova i Randen.`:tr`Paket på väg · gå till kliniken i Randen.`}</p>`:''}
          ${q.id==='tale_parcel' && freight?.delivered!==undefined?`<p>✓ ${tr`Paketet är framme`}</p>`:''}
          ${path && isJob(q.id)?`<p>${jobs[q.id]}</p>
            <button class="btn${freight?.job===q.id?' btn--go':''}" data-act="village" data-nav="village-${q.id}" data-arg="${q.id}">${freight?.job===q.id?tr`★ Vald · avboka`:tr`Spela i Randen`}</button>`:''}
          ${q.id==='tale_party' && freight?.encore?`<details class="pins"><summary data-nav="cast">${tr`Eftertexter · din kväll`}</summary>
            <p>${tr`Extranummer`} · ${TRICKS.find(t=>t.id===freight.encore)?.name??'Vex'}</p>
            ${TALES.map(t=>{const route=chosen(t.id);return route?.complete?`<p>${t.title} · ${route.label}</p>`:''}).join('')}</details>`:''}
          ${path && isScene(q.id)?`<p>${scenes[q.id].tips[path.pick]}</p>
            <button class="btn${bookedScene()===q.id?' btn--go':''}" data-nav="scene-${q.id}" data-act="scene" data-arg="${q.id}">${bookedScene()===q.id?tr`★ Vald · avboka`:sceneFinished(q.id)?tr`Spela scenen igen`:tr`Spela scenen · +1 profilpoäng`}</button>
            ${bookedScene()===q.id?`<p>${tr`Följ stjärnan i nästa vanliga dyk. Du kan gå tillbaka i rummet eller lämna genom utgången.`}</p>`:''}`:''}
          ${q.id==='tale_twins' && path?this.studio():''}
          ${path?.complete?'':letter.options.map((o,i)=>path?.pick===i?'':`<button class="btn" data-act="letter" data-nav="letter-${q.id}-${i}" data-arg="${q.id}.${i}">${path?tr`Byt väg`:tr`Svara`} · ${o.label}</button>`).join('')}
        </div></article>`;
      }).join('')}</div></section>`;
  }

  act(act: string, arg: string): void {
    if (act === 'play-letter') return this.host.playLetter(arg);
    if (act==='village' && isJob(arg)) {
      schedule(arg);
      this.refresh();
      return;
    }
    if (act==='equip-director') {
      if(equipFrame('director')) this.refresh();
      return;
    }
    if (act==='scene' && isScene(arg)) {
      bookScene(arg);
      this.refresh();
      return;
    }
    if (act==='film') {
      requestFilm(arg==='1'?1:0);
      this.refresh();
      return;
    }
    if (act==='swap' && swapGoal(Number(arg))) { this.refresh(); return; }
    if (act==='letter') {
      const [id,pick]=arg.split('.');
      if (answer(id,Number(pick))) this.refresh();
      return;
    }
    if (act !== 'claim') return;
    const payload = claimQuest(arg);
    if (!payload) return;
    this.refresh();
    this.host.celebrate(payload);
  }
}
