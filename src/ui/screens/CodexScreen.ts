import { sfx } from '../../audio/AudioEngine';
import { FLOW_TIERS, LADDER, LINES, TRICKS, type TrickDef, type TrickLine, type TrickTrigger } from '../../game/Tricks';
import { ACHIEVEMENTS, achievements } from '../../platform/Achievements';
import { saveStore } from '../../rpg/SaveStore';
import { RELIC_CATALOG, TAG_SET_BONUSES } from '../../rpg/catalog/Relics';
import { getRelicStatLines } from '../../rpg/StatLines';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { BOSS_ROSTER, ENEMY_INFO, EnemyType } from '../../world/Entities';
import { art, tagArt } from '../Art';
import { claimTrophies } from '../Claims';
import { heading, hints, key, loot, num, statList } from '../html';
import { icon } from '../Icons';
import { bossPortrait, enemyPortrait } from '../Portraits';
import { CodexTab, Screen, UiHost } from '../Screen';
import { TIER_COLORS } from '../../rendering/vex/shared';
import { TrickStage } from '../TrickStage';
import { trophyArt } from '../TrophyArt';

const TABS: readonly { id: CodexTab; label: string; art: string }[] = [
  { id: 'trophies', label: 'Troféer', art: 'tab_trophies' },
  { id: 'tricks', label: 'Trick', art: 'tab_tricks' },
  { id: 'bestiary', label: 'Fiender', art: 'tab_beasts' },
  { id: 'relics', label: 'Reliker', art: 'tab_relics' },
];

const BOSS_TIPS: readonly string[] = [
  'Lura den att rusa in i väggen, då står den still. Slå sedan loss vikten ovanför den.',
  'Isen landar i ett mönster med en lucka. Slå loss istappen när hon står under den.',
  'Stå högt när syran stiger. Putta på en tunna så rullar den rakt mot kolossen.',
  'Håll dig i glipan mellan strålarna. Kliv på ventilen när smeden står över den.',
  'Ha en spegel mellan er när hon siktar, så studsar ljuset tillbaka på henne.',
  'Allt på en gång. Ladda spolarna vid väggarna och kortslut maskinen.',
];

const HOW: Record<TrickTrigger, string> = {
  stomp: 'Studsa på ett huvud',
  perfect: 'Tryck hopp precis när du landar på ett huvud',
  bounce: 'Studsmatta, isnät eller explosion',
  double: 'Dubbelhopp',
  wall: 'Hopp från väggen',
  swing: 'Vänd längst ut på linan',
  release: 'Släpp linan på väg upp',
  dash: 'Dash',
  roll: 'Tryck hopp när du landar, eller landa med fart i sidled',
  loop: 'Ett helt varv runt linans fäste',
  spin: 'Hopp i luften med vänster spak i mitten',
  front: 'Hopp i luften med spaken framåt',
  back: 'Hopp i luften med spaken ner eller bakåt',
  grab: 'Hopp i luften med spaken rakt upp',
  whirl: 'Snurra siktet ett helt varv',
};
const TIERS: readonly { name: string; when: string }[] = [
  { name: 'Alltid', when: 'Från första hoppet' },
  { name: 'Varm', when: `${FLOW_TIERS[1]} % flyt eller combo x5` },
  { name: 'Het', when: `${FLOW_TIERS[2]} % flyt eller combo x10` },
  { name: 'I zonen', when: `${FLOW_TIERS[3]} % flyt eller combo x14` },
];

const LINE_NAMES: readonly [TrickLine, string][] = [
  ['spin', 'Sidled'],
  ['front', 'Framåt med skruv'],
  ['back', 'Bakåt med skruv'],
  ['grab', 'Med vapnet'],
];

/** Everything found so far: trophies to cash in, enemies to learn and relics to look up. */
export class CodexScreen extends Screen {
  readonly opaque = true;
  private current: CodexTab = 'trophies';
  private stage = new TrickStage();

  constructor(host: UiHost) {
    super(host, 'codex-screen');
  }

  setTab(tab: CodexTab): void {
    this.current = tab;
    if (!this.el.classList.contains('show')) return;
    this.paint();
    this.host.nav.enter(this.el, `tab-${tab}`);
  }

  startFocus(): string {
    return `tab-${this.current}`;
  }

  paint(): void {
    const at = this.el.querySelector<HTMLElement>('.codex__body')?.scrollTop ?? 0;
    const same = this.el.dataset.tab === this.current;
    this.el.dataset.tab = this.current;
    this.el.innerHTML = `
      <header class="lab-bar">
        <button type="button" class="btn btn--icon" data-act="back" data-nav="back" aria-label="Tillbaka">${icon('back')}</button>
        ${key('tabPrev')}
        <nav class="tabs" role="tablist" aria-label="Arkiv">${TABS.map(
          (t) => `<button type="button" class="tab${t.id === this.current ? ' is-on' : ''}" role="tab" aria-selected="${t.id === this.current}" data-act="tab" data-arg="${t.id}" data-nav="tab-${t.id}"><span class="tab__art">${art(t.art)}</span><span class="tab__label">${t.label}</span></button>`
        ).join('')}</nav>
        ${key('tabNext')}
        <h1 class="lab-bar__title">Arkivet</h1>
      </header>
      <main class="codex__body scroll" role="tabpanel">${
        this.current === 'trophies' ? this.trophies() : this.current === 'tricks' ? this.tricks() : this.current === 'bestiary' ? this.bestiary() : this.relics()
      }</main>
      ${hints(['nav', 'Bläddra'], ['tabNext', 'Nästa flik'], ['back', 'Tillbaka'])}`;
    if (this.current === 'tricks') this.stage.mount(this.el.querySelector<HTMLElement>('.tricks__stage')!);
    if (same) this.el.querySelector<HTMLElement>('.codex__body')!.scrollTop = at;
  }

  private trophies(): string {
    const can = (id: string) => storyRewards.canClaimAchievementReward(id);
    const rank = (id: string) => (can(id) ? 0 : achievements.unlocked.has(id) ? 2 : 1);
    const list = [...ACHIEVEMENTS].sort((a, b) => rank(a.id) - rank(b.id));
    const waiting = list.filter((a) => can(a.id)).length;
    return `
      <header class="codex__head"><p><b class="num">${achievements.unlocked.size}/${ACHIEVEMENTS.length}</b> troféer hittade</p>
        ${waiting ? `<button type="button" class="btn btn--gold" data-act="claim" data-arg="" data-nav="claim-all"><span>Hämta ${waiting === 1 ? 'belöningen' : `alla ${waiting}`}</span></button>` : ''}</header>
      <div class="trophies">${list
        .map((a) => {
          const got = achievements.unlocked.has(a.id);
          const ready = can(a.id);
          const sum = storyRewards.getAchievementRewardAmounts(a.id);
          return `<button type="button" class="trophy${got ? ' is-got' : ''}${ready ? ' is-ready' : ''}" data-act="claim" data-arg="${a.id}" data-nav="t-${a.id}"${ready ? '' : ' aria-disabled="true"'}>
            <span class="trophy__medal">${trophyArt(a)}</span><span class="trophy__text"><b>${a.title}</b><span>${a.desc}</span></span>${ready ? '<span class="chip chip--ready">Hämta</span>' : got ? icon('check') : loot(sum.gold, sum.shards)}</button>`;
        })
        .join('')}</div>`;
  }

  private tricks(): string {
    const done = saveStore.data.tricks;
    const row = (t: TrickDef, step = false) => {
      const n = done[t.id] ?? 0;
      return `<button type="button" class="trick${n ? ' is-done' : ''}" style="--accent:${TIER_COLORS[t.tier]}" data-act="trick" data-arg="${t.id}" data-nav="k-${t.id}"><b>${t.name}</b><span>${step ? TIERS[t.tier].name : t.link && t.link > 1 ? `Huvud ${t.link} i rad` : HOW[t.on[0]]}</span><small class="num">${n ? `${num(n)} gjorda` : 'Inte gjord än'}</small></button>`;
    };
    const inLine = new Set(Object.values(LINES).flat());
    const line = ([id, name]: readonly [TrickLine, string]) =>
      `<section style="--accent:${TIER_COLORS[1]}">${heading('', name, HOW[id])}
          <div class="tricks__list">${LINES[id].map((k) => row(TRICKS.find((t) => t.id === k)!, true)).join('')}</div></section>`;
    const found = TRICKS.filter((t) => done[t.id]).length;
    return `<div class="tricks">
      <aside class="tricks__side plate"><div class="tricks__stage"></div>
        <p><b class="num">${found}/${TRICKS.length}</b> trick gjorda</p>
        <p class="tricks__tip">Tryck hopp i luften och styr med vänster spak. Varje tryck går ett steg längre, men du får betalt först när du landar med tricket klart.</p></aside>
      <div>${LINE_NAMES.map(line).join('')}<section style="--accent:${TIER_COLORS[2]}">${heading('', 'Volttrappan', 'Studsa från huvud till huvud utan att landa')}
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
  }

  private bestiary(): string {
    const d = saveStore.data;
    const kills = (t: string) => d.bestiary[t] ?? 0;
    const enemies = (Object.keys(ENEMY_INFO) as EnemyType[]).sort((a, b) => kills(b) - kills(a));
    return `
      ${heading(art('medal_gold'), 'Bossar')}
      <div class="beasts beasts--boss">${BOSS_ROSTER.map((b, i) => {
        const beaten = d.highestBossCleared > i;
        const seen = beaten || d.bestDepth >= b.depth - 30;
        return `<article class="beast plate${seen ? '' : ' is-unseen'}" tabindex="-1" data-nav="boss-${i}">
          <span class="beast__img"><img src="${bossPortrait(i)}" alt=""></span>
          <div><h4>${seen ? b.name : 'Okänd varelse'}</h4><p class="num">${num(b.depth)} m${beaten ? `<span class="chip">${icon('check')}Besegrad</span>` : ''}</p><p>${seen ? BOSS_TIPS[i] : 'Dyk djupare för att lära känna den.'}</p></div></article>`;
      }).join('')}</div>
      ${heading(art('tab_beasts'), 'Fiender')}
      <div class="beasts">${enemies
        .map((t) => {
          const info = ENEMY_INFO[t];
          const n = kills(t);
          return `<article class="beast plate${n ? '' : ' is-unseen'}" tabindex="-1" data-nav="e-${t}">
            <span class="beast__img"><img src="${enemyPortrait(t)}" alt=""></span>
            <div><h4>${n ? info.name : 'Okänd fiende'}</h4><p class="num">${n ? `${num(n)} besegrade` : 'Inte mött än'}</p>${n ? `<p>${info.role}.</p><p class="beast__tip">${icon('info')}${info.counter}.</p>` : ''}</div></article>`;
        })
        .join('')}</div>`;
  }

  private relics(): string {
    return `
      ${heading(art('tag_kristall'), 'Set', 'Samla flera reliker med samma element')}
      <div class="sets">${TAG_SET_BONUSES.map(
        (t) => `<article class="set plate" style="--accent:${t.color}" tabindex="-1" data-nav="set-${t.tag}">${tagArt(t.tag)}<div><h4>${t.tag}</h4><p><b class="num">2</b>${t.tier2}</p><p><b class="num">4</b>${t.tier4}</p></div></article>`
      ).join('')}</div>
      ${heading(art('tab_relics'), 'Alla reliker', `${RELIC_CATALOG.length} att hitta`)}
      <div class="relics">${RELIC_CATALOG.map(
        (r) => `<article class="relic plate" style="--accent:${r.color}" tabindex="-1" data-nav="r-${r.id}">${art(r.id)}<div><h4>${r.name}</h4><p class="relic__tags">${[...new Set(r.tags)].map((t) => tagArt(t)).join('')}${[...new Set(r.tags)].join(', ')}</p>${statList(getRelicStatLines(r).filter((l) => !l.text.includes('/4')))}</div></article>`
      ).join('')}</div>`;
  }

  act(act: string, arg: string): void {
    if (act === 'back') this.back();
    if (act === 'tab') {
      sfx.playUiMove();
      this.setTab(arg as CodexTab);
    }
    if (act === 'trick') this.stage.show(arg, true);
    if (act === 'claim') {
      const sum = claimTrophies(arg || undefined);
      if (!sum.count) return;
      sfx.playDopamineReward(sum.count > 2 ? 'iconic' : 'epic');
      this.repaint();
      this.host.toasts.push({
        title: sum.count === 1 ? 'Trofébelöning hämtad' : `${sum.count} trofébelöningar hämtade`,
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
    this.host.openTitle();
  }
}
