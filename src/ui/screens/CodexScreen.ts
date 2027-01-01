import { MINERS, minerDepth, minerKey, minersHome, minersKnown } from '../../story/Miners';
import { EmblemsView, emblemsToTap } from './EmblemsView';
import { heard } from '../../game/Moments';
import { Film } from '../../story/film/Film';
import { practiceFor } from './StuntSchool';
import { stuntCount, stuntGoal, stuntRanks } from '../../rpg/StuntMastery';
import { ArchiveReel } from '../ArchiveReel';
import { trackWild } from '../../rpg/Build';
import { wildBook, refreshWild } from '../WildBook';
import { PairStage } from '../PairStage';
import { nightBook } from '../NightBook';
import { chooseWorker } from '../../rpg/NightShift';
import { pinLook } from '../../rpg/LastLooks';
import { endBook } from '../EndBook';
import { favoriteLook, lookBook } from '../LookBook';
import { frameShelf, framedPortrait } from '../ProfileFrame';
import { equipFrame } from '../../rpg/Profile';
import { cardBook, useBook, pairBook, refreshPairs, selectPair } from '../CardBook';
import { buildTracker, changeBuild } from '../BuildTracker';
import { albumFull, photos, setPhotoTarget } from '../../rpg/EyeAlbum';
import { pinCollection } from '../RushPin';
import { stunts, stuntCard, trackStunt } from '../../game/dive/Stunts';
import { foundFaces, outtakes } from '../../rpg/Outtakes';
import { artUrl } from '../../assets/artFiles';
import { PEOPLE, STORY } from '../../rpg/catalog/Story';
import { stepsDone } from '../../rpg/Story';
import { episodes, scenes } from '../../audio/StoryVoices';
import { profilePortrait, stuntPortrait } from '../Portraits';
import { gradeLabel } from '../html';
import { sfx } from '../../audio/AudioEngine';
import { ZONES } from '../../core/Constants';
import { FLOW_TIERS, LADDER, LINES, TRICKS, type TrickDef, type TrickLine, type TrickTrigger } from '../../game/Tricks';
import { tr, word } from '../../i18n';
import { tankBook, updateTankBook } from '../TankBook';
import { cycleRank, profile, title, fullWeeks, portraitOptions, depthPrizes } from '../../rpg/Profile';
import { growthOffer, growthNeed, timesGrown, RANKS, TRAITS } from '../../rpg/Growth';
import { SKILL_NODES } from '../../rpg/catalog/Skills';
import { saveStore } from '../../rpg/SaveStore';
import { hasMemory, memoryLines, memoriesFound, memoriesUnread, readMemories } from '../../rpg/Memories';
import { MEMORIES } from '../../rpg/catalog/Memories';
import { RELIC_CATALOG, TAG_SET_BONUSES } from '../../rpg/catalog/Relics';
import { getRelicStatLines } from '../../rpg/StatLines';
import { BOSS_ROSTER, ENEMY_INFO, EnemyType } from '../../world/Entities';
import { art, tagArt } from '../Art';
import { claimTrophies } from '../Claims';
import { heading, hints, key, loot, num, statList } from '../html';
import { icon } from '../Icons';
import { bossPortrait, enemyPortrait } from '../Portraits';
import { CodexTab, Screen, UiHost } from '../Screen';
import { TIER_COLORS } from '../../rendering/vex/shared';
import { TrickStage } from '../TrickStage';

const TABS: readonly { id: CodexTab; label: string; art: string }[] = [
  { id: 'emblems', label: tr`Emblemen`, art: 'tab_trophies' },
  { id: 'profile', label: tr`Profil`, art: 'tab_genetics' },
  { id: 'tricks', label: tr`Trick`, art: 'tab_tricks' },
  { id: 'bestiary', label: tr`Fiender`, art: 'tab_beasts' },
  { id: 'relics', label: tr`Reliker`, art: 'tab_relics' },
  { id: 'memories', label: tr`Minnen`, art: 'st_memory' },
];

const BOSS_TIPS: readonly string[] = [
  tr`Lura den att rusa in i väggen, då står den still. Slå sedan loss vikten ovanför den.`,
  tr`Isen landar i ett mönster med en lucka. Slå loss istappen när hon står under den.`,
  tr`Stå högt när syran stiger. Putta på en tunna så rullar den rakt mot kolossen.`,
  tr`Håll dig i glipan mellan strålarna. Kliv på ventilen när smeden står över den.`,
  tr`Ha en spegel mellan er när hon siktar, så studsar ljuset tillbaka på henne.`,
  tr`Allt på en gång. Ladda spolarna vid väggarna och kortslut maskinen.`,
];

const HOW: Record<TrickTrigger, string> = {
  stomp: tr`Studsa på ett huvud`,
  perfect: tr`Tryck hopp precis när du landar på ett huvud`,
  bounce: tr`Studsmatta, isnät eller explosion`,
  double: tr`Dubbelhopp`,
  wall: tr`Hopp från väggen`,
  swing: tr`Vänd längst ut på linan`,
  release: tr`Släpp linan på väg upp`,
  dash: 'Dash',
  roll: tr`Tryck hopp när du landar, eller landa med fart i sidled`,
  loop: tr`Ett helt varv runt linans fäste`,
  spin: tr`Hopp i luften med vänster spak i mitten`,
  front: tr`Hopp i luften med spaken framåt`,
  back: tr`Hopp i luften med spaken ner eller bakåt`,
  grab: tr`Hopp i luften med spaken rakt upp`,
  whirl: tr`Snurra siktet ett helt varv`,
};
const TIERS: readonly { name: string; when: string }[] = [
  { name: tr`Alltid`, when: tr`Från första hoppet` },
  { name: tr`Varm`, when: tr`${FLOW_TIERS[1]} % flyt eller combo x5` },
  { name: tr`Het`, when: tr`${FLOW_TIERS[2]} % flyt eller combo x10` },
  { name: tr`I zonen`, when: tr`${FLOW_TIERS[3]} % flyt eller combo x14` },
];

const LINE_NAMES: readonly [TrickLine, string][] = [
  ['spin', tr`Sidled`],
  ['front', tr`Framåt med skruv`],
  ['back', tr`Bakåt med skruv`],
  ['grab', tr`Med vapnet`],
];

/** Everything found so far: trophies to cash in, enemies to learn and relics to look up. */
export class CodexScreen extends Screen {
  readonly opaque = true;
  private current: CodexTab = 'emblems';
  private readonly album: EmblemsView;
  private stage = new TrickStage();
  private readonly reel = new ArchiveReel();
  private demo?:PairStage;
  private episode: number | null = null;

  private recordings(): string {
    const groups = episodes(saveStore.data.story);
    const page = Math.min(this.episode ?? groups.length - 1, groups.length - 1);
    const list = groups[page];
    const start = scenes[list[0]];
    const speaker = PEOPLE[start.lines[0][0]];
    const title = start.chapter ? tr`Kapitel ${start.chapter}` : tr`Förspel vid Randen`;
    const turn = (dir: number) => `<button type="button" class="btn btn--icon" data-act="episode" data-arg="${dir}" data-nav="episode-${dir}"
      aria-label="${dir < 0 ? tr`Föregående inspelning` : tr`Nästa inspelning`}">${icon(dir < 0 ? 'back' : 'next')}</button>`;
    return `<details class="recordings pins plate" open style="--speaker:${speaker.color}">
      <summary data-nav="recordings">${tr`Röster från Randen`} · ${groups.flat().length}/${scenes.length}</summary>
      <button type="button" class="btn recordings__film" data-act="film" data-nav="film">
        <img alt="" src="${artUrl('scene-lamps-small')}"><span><b>${tr`Natten då Schakt 9 brast`}</b><small>${tr`Se filmen igen`}</small></span>${icon('play')}
      </button>
      <button type="button" class="btn recordings__film" data-act="slide" data-nav="slide">
        <img alt="" src="${artUrl('zone-slide')}"><span><b>${tr`Rasbranten`}</b><small>${tr`Spela början igen. Din sparfil rörs inte.`}</small></span>${icon('play')}
      </button>
      <button type="button" class="btn recordings__film" data-act="cart" data-nav="cart">
        <img alt="" src="${artUrl('zone-cart-coaster')}"><span><b>${tr`Malmbanan`}</b><small>${tr`Åk gruvvagnen`}</small></span>${icon('play')}
      </button>
      ${heard('operated') || !saveStore.data.limbs ? `<button type="button" class="btn recordings__film" data-act="operate" data-nav="operate">
        <img alt="" src="${artUrl('op-2')}"><span><b>${tr`Operationen`}</b><small>${tr`Gräv i dig själv en gång till`}</small></span>${icon('play')}
      </button>` : ''}
      ${heard('tuned') ? `<button type="button" class="btn recordings__film" data-act="radio" data-nav="radio">
        <img alt="" src="${artUrl('dt-radio')}"><span><b>${tr`Vrid in radion`}</b><small>${tr`Två av stationerna är gömda`}</small></span>${icon('play')}
      </button>` : ''}
      ${heard('piped') ? `<button type="button" class="btn recordings__film" data-act="pipes" data-nav="pipes">
        <img alt="" src="${artUrl('dt-pipes')}"><span><b>${tr`Bli röret`}</b><small>${tr`Tre rum, sex hål och en packning`}</small></span>${icon('play')}
      </button>` : ''}
      ${heard('echoed') || saveStore.data.story.told.includes('nova+') ? `<button type="button" class="btn recordings__film" data-act="echo" data-nav="echo">
        <img alt="" src="${artUrl('scene-lesson-small')}"><span><b>${tr`Nova härmar`}</b><small>${tr`Hon gör som du, en sekund senare`}</small></span>${icon('play')}
      </button>` : ''}
      ${heard('filed') ? `<button type="button" class="btn recordings__film" data-act="papers" data-nav="papers">
        <img alt="" src="${artUrl('win-4')}"><span><b>${tr`Personalakten`}</b><small>${tr`Stämpla dina egna dödsfall`}</small></span>${icon('play')}
      </button>` : ''}
      ${heard('night') ? `<button type="button" class="btn recordings__film" data-act="night" data-nav="night">
        <img alt="" src="${artUrl('dt-night')}"><span><b>${tr`Sista natten`}</b><small>${tr`Dansa med hela byn`}</small></span>${icon('play')}
      </button>` : ''}
      ${heard('signed') ? `<button type="button" class="btn recordings__film" data-act="signed" data-nav="signed">
        <img alt="" src="${artUrl('dt-signed')}"><span><b>${tr`Underskrifterna`}</b><small>${tr`Tre slag, och sen två`}</small></span>${icon('play')}
      </button>` : ''}
      ${heard('elva') ? `<button type="button" class="btn recordings__film" data-act="homecoming" data-nav="homecoming">
        <img alt="" src="${artUrl('dt-breakfast')}"><span><b>${tr`Uppåt`}</b><small>${tr`Vägen hem med Elva`}</small></span>${icon('play')}
      </button>` : ''}
      ${heard('tree') ? `<button type="button" class="btn recordings__film" data-act="tree" data-nav="tree">
        <img alt="" src="${artUrl('dt-tree')}"><span><b>${tr`Lampträdet`}</b><small>${tr`Alla är hemma, och Mor sover`}</small></span>${icon('play')}
      </button>` : ''}
      ${heard('elva') ? `<section class="miners"><header><b>${tr`Lamporna under Hjärtat`}</b><small>${tr`${minersHome()} av ${minersKnown()} är hemma`}</small></header>
        ${MINERS.slice(0, minersKnown()).map((who, i) => heard(minerKey(i))
          ? `<figure><img alt="" src="${artUrl(who.art)}" loading="lazy"><figcaption><b>${who.name}</b><small>${who.line}</small></figcaption></figure>`
          : `<figure class="is-dark"><img alt="" src="${artUrl(who.art)}" loading="lazy"><figcaption><b>${tr`Någon knackar`}</b><small>${tr`${minerDepth(i)} m ner`}</small></figcaption></figure>`).join('')}
      </section>` : ''}
      ${stepsDone() > STORY.findIndex((s) => s.id === 'overseer') ? `<button type="button" class="btn recordings__film" data-act="credits" data-nav="credits">
        <img alt="" src="${artUrl('win-5')}"><span><b>${tr`Eftertexterna`}</b><small>${tr`Nästan slut`}</small></span>${icon('play')}
      </button>` : ''}
      ${heard('street') ? `<button type="button" class="btn recordings__film" data-act="street" data-nav="street">
        <img alt="" src="${artUrl('zone-street')}"><span><b>${tr`Kvarnens gata`}</b><small>${tr`Under fyrtio decibel, hela vägen`}</small></span>${icon('play')}
      </button>` : ''}
      <section class="recordings__deck">
        <div class="recordings__cover">
          <img alt="" src="${artUrl(speaker.face)}">
          <div class="recordings__picker">
            ${groups.length > 1 ? turn(-1) : ''}
            <b aria-live="polite">${title}</b>
            ${groups.length > 1 ? turn(1) : ''}
          </div>
          <strong>${start.title}</strong>
          <button type="button" class="btn btn--go" data-act="chapter" data-arg="${list[0]}" data-nav="listen-chapter">
            ${icon('play')}${tr`Spela i följd`}
          </button>
        </div>
        <div class="recordings__list">${list.map((i, j) => {
          const s = scenes[i];
          return `<button type="button" class="btn" data-act="recording" data-arg="${i}" data-nav="listen-${i}">
            <span>0${j+1}</span>${s.title}<small>${tr`${s.lines.length} repliker`}</small>${icon('sound')}
          </button>`;
        }).join('')}</div>
      </section>
    </details>`;
  }

  constructor(host: UiHost) {
    super(host, 'codex-screen');
    this.album = new EmblemsView(host);
    this.el.addEventListener('pointermove', (e) => this.album.open && this.album.tilt(this.el, e.clientX, e.clientY));
  }

  override leave(): void { this.demo=undefined; this.reel.close(); }

  setTab(tab: CodexTab): void {
    if(this.current!==tab) { this.demo=undefined; this.reel.close(); }
    this.current = tab;
    if (!this.el.classList.contains('show')) return;
    this.paint();
    this.host.nav.enter(this.el, `tab-${tab}`);
  }

  startFocus(): string {
    return `tab-${this.current}`;
  }

  /** Device changes redraw key hints. Keep the open shelves and the grade being compared. */
  override repaint(): void {
    const body = this.el.querySelector('.codex__body');
    if (!body || this.el.dataset.tab !== this.current) return super.repaint();
    const scroll = body.scrollTop;
    const shelves = new Map<string,boolean>();
    for (const section of body.querySelectorAll('details')) {
      const key = section.querySelector<HTMLElement>(':scope > summary')?.dataset.nav;
      if (key) shelves.set(key,section.open);
    }
    const tankTier=body.querySelector<HTMLElement>('[data-act=tankTier][aria-pressed=true]')?.dataset.arg;
    const tankFilter=body.querySelector<HTMLElement>('[data-act=tankFilter][aria-pressed=true]')?.dataset.arg;
    const selected = body.querySelector<HTMLElement>('.book-focus')?.dataset.id;
    const tier = body.querySelector<HTMLElement>('[data-act=book-tier][aria-pressed=true]')?.dataset.arg;
    this.paint();
    const book = this.el.querySelector('.card-book');
    if (book && selected && shelves.get('card-book')) book.outerHTML = cardBook(selected, tier ? Number(tier) : undefined);
    for (const section of this.el.querySelectorAll('details')) {
      const key = section.querySelector<HTMLElement>(':scope > summary')?.dataset.nav;
      if (key && shelves.has(key)) section.open = shelves.get(key)!;
    }
    if(tankTier)updateTankBook(this.el,'tankTier',tankTier);
    else if(tankFilter)updateTankBook(this.el,'tankFilter',tankFilter);
    if(this.current==='profile')this.demo?.mount(this.el);
    this.el.querySelector('.codex__body')!.scrollTop = scroll;
    this.host.nav.refresh();
  }

  paint(): void {
    const at = this.el.querySelector<HTMLElement>('.codex__body')?.scrollTop ?? 0;
    const same = this.el.dataset.tab === this.current;
    this.el.dataset.tab = this.current;
    this.el.innerHTML = `
      <header class="lab-bar">
        <button type="button" class="btn btn--icon" data-act="back" data-nav="back" aria-label="${tr`Tillbaka`}">${icon('back')}</button>
        ${key('tabPrev')}
        <nav class="tabs" role="tablist" aria-label="${tr`Arkiv`}">${TABS.map(
          (t) => `<button type="button" class="tab${t.id === this.current ? ' is-on' : ''}" role="tab" aria-selected="${t.id === this.current}" data-act="tab" data-arg="${t.id}" data-nav="tab-${t.id}"><span class="tab__art">${art(t.art)}</span><span class="tab__label">${t.label}</span>${this.current !== t.id && ((t.id === 'memories' && memoriesUnread()) || (t.id === 'emblems' && emblemsToTap())) ? '<i class="shelf__dot"></i>' : ''}</button>`
        ).join('')}</nav>
        ${key('tabNext')}
        <h1 class="lab-bar__title">${tr`Arkivet`}</h1>
      </header>
      <main class="codex__body scroll" role="tabpanel">${
        this.current === 'emblems' ? this.album.html() : this.current === 'profile' ? this.profile() : this.current === 'tricks' ? this.tricks() : this.current === 'bestiary' ? this.bestiary() : this.current === 'relics' ? this.relics() : this.memories()
      }</main>
      ${hints(['nav', tr`Bläddra`], ['tabNext', tr`Nästa flik`], ['back', tr`Tillbaka`])}`;
    if (this.current === 'tricks') this.stage.mount(this.el.querySelector<HTMLElement>('.tricks__stage')!);
    if (this.current === 'profile') this.reel.mount(this.el);
    if (same) this.el.querySelector<HTMLElement>('.codex__body')!.scrollTop = at;
  }

  private profile(): string {
    const d = saveStore.data;
    const info=profile(), merit=info.merit, growth=timesGrown();
    const pic=portraitOptions(info.level);
    const last=d.recentDive;
    const favorite=TRICKS.filter(t=>d.tricks[t.id]).sort((a,b)=>d.tricks[b.id]-d.tricks[a.id])[0];
    return `
      <div class="rank-line">
        <div><button class="vex-photo${pic.prizes>=3?' fishbowl':''}" aria-label="${tr`Byt pose`}" data-act="pose" data-nav="pose" ${pic.count===1?'disabled':''}>
          ${framedPortrait(pic)}
          ${pic.prizes>=3?`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="ivory" stroke="#034461" stroke-width="2" d="M12 4Q0 -2 3 10T8 21Q12 10 16 21Q20 23 21 9Q23 0 12 4Z"/></svg>`:''}
          ${pic.prizes?`<em>VEX · 01</em>`:''}
          <small>${pic.index+1}/${pic.count} ${pic.count>1?'↻':''}</small>
        </button><span>${tr`Profil`} · ${tr`Nivå`} ${1 + Math.floor(merit / 4)}<b>${info.name}</b>
        ${info.tier?`<button class="btn" data-nav="title" data-act="title">${tr`Byt titel`}</button>`:''}
        <small>${merit % 4}/4 · ${tr`Kapitel, trick och bedrifter`}</small>${favoriteLook()}</span></div>
        <div>${art('gw_core')}<span>${tr`Slem`} · ${tr`Nivå`} ${growth + 1}<b>${title(growth)}</b>
        <small>${growth} · ${tr`Permanenta förbättringar`}</small></span></div>
      </div>
      <div class="profile-log">
        <section class="shelf plate">${heading(art('tab_relics'), tr`Kort och byggen`)}
        ${cardBook()}${pairBook()}${wildBook()}
        <div class="archive-build">${buildTracker(last?.cards ?? [])}</div>
        </section>
        <section class="shelf plate">${heading(art('tab_genetics'), tr`Utseende`)}
        ${frameShelf(pic)}
        <details class="pins"><summary data-nav="depth-prizes">${tr`Profilposer`} · ${pic.count}${pic.next?' · '+tr`Nästa vid nivå ${pic.next}`:''} · ${tr`Djupmål`} ${pic.prizes}/4</summary>
          <p>${pic.count>1?tr`Tryck på porträttet för att byta pose.`:tr`En ny min var fjärde profilnivå.`}</p>
          ${depthPrizes.map(p=>`<p>${d.bestDepth>=p.at?'✓':'◇'} ${num(p.at)} m · ${p.name}</p>`).join('')}
          ${pic.prizes>=2?`<button class="btn" data-act="helmet" data-nav="helmet">${pic.helmet?tr`Ta av hjälmen`:tr`Ta på hjälmen`}</button>`:''}
        </details>
        </section>
        <section class="shelf plate">${heading(art('st_memory'), tr`Miner och foton`)}
        ${endBook()}
        ${lookBook()}
        <details class="pins outtake-book">
          <summary data-nav="outtakes">${tr`Bortklippta miner`} · ${foundFaces()}/${outtakes.length}</summary>
          <p>${foundFaces() === outtakes.length ? tr`Alla sex · +1 profilnivå` : tr`Peta på Vex på startskärmen. Alla sex ger en profilnivå.`}</p>
          ${foundFaces() ? `<small>${tr`Tryck på en min för att höra den igen.`}</small>` : ''}
          <div>${outtakes.map((face, i) => i < foundFaces() ?
            `<button type="button" class="btn" data-act="outtake" data-arg="${i}" data-nav="outtake-${i}" style="--ink:${face.color}">
              <img src="${profilePortrait(face.mood, false)}" alt="">${face.name} ${icon('sound')}
            </button>` : `<span aria-hidden="true">${icon('lock')}</span>`).join('')}</div>
        </details>
        ${d.eyePhotos?.length ? `<details class="pins eye-album"><summary data-nav="eye">${tr`Båda med hem?`} · ${d.eyePhotos.length}/3</summary>
          <p>${albumFull(d.eyePhotos) ? tr`Album klart · +1 profilnivå` : tr`Välj ett foto att jaga i vanliga dyk. Alla tre ger en profilnivå.`}</p>
          <div class="eye-roll">${photos.map((p, i) => {
            const found = d.eyePhotos!.includes(p.id);
            return `<button type="button" class="eye-print" data-nav="eye-${p.id}" data-act="eye" data-arg="${p.id}" aria-pressed="${d.eyeTarget===p.id}">
              <span class="eye-shot">${found ? `<img alt="" src="${profilePortrait(p.mood,false)}">` : icon('lock')}
                <small>0${i + 1} ${found ? '✓' : ''}</small></span>
              <b>${p.hint}</b>${found ? `<em>${p.caption}</em>` : ''}
            </button>`;
          }).join('')}</div>
          <button class="btn" data-act="eye" data-nav="eye-replay">${d.replayEye?tr`Avboka omspelning`:tr`Fånga ditt öga nästa dyk`}</button>
        </details>` : ''}
        </section>
        <section class="shelf plate">${heading(art('medal_gold'), tr`Meriter`)}
        ${fullWeeks()?`<p>${art('tab_daily')}<b>${tr`Sju liv senare`} × ${fullWeeks()}</b> · ${tr`Alla sju kistor öppnade`}</p>`:''}
        ${d.story.cinema?.films[0] && d.story.cinema.films[1]?`<p>${art('npc_nova')}<b>${tr`Stuntdubbel`}</b> · ${tr`Novas filmstudio`} 2/2</p>`:''}
        <p>${art('medal_gold')}<span><b>${tr`Dagsmärken`} × ${d.badges??0}</b> · ${tr`Hela skift`} × ${d.fullShifts??0} · ${tr`${merit} meriter`}
        ${info.next ? ' · '+tr`${32-merit%32} kvar till ${info.next}`:''}</span></p>
        ${pinCollection()}
        ${nightBook()}
        ${last?`<p>${art('record')}<span><b>${tr`Senaste dyket`}</b> · ${last.depth} m · ${tr`Nivå`} ${last.level}
          ${last.cards.length?' · '+last.cards.map(id=>SKILL_NODES.find(n=>n.id===id)?.name).filter(Boolean).join(' · '):''}</span></p>`:''}
        </section>
        <section class="shelf plate">${heading(art('gw_core'), tr`Tanken`)}
        <p>${art('gw_core')}<span>${growth===TRAITS.length*RANKS?tr`Tanken är full`:growthOffer()?.length?tr`Ett val väntar i tanken.`:tr`Nästa tankval vid ${growthNeed()} m`}${favorite?' · '+tr`Favorittrick`+' '+favorite.name+' × '+d.tricks[favorite.id]:''}</span></p>
        ${tankBook()}
        </section>
      </div>`;
  }

  private stuntBook(): string {
    const {stunts: counts, bestHeadRun} = saveStore.data;
    const medals = stunts.filter(s => stuntCard(s.id));
    const collected = medals.filter(s => stuntCount(counts?.[s.id])).length;
    const earned = stunts.filter(s => stuntCount(counts?.[s.id])).length;
    const gold = stunts.filter(s => stuntCount(counts?.[s.id]) >= stuntRanks[stuntRanks.length - 1].at).length;
    return `<details class="pins plate stunt-book" open>
      <summary data-nav="stunt-book">${tr`Stunt i vanliga dyk`} · ${earned}/${stunts.length}</summary>
      <p>${tr`Huvuden i rad · rekord`} <b class="num">${bestHeadRun ?? 0}</b> · <b class="stunt-gold">${icon('trophy')} ${tr`Guld`} ${gold}/${stunts.length}</b><br>${tr`Få en profilpoäng vid 1, 5 och 15 träffar per stunt.`} ${tr`Välj ett stunt att följa tills du klarar det.`}</p>
      <button class="btn btn--go" data-nav="school" data-act="school">${tr`Stuntskola`} · <span data-lesson>${practiceFor(saveStore.data.stuntTarget).label}</span></button>
      <div class="stunt-book__grid">${stunts.map(s => {
        const n = stuntCount(counts?.[s.id]);
        const rank = stuntGoal(n);
        const active=saveStore.data.stuntTarget===s.id;
        const header = s === medals[0] ? `<div class="stunt-divider">
          <b>${tr`Kortstunt`} · ${collected}/${medals.length}</b>
          ${tr`Välj ett mål här så märks korten du behöver med ◆ när du går upp i nivå.`}
        </div>` : '';
        return `${header}<button type="button" class="stunt-entry${n ? ' earned' : ''}" style="--ink:${s.color}" data-nav="stunt-${s.id}" data-act="targetStunt" data-arg="${s.id}" aria-pressed="${active}">
          <img alt="" src="${stuntPortrait(s)}">
          <span><span class="stunt-title">${s.name} <strong class="num">${n ? '×' + num(n) : ''}</strong></span>
          <span class="stunt-goal">${s.goal}</span>
          <span class="stunt-rank" style="--metal:${rank.color};--done:${rank.progress}">
            <span aria-hidden="true">${stuntRanks.map((r,i)=>`<i style="color:${i<rank.earned?r.color:'#405261'}">${icon('star')}</i>`).join('')}</span>
            <span class="stunt-bar" aria-hidden="true"></span>
            ${rank.label}
          </span>
          <span class="stunt-track">${icon('check')}${tr`Mitt stuntmål`}</span></span>
        </button>`;
      }).join('')}</div>
    </details>`;
  }

  private tricks(): string {
    const done = saveStore.data.tricks;
    const row = (t: TrickDef, step = false) => {
      const n = done[t.id] ?? 0;
      return `<button type="button" class="trick${n ? ' is-done' : ''}" style="--accent:${TIER_COLORS[t.tier]}" data-act="trick" data-arg="${t.id}" data-nav="k-${t.id}"><b>${t.name}</b><span>${step ? TIERS[t.tier].name : t.link && t.link > 1 ? tr`Huvud ${t.link} i rad` : HOW[t.on[0]]}</span><small class="num">${n ? tr`${num(n)} gjorda` : tr`Inte gjord än`}</small></button>`;
    };
    const inLine = new Set(Object.values(LINES).flat());
    const line = ([id, name]: readonly [TrickLine, string]) =>
      `<section style="--accent:${TIER_COLORS[1]}">${heading('', name, HOW[id])}
          <div class="tricks__list">${LINES[id].map((k) => row(TRICKS.find((t) => t.id === k)!, true)).join('')}</div></section>`;
    const found = TRICKS.filter((t) => done[t.id]).length;
    return `<div class="tricks">
      <aside class="tricks__side plate"><div class="tricks__stage"></div>
        <p><b class="num">${found}/${TRICKS.length}</b> ${tr`trick gjorda`}</p>
        <p class="tricks__tip">${tr`Tryck hopp i luften och styr med vänster spak. Varje tryck går ett steg längre, men du får betalt först när du landar med tricket klart.`}</p></aside>
      <div>${this.stuntBook()}${LINE_NAMES.map(line).join('')}<section style="--accent:${TIER_COLORS[2]}">${heading('', tr`Volttrappan`, tr`Studsa från huvud till huvud utan att landa`)}
          <div class="tricks__list">${LADDER.map((t) => row(t)).join('')}</div></section>
        ${TIERS.map(
          (tier, i) => `<section style="--accent:${TIER_COLORS[i]}">${heading('', tier.name, tier.when)}
          <div class="tricks__list">${TRICKS.filter((t) => t.tier === i && !t.link && !inLine.has(t.id)).map((t) => row(t)).join('')}</div></section>`
        ).join('')}</div></div>`;
  }

  focus(el: HTMLElement): void {
    if (el.dataset.act === 'trick') this.stage.show(el.dataset.arg!);
  }

  update(dt: number): void {
    if (this.current === 'tricks') this.stage.update(dt);
    if (this.current === 'profile') this.demo?.update(dt);
  }

  private bestiary(): string {
    const d = saveStore.data;
    const kills = (t: string) => d.bestiary[t] ?? 0;
    const enemies = (Object.keys(ENEMY_INFO) as EnemyType[]).sort((a, b) => kills(b) - kills(a));
    return `
      ${heading(art('medal_gold'), tr`Bossar`)}
      <div class="beasts beasts--boss">${BOSS_ROSTER.map((b, i) => {
        const beaten = d.highestBossCleared > i;
        const seen = beaten || d.bestDepth >= b.depth - 30;
        return `<article class="beast plate${seen ? '' : ' is-unseen'}" tabindex="-1" data-nav="boss-${i}">
          <span class="beast__img"><img src="${bossPortrait(i)}" alt=""></span>
          <div><h4>${seen ? b.name : tr`Okänd varelse`}</h4><p class="num">${num(b.depth)} m${beaten ? `<span class="chip">${icon('check')}${tr`Besegrad`}</span>` : ''}</p><p>${seen ? BOSS_TIPS[i] : tr`Dyk djupare för att lära känna den.`}</p></div></article>`;
      }).join('')}</div>
      ${heading(art('tab_beasts'), tr`Fiender`)}
      <div class="beasts">${enemies
        .map((t) => {
          const info = ENEMY_INFO[t];
          const n = kills(t);
          return `<article class="beast plate${n ? '' : ' is-unseen'}" tabindex="-1" data-nav="e-${t}">
            <span class="beast__img"><img src="${enemyPortrait(t)}" alt=""></span>
            <div><h4>${n ? info.name : tr`Okänd fiende`}</h4><p class="num">${n ? tr`${num(n)} besegrade` : tr`Inte mött än`}</p>${n ? `<p>${info.role}.</p><p class="beast__tip">${icon('info')}${info.counter}.</p>` : ''}</div></article>`;
        })
        .join('')}</div>`;
  }

  private relics(): string {
    return `
      ${heading(art('tag_kristall'), tr`Set`, tr`Samla flera reliker med samma element`)}
      <div class="sets">${TAG_SET_BONUSES.map(
        (t) => `<article class="set plate" style="--accent:${t.color}" tabindex="-1" data-nav="set-${t.tag}">${tagArt(t.tag)}<div><h4>${word(t.tag)}</h4><p><b class="num">2</b>${t.tier2}</p><p><b class="num">4</b>${t.tier4}</p></div></article>`
      ).join('')}</div>
      ${heading(art('tab_relics'), tr`Alla reliker`, tr`${RELIC_CATALOG.length} att hitta`)}
      <div class="relics">${RELIC_CATALOG.map(
        (r) => `<article class="relic plate" style="--accent:${r.color}" tabindex="-1" data-nav="r-${r.id}">${art(r.id)}<div><h4>${r.name} ${gradeLabel(r.id)}</h4><p class="relic__tags">${[...new Set(r.tags)].map((t) => tagArt(t)).join('')}${[...new Set(r.tags)].map(word).join(', ')}</p>${statList(getRelicStatLines(r).filter((l) => !l.text.includes('/4')))}</div></article>`
      ).join('')}</div>`;
  }

  /** What Gripen has let go of, in the order it happened. The gaps say where to look. */
  private memories(): string {
    const found = memoriesFound().length;
    readMemories();
    return `
      ${this.recordings()}
      ${heading(art('st_memory'), tr`${found} av ${MEMORIES.length} minnen`, tr`Jaga Gripen i schaktet. Tre träffar, så släpper den ett.`)}
      <button type="button" class="btn memory__play" data-act="memory" data-nav="memory-radio" data-arg="radio">
        ${icon('sound')} ${tr`Spela radiologgen`} · ${memoryLines('radio').length}/${ZONES.length}
      </button>
      ${found > 1 ? `<button type="button" class="btn memory__play" data-act="memory" data-nav="memory-all" data-arg="all">
        ${icon('play')} ${tr`Spela alla hittade minnen`}
      </button>` : ''}
      <div class="memories">${MEMORIES.map((m, i) => {
        const zone = ZONES.find((z) => z.id === m.zone)!;
        const got = hasMemory(m.id);
        const entries = got ? memoryLines(m.id).length : 0;
        return `<article class="memory plate${got ? '' : ' is-unseen'}" style="--accent:${zone.accent}" tabindex="-1" data-nav="m-${m.id}">
          ${art('st_memory')}<div><p class="memory__where"><b class="num">${i + 1}</b>${saveStore.data.bestDepth >= zone.min ? zone.name : tr`${num(zone.min)} m ner`}</p>
          <h4>${got ? m.title : tr`Inte hittat än`}</h4>${got ? `<p>${m.text}</p>` : ''}
          ${entries ? `<button type="button" class="btn memory__play" data-act="memory" data-nav="memory-${m.id}" data-arg="${m.id}">
            ${icon('sound')} ${entries > 1 ? tr`Spela upp` + ' · ' + tr`${entries} repliker` : tr`Spela minne`}
          </button>` : ''}
          </div></article>`;
      }).join('')}</div>`;
  }

  act(act: string, arg: string, el: HTMLElement): void {
    if (act === 'cart') return this.host.rideCart(true);
    if (act === 'operate') return this.host.operate(true);
    if (act === 'radio') return this.host.tuneRadio(true);
    if (act === 'street') return this.host.walkStreet();
    if (act === 'pipes') return this.host.bePipe(true);
    if (act === 'echo') return this.host.teachNova(true);
    if (act === 'papers') return this.host.stampPapers(true);
    if (act === 'night') return this.host.lastNight(true);
    if (act === 'signed') return this.host.playSigned(true);
    if (act === 'tree') return this.host.playTree(true);
    if (act === 'homecoming') return this.host.playHomecoming(true);
    if (act === 'credits') return this.host.rollCredits(true);
    if (act === 'slide') return this.host.startPrologue(true);
    if (act === 'film') {
      new Film(() => {});
      return;
    }
    if (act === 'reunions') {
      const book=this.el.querySelector<HTMLDetailsElement>('.look-book')!;
      book.open=true;
      book.scrollIntoView({block:'start',behavior:'instant'});
      this.host.nav.enter(this.el,'looks',true);
      return;
    }
    if (act === 'wild-reel' || act === 'look-reel') {
      this.reel.toggle(this.el,act==='look-reel');
      this.host.nav.enter(this.el,act,true);
      return;
    }
    if(act==='pair-demo'){
      const shelf=this.el.querySelector<HTMLDetailsElement>('.pair-book')!;
      shelf.open=true;
      const demo=this.demo??=new PairStage();
      demo.play(this.el,arg);
      this.el.querySelector(`[data-pair="${arg}"]`)?.scrollIntoView({block:'center',behavior:'instant'});
      this.host.nav.enter(this.el,'demo-'+arg,true);
      return;
    }
    if (act === 'wild-track') {
      trackWild(arg);
      this.repaint();
      this.host.nav.enter(this.el, 'wild-' + arg, true);
      sfx.playUiMove();
      return;
    }
    if (act === 'pair-track') {
      selectPair(this.el, arg);
      refreshWild(this.el); this.reel.mount(this.el);
      this.demo?.mount(this.el);
      this.host.nav.enter(this.el, 'pair-' + arg, true);
      sfx.playUiMove();
      return;
    }
    if (act.startsWith('book-')) {
      useBook(this.el, act, arg);
      if (act === 'book-track') {
        refreshWild(this.el); this.reel.mount(this.el);
        this.demo?.mount(this.el);
      }
      this.host.nav.refresh();
      sfx.playUiMove();
      return;
    }
    if (act === 'build-pin' || act === 'build-clear') {
      const book = this.el.querySelector<HTMLDetailsElement>('.card-book')!;
      const expanded = book.open;
      changeBuild(this.el, act, saveStore.data.recentDive?.cards ?? []);
      book.outerHTML = cardBook();
      refreshPairs(this.el);
      refreshWild(this.el); this.reel.mount(this.el);
      this.demo?.mount(this.el);
      this.el.querySelector<HTMLDetailsElement>('.card-book')!.open = expanded;
      this.host.nav.enter(this.el, act === 'build-pin' ? 'build-clear' : 'build-pin');
      sfx.playUiMove();
      return;
    }
    if (act === 'memory') return this.host.playMemory(arg);
    if (act === 'outtake') {
      const i = Number(arg);
      if (outtakes[i] && i < foundFaces()) void sfx.audition(outtakes[i].mood);
      return;
    }
    if (act === 'episode') {
      const count = episodes(saveStore.data.story).length;
      this.episode = ((this.episode ?? count - 1) + Number(arg) + count) % count;
      sfx.playUiMove();
      this.el.querySelector('.recordings')!.outerHTML = this.recordings();
      this.host.nav.enter(this.el, 'episode-' + arg);
      return;
    }
    if (act === 'chapter') {
      this.host.replayStory(Number(arg), true);
      return;
    }
    if(act==='recording') {
      this.host.replayStory(Number(arg));
      return;
    }
    if (act === 'eye') {
      const d = saveStore.data;
      const target = photos.find(p => p.id === arg);
      if (target) setPhotoTarget(d, d.eyeTarget === target.id ? undefined : target.id);
      else if (d.replayEye) setPhotoTarget(d);
      else d.replayEye = true;
      saveStore.save();
      this.el.querySelectorAll<HTMLElement>('.eye-print').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.arg === d.eyeTarget));
      });
      this.el.querySelector('[data-nav=eye-replay]')!.textContent = d.replayEye ? tr`Avboka omspelning` : tr`Fånga ditt öga nästa dyk`;
      sfx.playUiMove();
      return;
    }
    if (act==='shadow') {
      const who=chooseWorker(arg);
      if(who) {
        this.repaint();
        void sfx.audition(who.mood);
      }
      return;
    }
    if (act==='pin-look') {
      const found=pinLook(arg);
      if (found) {
        this.repaint();
        void sfx.audition(found.mood);
      }
      return;
    }
    if (act==='film-hint') {
      this.host.toasts.push({title:tr`Regissören`,body:tr`Klara tre olika scener i Brev från Randen under Uppdrag.`,
        art:'tab_quests',color:'#ffd377',seconds:5});
      return;
    }
    if (act==='frame') {
      if (equipFrame(arg)) {
        sfx.playUiMove();
        this.repaint();
      }
      return;
    }
    if (act==='pose' || act==='helmet') {
      const pic=portraitOptions(profile().level);
      if (act==='pose') saveStore.data.profilePose=(pic.index+1)%pic.count;
      if (act==='helmet' && pic.prizes>=2) saveStore.data.hideHelmet=pic.helmet;
      saveStore.save();
      this.repaint();
      if (act==='helmet') this.el.querySelector('[data-nav=depth-prizes]')?.closest('details')?.setAttribute('open','');
      return;
    }
    if (act === 'pin' || act === 'tankFilter' || act === 'tankTier') {
      updateTankBook(this.el, act, arg);
      sfx.playUiMove();
      return;
    }
    if (this.current === 'emblems' && ['emblem', 'trophy', 'shut', 'set', 'supreme', 'cash'].includes(act)) {
      if (this.album.act(act, arg, el)) this.repaint();
      return;
    }
    if (act === 'title') { cycleRank(); this.repaint(); return; }
    if (act === 'back') this.back();
    if (act === 'tab') {
      sfx.playUiMove();
      this.setTab(arg as CodexTab);
    }
    if (act==='targetStunt') {
      trackStunt(arg);
      const lesson=this.el.querySelector('[data-lesson]');
      if(lesson)lesson.textContent=practiceFor(saveStore.data.stuntTarget).label;
      this.el.querySelectorAll<HTMLElement>('[data-act=targetStunt]').forEach(el=>{
        el.setAttribute('aria-pressed',String(el.dataset.arg===saveStore.data.stuntTarget));
      });
      sfx.playUiMove();
      return;
    }
    if (act === 'school') { this.host.openStuntSchool(); return; }
    if (act === 'trick') this.stage.show(arg, true);
    if (act === 'claim') {
      const sum = claimTrophies(arg || undefined);
      if (!sum.count) return;
      sfx.playDopamineReward(sum.count > 2 ? 'iconic' : 'epic');
      this.repaint();
      this.host.toasts.push({
        title: sum.count === 1 ? tr`Trofébelöning hämtad` : tr`${sum.count} trofébelöningar hämtade`,
        art: 'tab_trophies',
        color: '#ffcb52',
        aside: loot(sum.gold, sum.shards),
      });
    }
  }

  tab(dir: 1 | -1): void {
    const i = TABS.findIndex((t) => t.id === this.current);
    sfx.playUiMove();
    this.setTab(TABS[(i + dir + TABS.length) % TABS.length].id);
  }

  back(): void {
    if (this.current === 'emblems' && this.album.back()) return this.repaint();
    this.host.openTitle();
  }
}
