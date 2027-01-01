import { heard } from '../../game/Moments';
import { DEMO_END, FULL_GAME } from '../../edition';
import { stuntGoal } from '../../rpg/StuntMastery';
import { workerIcon } from '../NightBook';
import { lastLooks } from '../../rpg/LastLooks';
import { endReport } from '../EndBook';
import { lookReport } from '../LookBook';
import { meritPanel } from '../MeritPanel';
import { buildTracker, changeBuild } from '../BuildTracker';
import { stuntRecap } from '../../game/dive/Stunts';
import { nextReward } from '../../rpg/NextReward';
import { MILESTONE_CHEST_NODES } from '../../rpg/catalog/Chests';
import { CHEST_COLOR } from '../Claims';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { depthPrizes, day, goals, profile, shiftHint } from '../../rpg/Profile';
import { growthNeed, timesGrown, tankFull, growthOffer } from '../../rpg/Growth';
import { sprintReport, verifiedReport } from './SprintReport';
import { finish, localSprint, ranked, pending } from '../../race/Online';
import { sfx } from '../../audio/AudioEngine';
import { Target, targetsBelow } from '../../game/dive/Targets';
import { tr } from '../../i18n';
import { BUILDINGS, buildingDef } from '../../rpg/Settlement';
import { storyHouse, storyStep, talkWaiting } from '../../rpg/Story';
import { buildingOffer } from '../LabEconomy';
import { artUrl } from '../../assets/artFiles';
import { TARGET_ART } from '../Hud';
import { achievements } from '../../platform/Achievements';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { art, chestArt } from '../Art';
import { hints, num, loot, meter } from '../html';
import { icon } from '../Icons';
import { ouchUrl, stateOf } from '../face/Ouch';
import { bossPortrait, enemyPortrait, stuntPortrait, vexPortrait } from '../Portraits';
import { Screen, UiHost } from '../Screen';
import { loadoutStrip } from './loadout';

/** Things on the map of the shaft, besides this dive. */
const ON_MAP = 5;

export type ReportKind = 'pause' | 'gameover' | 'victory';

/** Pause, the report after a dive, and the victory: the same facts with different ways on. */
export class ReportScreen extends Screen {
  private leavingSprint=false;
  private kind: ReportKind = 'pause';
  private counters: { el: HTMLElement; to: number; from: number }[] = [];
  private countT = 1;

  constructor(host: UiHost, private actions: { resume(): void; endless(): void; home(): void; restart(): void }) {
    super(host, 'gameover-modal');
  }

  prepare(kind: ReportKind): void {
    this.leavingSprint=false;
    this.kind = kind;
    this.countT = kind === 'pause' ? 1 : 0;
  }

  startFocus(): string {
    if(this.host.sim.race && this.kind!=='pause')return 'rematch';
    return this.kind === 'pause' ? 'resume' : this.kind === 'victory' ? 'endless' : 'home';
  }

  paint(): void {
    const { sim } = this.host;
    const { kind } = this;
    const depth = Math.floor(sim.depth);
    if(sim.race){
      const race=sim.race;
      const paused=kind==='pause';
      this.el.innerHTML=sprintReport(race,paused);
      this.counters=[];
      if(!paused)void finish(race).then(b=>{
        if(sim.race===race && !this.leavingSprint)verifiedReport(this.el,race,b);
      });
      return;
    }
    const before = sim.prevBestDepthAtRunStart;
    const record = kind !== 'pause' && depth > before && depth > 5;
    const waiting = storyRewards.countTotalUnclaimedRewards();
    const demo = kind === 'gameover' && sim.demoOver;
    const title = demo ? tr`Er provperiod har löpt ut` : kind === 'pause' ? tr`Paus` : kind === 'victory' ? (heard('released') ? tr`Overseer-9 sover` : tr`Overseer-9 är krossad`) : record ? tr`Nytt djuprekord` : tr`Dyket är över`;
    const lead =
      demo ? tr`Demon slutar på ${DEMO_END} m. Dina permanenta uppgraderingar finns kvar. Dyk igen när du vill.` :
      kind === 'pause'
        ? tr`${storyRewards.getDifficulty().name}, nivå ${rpg.level}`
        : kind === 'victory'
          ? tr`Du nådde botten. Fortsätt neråt med samma reliker eller åk hem och avsluta dyket.`
          : record
            ? before > 0
              ? tr`${num(depth - before)} m djupare än förut.`
              : tr`Nu finns det en siffra att slå.`
            : tr`Rekordet är ${num(saveStore.data.bestDepth)} m.`;

    const info=sim.meritStart && !sim.isDailyRun ? undefined : profile();
    const tankAt = kind==='pause' && !sim.isDailyRun && !tankFull() && !growthOffer() && depth-sim.startDepth < growthNeed() ? Math.ceil(sim.startDepth+growthNeed()) : 0;
    const sore = stateOf(rpg.hp / Math.max(1, rpg.maxHp));
    const notes: string[] = [];
    if (record) {
      for (const p of depthPrizes) if (before<p.at && saveStore.data.bestDepth>=p.at) notes.push(`${p.at} m · ${p.name}`);
    }
    if (kind === 'gameover' && sim.burst && !sim.finalLook && !sim.finalEnd) {
      const def=lastLooks.find(l=>l.id===sim.burst!.cause)!;
      const line=def.lines[saveStore.data.runsPlayed % def.lines.length];
      notes.push(`${art('gw_hide')}<span><b>${sim.lastHurt || title}</b> · ${line}</span>`);
    }
    if (kind==='pause' && !sim.isDailyRun && !slimeware.hasBlueprint('wet_eulogy')) {
      const g=sim.gear;
      notes.push(art('wet_eulogy')+`<span><b>${slimeware.getImplant('wet_eulogy').name}</b> · ${tr`Tre olika huvuden`} ${g.totalHeads}/3 · ${tr`Perfekt linsläpp`} ${g.released?'✓':'○'} · ${tr`Rent långfall`} ${g.landed?'✓':'○'}</span>`);
    }
    if (!sim.isDailyRun && !sim.race && (sim.train.waiting || sim.train.stops || saveStore.data.stuntTarget==='train')) {
      const t=sim.train;
      const tip=t.waiting===3 ? tr`Släpp perfekt nära en fiende.` : tr`Fäst linan i olika lyktor i schaktet.`;
      notes.push(art('pr_lantern')+`<span><b>${tr`Spöktåget`} · ${t.waiting}/3</b> · ${tr`Träffar ${t.stops}`}${kind==='pause'?' · '+tip:''}</span>`);
    }
    if (sim.mail) notes.push(art('tab_quests')+'<span>'+sim.mail+'</span>');
    const end = kind === 'pause' ? null : sim.ending;
    if (end?.grew) notes.push(`${art('gw_core')}<span><b>${tr`Något växer i tanken.`}</b> ${tr`Välj vad du behåller.`}</span>`);
    else if (end?.short) notes.push(`${art('gw_core')}<span><b>${tr`${num(end.short)} m till`}</b> ${tr`hade räckt för att tanken skulle växa.`}</span>`);
    if (end?.left) notes.push(`${art('st_remains')}<span><b>${tr`${num(end.left)} guld`}</b> ${tr`ligger kvar i klumpen på ${num(saveStore.data.remains?.depth ?? depth)} m. Hämta det nästa gång.`} ${tr`Dasha genom klumpen för att spränga den.`}</span>`);
    if (kind !== 'pause' && talkWaiting()) notes.push(`${art('npc_kaelen')}<span><b>${tr`Någon hemma`}</b> ${tr`har något att berätta.`}</span>`);
    else if (kind !== 'pause' && BUILDINGS.some((b) => buildingOffer(b.id).price && buildingOffer(b.id).affordable)) notes.push(`${art('tab_base')}<span>${tr`Guldet räcker till att`} <b>${tr`bygga hemma i Randen`}</b>.</span>`);
    if (kind !== 'pause' && waiting) notes.push(`${art('chest_gold')}<span><b>${waiting} ${waiting === 1 ? tr`belöning` : tr`belöningar`}</b> ${tr`väntar vid anslagstavlan.`}</span>`);
    for (const name of rpg.runBlueprintsFound) notes.push(`${art('blueprint')}<span>${tr`Ny ritning:`} <b>${name}</b></span>`);
    for (const c of rpg.runContractsDone) notes.push(`${art('contract')}<span>${tr`Kontrakt klart:`} <b>${c.title}</b></span>`);

    this.el.innerHTML = `
      <div class="report plate plate--riveted report--${kind}${record ? ' is-record' : ''}">
        <header class="report__head">
          <span class="report__medal">${kind === 'pause' ? `<img class="art" src="${(sore && ouchUrl(sore)) || vexPortrait()}" alt="">` : art(kind === 'victory' ? 'medal_gold' : record ? 'record' : 'medal_bronze', '', 'trophy')}</span>
          <div><h2>${title}</h2><p>${lead}</p></div>
          <p class="report__depth num"><b data-count="${depth}">${num(depth)}</b> m</p>
        </header>
        ${demo ? this.waitsBelow() : ''}
        ${kind === 'victory' ? `<figure class="report__win"><img alt="" src="${artUrl('win-5')}"><figcaption>${tr`God natt, chefen.`}</figcaption></figure>` : ''}
        ${kind === 'gameover' && !demo ? (sim.finalEnd ? endReport(sim.finalEnd, sim.lastHurt, sim.fate) : sim.finalLook ? lookReport(sim.finalLook, sim.lastHurt) : '') : ''}
        <dl class="report__stats num">
          ${this.stat(art('cur_gold'), tr`Guld`, rpg.runGoldEarned, '+')}
          ${this.stat(art('cur_shards'), tr`Kärnskärvor`, sim.runShardsEarned, '+')}
          ${this.stat(art('chest_wood'), tr`Kistor`, rpg.runChestsOpened)}
          ${this.stat(`<img class="art" src="${enemyPortrait('bat')}" alt="">`, tr`Besegrade`, sim.kills)}
        </dl>
        ${info ? `<div class="dive-rank"><span>${tr`Profil`} ${info.level} · ${info.name} · ${info.merit%4}/4</span>
          <span>${tr`Slem`} ${timesGrown()+1}</span><span>${tr`Dyk`} ${rpg.level}</span>
        </div>` : meritPanel(sim.meritStart!, rpg.level, timesGrown()+1, tankAt)}
                ${this.map(depth, record)}
        ${sim.isDailyRun ? '' : this.stuntReport()}
        ${sim.isDailyRun ? '' : this.ahead() + this.today()}
        ${notes.length ? `<ul class="report__notes">${notes.map((n) => `<li>${n}</li>`).join('')}</ul>` : ''}
        ${loadoutStrip(sim.mutations, !sim.isDailyRun && !sim.race, sim.time, kind === 'gameover', kind === 'gameover' && !demo)}
        ${sim.isDailyRun ? '' : buildTracker(rpg.unlockedSkills, rpg.unlockedSkills, sim)}
        <footer class="report__foot">${this.buttons()}</footer>
      </div>
      ${hints(['nav', tr`Välj`], ['confirm', tr`Tryck`], ...(kind === 'pause' ? ([['pause', tr`Fortsätt`]] as const) : []))}`;

    this.counters = [...this.el.querySelectorAll<HTMLElement>('[data-count]')].map((el) => ({ el, to: Number(el.dataset.count), from: -1 }));
    if (this.countT < 1) this.count(0);
  }

  /** What the demo leaves out, and where it is. */
  private waitsBelow(): string {
    return `<section class="demo-more">
      <div class="demo-more__row">${[1, 2, 3, 4, 5].map((i) => `<img src="${artUrl(`bx_${i}`)}" alt="">`).join('')}</div>
      <p><b>${tr`Kvar där nere:`}</b> ${tr`fem bossar, sju platser, hela berättelsen och ett hjärta som slår på 3 900 meter.`}</p>
      <a class="btn btn--gold" href="${FULL_GAME}" target="_blank" rel="noopener" data-nav="full-game"><span>${tr`Hela spelet`}</span>${icon('next')}</a>
    </section>`;
  }

  private stuntReport(): string {
    const {entries,points,total,target}=stuntRecap(this.host.sim.stuntLog);
    if(!entries.length && !target)return '';
    const top=target ?? entries[0].def;
    const credit=(n:number)=>n===1 ? tr`+1 profilpoäng` : tr`+${n} profilpoäng`;
    const title=!total ? tr`Mitt stuntmål` : tr`Dykets stunt`;
    return `<details class="ahead stunt-report" style="--prize:${top.color}">
      <summary data-nav="stunt-report">
        <img class="art" alt="" src="${stuntPortrait(top)}">
        <span class="ahead__label">
          <b>${title}${total?' · '+num(total):''}</b>
          <small>${target && total ? tr`Mitt stuntmål`+" · ":""}${top.name}${!target && entries[0].target ? ' ✓':''}</small>
        </span>
        ${points ? `<strong>${credit(points)}</strong>`:''}
        ${icon('down')}
      </summary>
      <div class="stunt-log">
        ${target?`<p>${target.goal} · ${stuntGoal(saveStore.data.stunts?.[target.id]).label}</p>`:''}
        ${entries.map(({def,count,depth,points:gain,target:completed})=>`
          <div style="--ink:${def.color}">
            <img class="art" alt="" src="${stuntPortrait(def)}">
            <span><b>${def.name} ×${num(count)}</b>
              <small>${tr`Första träffen vid ${num(depth)} m`}</small>
              <small>${stuntGoal(saveStore.data.stunts?.[def.id]).label}</small>
              ${completed ? `<small>✓ ${tr`Stuntmål klart`}</small>` : ''}
            </span>
            ${gain ? `<strong>${credit(gain)}</strong>` : ''}
          </div>`).join('')}
      </div>
    </details>`;
  }

  private today(): string {
    const board=day(),jobs=goals(board);
    const done=jobs.filter(g=>g.done).length;
    const earned=done>=2;
    const next=jobs.filter(g=>!g.done).sort((a,b)=>b.count/b.target-a.count/a.target)[0];
    return `<details class="ahead daily-report" style="--prize:${earned?'#ffd477':'#84dfff'}">
      <summary data-nav="daily-goals">
        ${art(earned?'medal_gold':'tab_daily')}
        <span class="ahead__label"><b>${tr`Frivilligt i dag`} · ${done}/3</b>
          <small>${next ? `${next.name} · ${next.count}/${next.target}` : tr`Alla dagens mål är klara`}</small>
        </span>
        <strong>${earned?tr`Dagsmärke klart`:tr`Två mål ger ett märke`}</strong>
        ${icon('down')}
      </summary>
      <div class="daily-log">
        <p class="shift-prize${board.paid?' paid':''}">${shiftHint(!!board.paid)}</p>
        ${jobs.map(g=>`<div>${g.event==='night'?workerIcon(1):art(g.art)}
          <span><b>${g.name}</b>${g.hint?`<small>${g.hint}</small>`:''}</span>
          <strong>${g.done?'✓ ':''}${g.count}/${g.target}</strong>
        </div>`).join('')}
      </div>
    </details>`;
  }

  private ahead(): string {
    const prize = nextReward();
    const chest = prize?.chest;
    const before = this.host.sim.prevBestDepthAtRunStart;
    const reached = MILESTONE_CHEST_NODES.filter(m => m.depthReq > before && storyRewards.canClaimMilestone(m.id)).at(-1);
    const house = storyHouse();
    const step = storyStep();
    const next = talkWaiting() ? tr`Någon hemma i Randen vill prata med dig.`
      : house ? tr`Bygg ${buildingDef(house).name}` : step?.goal;
    const kinds = { wood: tr`Träkista`, gold: tr`Guldkista`, cyber: tr`Cyberkista`, mythic: tr`Mytisk kista` };
    const title = chest ? kinds[chest.chestTier] : prize?.appearance ?? tr`Djupbelöningar hämtade`;
    const extra = chest && [
      prize?.blueprint ? tr`Ritning` : chest.grantsBlueprint ? tr`Upphittade ritningar är kompletta` : '',
      prize?.appearance,
    ].filter(Boolean).join(' · ');
    return `<details class="ahead" style="--prize:${chest ? CHEST_COLOR[chest.chestTier] : '#65f3bd'}">
      <summary data-nav="next-reward">
        ${chest ? chestArt(chest.chestTier) : art('medal_gold')}
        <span class="ahead__label"><b>${prize ? num(prize.at)+' m · ' : ''}${title}</b>
          ${prize ? `<small>${tr`${num(prize.left)} m från ditt rekord`}</small>` : ''}
          ${extra ? `<small class="ahead__extra">${extra}</small>` : ''}
        </span>
        ${chest ? loot(chest.gold, chest.shards, prize?.blueprint) : ''}
        ${icon('down')}
      </summary>
      <div class="ahead__more">
        ${prize ? `<p>${tr`Nästa djupbelöning`} · ${num(saveStore.data.bestDepth)} / ${num(prize.at)} m</p>${meter(prize.progress)}` : ''}
        ${reached ? `<p><b>${tr`Nytt i Belöningar`}</b> · ${reached.title} · ${tr`Öppna i Belöningar`}</p>` : ''}
        ${next ? `<p><b>${tr`Nästa steg hemma`}</b> · ${next}</p>` : ''}
      </div>
    </details>`;
  }

  /** The shaft lying down: how far this dive went, and what waits just below. */
  private map(depth: number, record: boolean): string {
    const { sim } = this.host;
    const shown = targetsBelow(sim, depth).slice(0, ON_MAP);
    if (!shown.length) return '';
    // Reserve room for every later icon before placing a pin. Scaling the whole
    // row after laying it out used to squeeze adjacent targets back together.
    const last = shown[shown.length - 1].at;
    const gap = 16;
    const here = Math.min(34,92-gap*shown.length);
    let previous = here;
    const points = shown.map((t,i)=>{
      const ideal = here+(t.at-depth)/Math.max(1,last-depth)*(92-here);
      const latest = 92-gap*(shown.length-i-1);
      const x = Math.min(latest, Math.max(previous+gap,ideal));
      previous=x;
      return {t,x};
    });
    const next = shown[0];
    const old = !record && sim.prevBestDepthAtRunStart > 0;
    return `<section class="track" style="--here:${here}%">
      <p class="track__next"><b class="num">${num(Math.max(1, Math.ceil(next.at - depth)))} m</b> ${tr`till ${next.kind === 'lump' ? tr`din klump` : next.kind === 'record' ? tr`ditt rekord` : next.name}`}</p>
      <div class="track__shaft">
        <i class="track__done"></i>
        <span class="track__pin track__pin--vex" style="left:${here}%"><img src="${vexPortrait()}" alt=""><b class="num">${num(depth)} m</b></span>
        ${points.map((p, i) => `<span class="track__pin${i ? '' : ' is-next'}" data-kind="${p.t.kind}" style="left:${p.x.toFixed(1)}%;--i:${i}"><img src="${this.pin(p.t)}" alt="${p.t.name}"><b class="num">${num(Math.round(p.t.at))} m</b></span>`).join('')}
        ${old && sim.prevBestDepthAtRunStart <= depth ? `<i class="track__old" style="left:${(here * sim.prevBestDepthAtRunStart / Math.max(1,depth)).toFixed(1)}%"></i>` : ''}
      </div>
    </section>`;
  }

  private pin(t: Target): string {
    return t.kind === 'boss' ? bossPortrait(t.tier) : artUrl(TARGET_ART[t.kind]);
  }

  private stat(picture: string, label: string, value: number, sign = ''): string {
    return `<div>${picture}<dt>${label}</dt><dd>${sign}<span data-count="${value}">${num(value)}</span></dd></div>`;
  }

  private buttons(): string {
    const b = (act: string, cls: string, label: string, ico: Parameters<typeof icon>[0], id = '') =>
      `<button type="button" class="btn ${cls}"${id ? ` id="${id}"` : ''} data-act="${act}" data-nav="${act}">${icon(ico)}<span>${label}</span></button>`;
    if (this.kind === 'pause') {
      return `${b('settings', '', tr`Inställningar`, 'settings')}${b('restart', '', tr`Börja om`, 'reroll')}${b('title', '', tr`Åk hem`, 'home')}${b('resume', 'btn--go', tr`Fortsätt`, 'play')}`;
    }
    if (this.kind === 'victory') return `${b('home', '', tr`Hem`, 'home', 'btn-go-lab')}${b('endless', 'btn--go', tr`Fortsätt neråt`, 'down')}`;
    return `${b('restart', '', tr`Dyk igen`, 'reroll')}${b('home', 'btn--go', tr`Hem till Randen`, 'home', 'btn-go-lab')}`;
  }

  private async leaveSprint(act:string){
    const race=this.host.sim.race;
    if(!race || this.leavingSprint)return;
    this.leavingSprint=true;
    const status=this.el.querySelector<HTMLElement>('[role=status]')!;
    const lock=(on:boolean)=>{
      for(const button of this.el.querySelectorAll('button'))button.disabled=on;
    };
    lock(true);
    if(race.status==='waiting' || race.status==='running')status.textContent=tr`Kontrollerar dyket…`;
    const board=await finish(race);
    if(this.host.sim.race!==race)return;
    if(act==='exit-hunt')return this.host.openTitle();
    if(act==='hunt')return this.host.openHunt();
    if(!race.ticket)return this.host.startSprint(localSprint());
    if(!board || race.status!=='verified' || pending())return this.host.openHunt();
    status.textContent=tr`Förbereder nästa dyk…`;
    try{
      const next=await ranked(board,saveStore.data.settings.showRivals!==false);
      if(this.host.sim.race===race)this.host.startSprint(next);
    }catch{
      if(this.host.sim.race!==race)return;
      this.leavingSprint=false;
      lock(false);
      verifiedReport(this.el,race,board);
      status.textContent+=' · '+tr`Kunde inte starta. Försök igen om en stund.`;
    }
  }

  act(act: string): void {
    if(this.host.sim.race){
      if(this.leavingSprint)return;
      if(act==='resume')this.actions.resume();
      else if(['hunt','rematch','exit-hunt'].includes(act))void this.leaveSprint(act);
      return;
    }
    if (act === 'build-pin' || act === 'build-clear') {
      changeBuild(this.el, act, rpg.unlockedSkills, rpg.unlockedSkills);
      this.host.nav.enter(this.el, act === 'build-pin' ? 'build-clear' : 'build-pin');
      sfx.playUiMove();
      return;
    }
    if (act === 'settings') this.host.openSettings();
    else if (act === 'restart') this.actions.restart();
    else if (act === 'resume') this.actions.resume();
    else if (act === 'endless') this.actions.endless();
    else if (act === 'home') this.actions.home();
    else if (act === 'title') {
      const saved = this.host.sim.usesStoryStop && achievements.loadSuspendedRun();
      this.host.sim.abandonRun();
      this.host.toasts.push({
        title: saved ? tr`Dyket är pausat` : tr`Dyket avslutades`,
        body: saved ? tr`Du kan fortsätta från utposten på ${num(saved.depth)} m.` : tr`Guld och skärvor är sparade.`,
        art: 'tab_base',
      });
      this.host.openHome();
    }
  }

  back(): void {
    if(this.host.sim.race){
      if(this.kind==='pause')this.act('resume');
      else this.act('hunt');
      return;
    }
    if (this.kind === 'pause') this.actions.resume();
  }

  /** Numbers roll up once when the report opens. */
  private count(t: number): void {
    const e = 1 - (1 - t) ** 3;
    for (const c of this.counters) {
      const v = Math.round(c.to * e);
      if (v === c.from) continue;
      c.from = v;
      c.el.textContent = num(v);
    }
  }

  update(dt: number): void {
    if (this.countT >= 1) return;
    const before = Math.floor(this.countT * 12);
    this.countT = Math.min(1, this.countT + dt / 0.9);
    this.count(this.countT);
    if (Math.floor(this.countT * 12) !== before) sfx.playSkillTick(this.countT);
  }
}
