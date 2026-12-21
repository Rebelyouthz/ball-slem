import { sfx } from '../../audio/AudioEngine';
import { ACHIEVEMENTS, achievements } from '../../platform/Achievements';
import { RELIC_CATALOG, saveStore, TAG_SET_BONUSES } from '../../rpg/Progression';
import { getRelicStatLines } from '../../rpg/StatLines';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { BOSS_ROSTER, ENEMY_INFO, EnemyType } from '../../world/ChunkGenerator';
import { art, tagArt, trophyArt } from '../Art';
import { claimTrophies } from '../Claims';
import { hints, key, loot, num, statList } from '../html';
import { icon, IconName } from '../Icons';
import { bossPortrait, enemyPortrait } from '../Portraits';
import { CodexTab, Screen, UiHost } from '../Screen';

const TABS: readonly { id: CodexTab; label: string; icon: IconName }[] = [
  { id: 'trophies', label: 'Troféer', icon: 'trophy' },
  { id: 'bestiary', label: 'Fiender', icon: 'skull' },
  { id: 'relics', label: 'Reliker', icon: 'relic' },
];

const BOSS_TIPS: readonly string[] = [
  'Håll dig ovanför borren tills den kilar fast i väggen. Krossa sedan reaktorkärnan.',
  'Hennes isnät går att studsa på. Använd det för flippar och krossa issköldarna.',
  'Håll dig högt när giftvågen stiger och spräng de flytande tunnorna mot kolossen.',
  'Dasha genom det roterande magmakorset och skjut reaktorn.',
  'Krossa spegelklonerna för studs och plasma tills den äkta kärnan blottas.',
  'Allt på en gång. Använd krom, lina, dynamit och Overdrive tillsammans.',
];

/** Everything found so far: trophies to cash in, enemies to learn and relics to look up. */
export class CodexScreen extends Screen {
  readonly opaque = true;
  private current: CodexTab = 'trophies';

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
          (t) => `<button type="button" class="tab tab--text${t.id === this.current ? ' is-on' : ''}" role="tab" aria-selected="${t.id === this.current}" data-act="tab" data-arg="${t.id}" data-nav="tab-${t.id}">${icon(t.icon)}<span class="tab__label">${t.label}</span></button>`
        ).join('')}</nav>
        ${key('tabNext')}
        <h1 class="lab-bar__title">Arkivet</h1>
      </header>
      <main class="codex__body scroll" role="tabpanel">${
        this.current === 'trophies' ? this.trophies() : this.current === 'bestiary' ? this.bestiary() : this.relics()
      }</main>
      ${hints(['nav', 'Bläddra'], ['tabNext', 'Nästa flik'], ['back', 'Tillbaka'])}`;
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

  private bestiary(): string {
    const d = saveStore.data;
    const kills = (t: string) => d.bestiary[t] ?? 0;
    const enemies = (Object.keys(ENEMY_INFO) as EnemyType[]).sort((a, b) => kills(b) - kills(a));
    return `
      <h3 class="section-title">${icon('skull')}Bossar</h3>
      <div class="beasts beasts--boss">${BOSS_ROSTER.map((b, i) => {
        const beaten = d.highestBossCleared > i;
        const seen = beaten || d.bestDepth >= b.depth - 30;
        return `<article class="beast plate${seen ? '' : ' is-unseen'}" tabindex="-1" data-nav="boss-${i}">
          <span class="beast__img"><img src="${bossPortrait(i)}" alt=""></span>
          <div><h4>${seen ? b.name : 'Okänd varelse'}</h4><p class="num">${num(b.depth)} m${beaten ? `<span class="chip">${icon('check')}Besegrad</span>` : ''}</p><p>${seen ? BOSS_TIPS[i] : 'Dyk djupare för att lära känna den.'}</p></div></article>`;
      }).join('')}</div>
      <h3 class="section-title">${icon('bug')}Fiender</h3>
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
      <h3 class="section-title">${icon('link')}Set<small>Samla flera reliker med samma element</small></h3>
      <div class="sets">${TAG_SET_BONUSES.map(
        (t) => `<article class="set plate" style="--accent:${t.color}" tabindex="-1" data-nav="set-${t.tag}">${tagArt(t.tag)}<div><h4>${t.tag}</h4><p><b class="num">2</b>${t.tier2}</p><p><b class="num">4</b>${t.tier4}</p></div></article>`
      ).join('')}</div>
      <h3 class="section-title">${icon('relic')}Alla reliker<small>${RELIC_CATALOG.length} att hitta</small></h3>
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
    if (act === 'claim') {
      const sum = claimTrophies(arg || undefined);
      if (!sum.count) return;
      sfx.playDopamineReward(sum.count > 2 ? 'iconic' : 'epic');
      this.repaint();
      this.host.toasts.push({
        title: sum.count === 1 ? 'Trofébelöning hämtad' : `${sum.count} trofébelöningar hämtade`,
        iconName: 'trophy',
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
