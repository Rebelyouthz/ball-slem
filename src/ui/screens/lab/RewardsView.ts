import { EMBLEMS_IN_ALL, emblemsInHand } from '../EmblemsView';
import { slimeware } from '../../../slimeware/SlimewareSystem';
import { weeklyPurchases } from '../../LabEconomy';
import type { LootLine } from '../../../core/EventBus';
import { tr } from '../../../i18n';
import { ACHIEVEMENTS } from '../../../platform/Achievements';
import { lookById, lookIn, ownsLook } from '../../../rpg/Looks';
import { saveStore } from '../../../rpg/SaveStore';
import { storyRewards } from '../../../rpg/StoryAndRewards';
import { WEEKLY_BONUS, DAILY_LOGIN_REWARDS, MILESTONE_CHEST_NODES } from '../../../rpg/catalog/Chests';
import { skinById } from '../../../rpg/catalog/Looks';
import { art, chestArt } from '../../Art';
import { CHEST_COLOR, claimEverything, claimLogin, claimMilestone } from '../../Claims';
import { heading, loot, meter, num } from '../../html';
import { icon } from '../../Icons';
import { lookPortrait } from '../../Portraits';
import { LabView } from './LabView';

/** Everything that is handed out for showing up, getting deep and earning trophies. */
export class RewardsView extends LabView {
  private waiting(): { login: number; depth: number; trophies: number } {
    return {
      login: DAILY_LOGIN_REWARDS.filter((d) => storyRewards.canClaimLoginDay(d.day)).length,
      depth: MILESTONE_CHEST_NODES.filter((m) => storyRewards.canClaimMilestone(m.id)).length,
      trophies: ACHIEVEMENTS.filter((a) => storyRewards.canClaimAchievementReward(a.id)).length,
    };
  }

  /** What a chest holds besides money leans against it. */
  private lookOn(looks: readonly string[] | undefined, done: boolean): string {
    const id = lookIn(looks) && !done ? lookIn(looks) : looks?.filter(ownsLook).at(-1);
    return id ? `<img class="day__look" src="${lookPortrait(id)}" alt="${lookById(id)!.name}">` : '';
  }

  startFocus(): string {
    if (saveStore.data.weeklyChoices) return 'bonus-0';
    const w = this.waiting();
    return w.login + w.depth + w.trophies > 0 ? 'claim-all' : 'trophies';
  }

  /** The next thing to win that shows: one for coming back, one for getting deeper. */
  private prizes(): string {
    const d = saveStore.data;
    const day = DAILY_LOGIN_REWARDS.find((c) => !d.claimedLoginDays.includes(c.day) && lookIn(c.looks));
    const depth = MILESTONE_CHEST_NODES.find((c) => !d.claimedMilestones.includes(c.id) && lookIn(c.looks));
    const tile = (id: string, act: string, arg: string, ready: boolean, how: string, share: number): string => {
      const look = lookById(id)!;
      return `<button type="button" class="prize${ready ? ' is-ready' : ''}" style="--accent:${'color' in look ? look.color : look.body[2]}" data-act="${act}" data-arg="${arg}" data-nav="prize-${act}"${ready ? '' : ' aria-disabled="true"'}>
        <img class="art" src="${lookPortrait(id)}" alt="">
        <span class="prize__text"><small>${skinById(id) ? tr`Färg till Vex` : tr`Lack till vapnen`}</small><b>${look.name}</b><span>${how}</span>${meter(share)}</span></button>`;
    };
    const tiles: string[] = [];
    if (day) {
      const left = day.day - d.unlockedLoginDays;
      const ready = storyRewards.canClaimLoginDay(day.day);
      tiles.push(tile(lookIn(day.looks)!, 'login', `${day.day}`, ready, ready ? tr`Öppna kistan nu` : left === 1 ? tr`I morgon` : tr`Om ${left} dagar`, Math.min(1, d.unlockedLoginDays / day.day)));
    }
    if (depth) {
      const ready = storyRewards.canClaimMilestone(depth.id);
      tiles.push(tile(lookIn(depth.looks)!, 'milestone', depth.id, ready, ready ? tr`Öppna kistan nu` : tr`${num(Math.ceil(depth.depthReq - d.bestDepth))} m djupare än ditt rekord`, Math.min(1, d.bestDepth / depth.depthReq)));
    }
    return tiles.length ? `<section class="prizes">${tiles.join('')}</section>` : '';
  }

  html(): string {
    const w = this.waiting();
    const total = w.login + w.depth + w.trophies;
    const claimedDays = saveStore.data.claimedLoginDays ?? [];
    const claimedMs = saveStore.data.claimedMilestones ?? [];
    const best = saveStore.data.bestDepth;
    return `
      <div class="rewards scroll" data-keep="rewards">
        ${saveStore.data.weeklyChoices ? `<section class="weekly-bonus plate">
          <h3>${tr`Dag 7 · Välj din bonus`}</h3>
          <div>${WEEKLY_BONUS.map((b, i) => {
            const buys=weeklyPurchases(b);
            const first=buys[0];
            const desc=first ? `${first.label} · ${first.name}${buys.length===2?" · "+tr`ett val till`:buys.length>2?' · '+tr`${buys.length-1} andra val`:''}`
              : tr`Efter valet`+' · '+loot(b.gold+saveStore.data.gold,b.shards+saveStore.data.coreShards);
            return `<button class="btn" type="button" data-act="bonus" data-nav="bonus-${i}" data-arg="${i}">
              <span>${b.shards ? loot(b.gold,b.shards) : icon('coin')+num(b.gold)}</span>
              <small>${desc}</small></button>`;
          }).join('')}</div>
          <p>${tr`Förslagen visar vad du får råd med. Inget köps automatiskt.`}</p>
        </section>` : ''}
        ${!total && saveStore.data.weeklyChoices ? '' : `<section class="plate rewards__all${total ? ' is-ready' : ''}">
          <p>${total ? `<b class="num">${total}</b> ${total === 1 ? tr`belöning väntar` : tr`belöningar väntar`}` : tr`Allt är hämtat. Dyk djupare för nästa kista.`}</p>
          ${total ? `<button type="button" class="btn btn--gold" data-act="all" data-nav="claim-all"><span>${tr`Hämta allt`}</span></button>` : ''}
        </section>`}
        ${this.prizes()}
        <section>
          ${heading(art('tab_daily'), saveStore.data.weeks ? tr`Vecka ${saveStore.data.weeks + 1}` : tr`Veckans kistor`, claimedDays.length > 6 ? tr`En ny vecka börjar i morgon` : tr`En ny varje dag du spelar`)}
          <ol class="week">${DAILY_LOGIN_REWARDS.map((d) => {
            const done = claimedDays.includes(d.day);
            const ready = storyRewards.canClaimLoginDay(d.day);
            return `<li><button type="button" class="day${done ? ' is-done' : ''}${ready ? ' is-ready' : ''}" style="--accent:${CHEST_COLOR[d.chestTier]}" data-act="login" data-arg="${d.day}" data-nav="day-${d.day}"${ready ? '' : ' aria-disabled="true"'}>
              <small>${tr`Dag ${d.day}`}</small><span class="day__art">${chestArt(d.chestTier, done)}${this.lookOn(d.looks, done)}</span><b>${done ? tr`Hämtad` : d.title}</b>${loot(d.gold, d.shards, d.grantsBlueprint && slimeware.canDiscoverBlueprint())}</button></li>`;
          }).join('')}</ol>
        </section>
        <section>
          ${heading(art('record'), tr`Djupkistor`, tr`Ditt rekord är ${num(best)} m`)}
          <ol class="road scroll scroll--x" data-keep="road">${MILESTONE_CHEST_NODES.map((m, i) => {
            const done = claimedMs.includes(m.id);
            const ready = storyRewards.canClaimMilestone(m.id);
            const from = i ? MILESTONE_CHEST_NODES[i - 1].depthReq : 0;
            return `<li style="--v:${Math.max(0, Math.min(1, (best - from) / (m.depthReq - from)))}"><button type="button" class="day${done ? ' is-done' : ''}${ready ? ' is-ready' : ''}" style="--accent:${CHEST_COLOR[m.chestTier]}" data-act="milestone" data-arg="${m.id}" data-nav="ms-${m.id}"${ready ? '' : ' aria-disabled="true"'}>
              <span class="day__art">${chestArt(m.chestTier, done)}${this.lookOn(m.looks, done)}</span><b class="num">${m.title}</b>${loot(m.gold, m.shards, m.grantsBlueprint && slimeware.canDiscoverBlueprint())}</button></li>`;
          }).join('')}</ol>
        </section>
        <section class="plate trophies-line">
          ${art('tab_trophies')}
          <div><h4>${tr`Emblemen`}</h4><p>${tr`${emblemsInHand()} av ${EMBLEMS_IN_ALL} hittade`}</p>${meter(emblemsInHand() / EMBLEMS_IN_ALL)}</div>
          <button type="button" class="btn" data-act="trophies" data-nav="trophies"><span>${tr`Öppna arkivet`}</span>${icon('next')}</button>
        </section>
      </div>`;
  }

  act(act: string, arg: string): void {
    if (act === 'bonus') {
      const gift = storyRewards.takeWeeklyChoice(Number(arg));
      if (!gift) return;
      const loot: LootLine[] = [];
      if (gift.gold) loot.push({ kind: 'gold', amount: gift.gold });
      if (gift.shards) loot.push({ kind: 'shards', amount: gift.shards });
      this.refresh();
      this.host.celebrate({
        category: tr`Dag 7 · Välj din bonus`, title: tr`Hela veckan klar`, subtitle: '',
        art: gift.gold ? 'cur_gold' : 'cur_shards', chest: 'mythic', accentColor: CHEST_COLOR.mythic, tier: 'epic', stats: [],
        loot,
      });
      return;
    }
    if (act === 'trophies') {
      this.host.openCodex('emblems');
      return;
    }
    const payload =
      act === 'all' ? claimEverything() : act === 'login' ? claimLogin(Number(arg)) : act === 'milestone' ? claimMilestone(arg) : null;
    if (!payload) {
      if (act === 'login') this.host.refuse(tr`Kistan öppnar en annan dag`);
      else if (act === 'milestone') this.host.refuse(tr`Nå djupet först`);
      return;
    }
    this.refresh();
    this.host.celebrate(payload);
  }
}
