import { sfx } from '../../audio/AudioEngine';
import { lang, tr } from '../../i18n';
import { ACHIEVEMENTS, achievements } from '../../platform/Achievements';
import { type Emblem, emblemById, EMBLEMS, type EmblemSet, EMBLEM_SETS, inSet, type SetId, setById } from '../../rpg/catalog/Emblems';
import { cashEmblem, readEmblems, emblemCount, emblemProgress, emblemsWaiting, hasEmblem, hasSet, isWaiting, openSet, openSupreme, setProgress, setReady, SUPREME, supreme, supremeReady } from '../../rpg/Emblems';
import { skinById } from '../../rpg/catalog/Looks';
import { saveStore } from '../../rpg/SaveStore';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { emblemArt } from '../EmblemArt';
import { loot, num } from '../html';
import { icon } from '../Icons';
import { lookPortrait } from '../Portraits';
import type { UiHost } from '../Screen';
import { trophyArt } from '../TrophyArt';

/** Both collections together: the painted ones and the trophies. */
export const EMBLEMS_IN_ALL = EMBLEMS.length + ACHIEVEMENTS.length;
export const emblemsInHand = (): number => emblemCount() + ACHIEVEMENTS.filter((a) => achievements.unlocked.has(a.id)).length;
/** Everything on the page that can be tapped for something. */
export const emblemsToTap = (): number =>
  emblemsWaiting() + EMBLEM_SETS.filter((s) => setReady(s.id)).length + Number(supremeReady()) + ACHIEVEMENTS.filter((a) => storyRewards.canClaimAchievementReward(a.id)).length;

const day = (iso: string): string => new Date(iso).toLocaleDateString(lang === 'sv' ? 'sv-SE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** The album of emblems: eight sets of nine, and a shelf for the trophies. */
export class EmblemsView {
  /** The one that lies on the table. */
  private picked: string | null = null;

  private receipt = '';
  private news: string[] = [];

  constructor(private host: UiHost) {}

  leave(): void {
    this.receipt = '';
    this.news = [];
    this.picked = null;
  }

  confirm(label: string, gold: number, shards: number): void {
    this.receipt = `<p class="album__receipt" role="status">✓ ${label} ${loot(gold, shards)}</p>`;
  }

  html(): string {
    const have = emblemsInHand();
    const next = this.nearest();
    const waiting = emblemsWaiting();
    const unread = saveStore.data.emblems?.unread ?? [];
    const trophies = ACHIEVEMENTS.filter(a => storyRewards.canClaimAchievementReward(a.id)).length;
    for (const id of unread) if (!this.news.includes(id)) this.news.push(id);
    const news = this.news.filter(isWaiting).map(id => emblemById(id)?.name).filter(Boolean);
    readEmblems(unread);
    return `
      <header class="album__head">
        <div class="album__ring" style="--v:${(have / EMBLEMS_IN_ALL).toFixed(3)}"><b class="num">${have}</b><span>${tr`av ${EMBLEMS_IN_ALL}`}</span></div>
        <div><h2>${tr`Emblemen`}</h2><p>${tr`Ett helt set ger en förmåga för alltid och en färg som ingen annan har.`}</p>
          ${next ? `<button type="button" class="album__next" data-act="emblem" data-arg="${next.id}" data-nav="em-next">${emblemArt(next.id, 'is-dim')}<span><small>${tr`Närmast`}</small><b>${next.name}</b>${this.bar(next)}</span></button>` : ''}
          ${this.receipt}
          ${news.length ? `<p class="album__news" role="status">${tr`Nytt`} · ${news.join(' · ')}</p>` : ''}
          ${waiting ? `<button type="button" class="btn btn--gold album__all" data-act="cash" data-arg="" data-nav="cash"><span>${tr`Hämta emblembelöningar`} (${waiting})</span></button>` : ''}
          ${trophies ? `<button type="button" class="btn btn--gold album__all" data-act="claim" data-arg="" data-nav="claim-top"><span>${tr`Hämta trofébelöningar`} (${trophies})</span></button>` : ''}</div>
      </header>
      <div class="album">${EMBLEM_SETS.map((s) => this.set(s)).join('')}${this.crown()}${this.shelf()}</div>
      ${this.picked ? this.card(this.picked) : ''}`;
  }

  /** What is closest to being won, of those that can be counted. */
  private nearest(): Emblem | null {
    let best: Emblem | null = null;
    let far = 0;
    for (const e of EMBLEMS) {
      const p = emblemProgress(e);
      if (p < 1 && p > far) {
        far = p;
        best = e;
      }
    }
    return best;
  }

  private bar(e: Emblem): string {
    if (!e.at || hasEmblem(e.id)) return '';
    const done = Math.floor(emblemProgress(e) * e.at);
    return `<span class="album__bar" style="--v:${emblemProgress(e).toFixed(3)}"><i></i><em class="num">${num(done)}/${num(e.at)}</em></span>`;
  }

  private set(s: EmblemSet): string {
    const list = inSet(s.id);
    const n = setProgress(s.id);
    const ready = setReady(s.id);
    const open = hasSet(s.id);
    return `<section class="set-card${open ? ' is-open' : ready ? ' is-ready' : ''}" style="--accent:${s.color}">
      <header><h3>${s.name}</h3><span class="num">${n}/${list.length}</span></header>
      <div class="set-card__grid">${list.map((e) => this.slot(e)).join('')}</div>
      ${ready
        ? `<button type="button" class="btn btn--gold set-card__gift" data-act="set" data-arg="${s.id}" data-nav="set-${s.id}"><span>${tr`Öppna hela setet`}</span></button>`
        : `<p class="set-card__gift"><img src="${lookPortrait(s.gift.skin)}" alt="" loading="lazy"><span><b>${s.gift.text}</b><small>${open ? tr`Din för alltid` : tr`Färgen ${skinById(s.gift.skin)!.name}`}</small></span>${open ? icon('check') : icon('lock')}</p>`}
    </section>`;
  }

  /** What waits at the end of all eight sets. */
  private crown(): string {
    const n = EMBLEM_SETS.filter((s) => hasSet(s.id)).length;
    const have = supreme();
    const skin = skinById(SUPREME)!;
    return `<section class="set-card set-card--wide crown${have ? ' is-open' : supremeReady() ? ' is-ready' : ''}" style="--accent:#ffcf4d">
      <img src="${lookPortrait(SUPREME, true)}" alt="" loading="lazy">
      <div><header><h3>${skin.name}</h3><span class="num">${n}/${EMBLEM_SETS.length}</span></header>
        <p>${tr`Öppna alla åtta seten, så räknas allt de ger dubbelt, och Vex blir svart guld.`}</p>
        <div class="crown__sets">${EMBLEM_SETS.map((s) => `<i class="${hasSet(s.id) ? 'on' : ''}" style="--accent:${s.color}" title="${s.name}"></i>`).join('')}</div>
        ${supremeReady() ? `<button type="button" class="btn btn--gold set-card__gift" data-act="supreme" data-arg="" data-nav="supreme"><span>${tr`Bli Supreme`}</span></button>` : ''}</div>
    </section>`;
  }

  private slot(e: Emblem): string {
    const got = hasEmblem(e.id);
    const waits = isWaiting(e.id);
    const p = emblemProgress(e);
    return `<button type="button" class="pin-slot${got ? ' is-got' : ''}${waits ? ' is-waiting' : ''}" style="--v:${p.toFixed(3)}" data-act="emblem" data-arg="${e.id}" data-nav="em-${e.id}" aria-label="${e.name}, ${waits ? tr`Hämta belöning` : got ? tr`Hämtad` : tr`inte hittad`}">${emblemArt(e.id)}${waits ? `<b class="pin-slot__new">!</b>` : !got && p > 0 ? '<u></u>' : ''}</button>`;
  }

  /** The trophies from before there were emblems. */
  private shelf(): string {
    const can = (id: string) => storyRewards.canClaimAchievementReward(id);
    const got = ACHIEVEMENTS.filter((a) => achievements.unlocked.has(a.id)).length;
    const ready = ACHIEVEMENTS.filter((a) => can(a.id)).length;
    return `<section class="set-card set-card--wide" style="--accent:#ffcb52">
      <header><h3>${tr`Troféer`}</h3><span class="num">${got}/${ACHIEVEMENTS.length}</span>${ready > 1 ? `<button type="button" class="btn btn--gold" data-act="claim" data-arg="" data-nav="claim-all"><span>${tr`Hämta ${tr`alla ${ready}`}`}</span></button>` : ''}</header>
      <div class="set-card__grid">${[...ACHIEVEMENTS].sort((a, b) => Number(can(b.id)) - Number(can(a.id)) || Number(achievements.unlocked.has(b.id)) - Number(achievements.unlocked.has(a.id))).map((a) => {
        const has = achievements.unlocked.has(a.id);
        return `<button type="button" class="pin-slot${has ? ' is-got' : ''}${can(a.id) ? ' is-waiting' : ''}" data-act="${can(a.id) ? 'claim' : 'trophy'}" data-arg="${a.id}" data-nav="t-${a.id}" aria-label="${a.title}, ${can(a.id) ? tr`Hämta belöning` : saveStore.data.claimedAchievementRewards.includes(a.id) ? tr`Hämtad` : has ? tr`Hittad` : tr`inte hittad`}"><span class="pin-slot__art">${trophyArt(a)}</span>${can(a.id) ? '<b class="pin-slot__new">!</b>' : ''}</button>`;
      }).join('')}</div>
    </section>`;
  }

  /** One of them, big enough to turn and look at. */
  private card(id: string): string {
    const e = emblemById(id);
    const trophy = e ? null : ACHIEVEMENTS.find((a) => a.id === id);
    if (!e && !trophy) return '';
    const got = e ? hasEmblem(id) : achievements.unlocked.has(id);
    const s = e ? setById(e.set) : null;
    const won = e && saveStore.data.emblems?.got[id];
    const sum = trophy ? storyRewards.getAchievementRewardAmounts(id) : null;
    return `<div class="emblem-card${got ? '' : ' is-locked'}" style="--accent:${s?.color ?? '#ffcb52'}" data-act="shut">
      <div class="emblem-card__box plate" role="dialog" aria-label="${e?.name ?? trophy!.title}">
        <button type="button" class="btn btn--icon emblem-card__x" data-act="shut" data-nav="shut" aria-label="${tr`Stäng`}">${icon('close')}</button>
        <div class="turn-coin" data-coin><div class="turn-coin__face">${e ? emblemArt(id) : `<span class="pin-slot__art">${trophyArt(trophy!)}</span>`}</div></div>
        <h2>${e?.name ?? trophy!.title}</h2>
        <p>${e?.goal ?? trophy!.desc}</p>
        ${got && (e ? !isWaiting(id) : saveStore.data.claimedAchievementRewards.includes(id)) ? `<small>✓ ${tr`Hämtad`}</small>` : ''}
        ${e ? this.bar(e) : ''}
        <small>${won ? tr`Hittad ${day(won)}` : got ? tr`Hittad` : s ? tr`Ur setet ${s.name}` : sum ? loot(sum.gold, sum.shards) : ''}</small>
      </div>
    </div>`;
  }

  get open(): boolean {
    return this.picked !== null;
  }

  /** True when the page has to be drawn again. */
  act(act: string, arg: string, el: HTMLElement): boolean {
    if (act === 'emblem') {
      const paid = cashEmblem(arg);
      if (paid) {
        this.burst(el, paid.gold);
        sfx.sound('coin', undefined, 0.8);
        sfx.prize(emblemById(arg)!.worth + 1, 0.05);
        this.confirm(`${emblemById(arg)!.name} · ${tr`Hämtad`}`, paid.gold, paid.shards);
        return true;
      }
      sfx.playUiMove();
      this.picked = arg;
      return true;
    }
    if (act === 'cash') {
      let gold = 0, shards = 0;
      for (const e of EMBLEMS) {
        const paid = cashEmblem(e.id);
        gold += paid?.gold ?? 0;
        shards += paid?.shards ?? 0;
      }
      if (!gold && !shards) return false;
      this.burst(el, gold);
      sfx.playDopamineReward('epic');
      this.confirm(tr`Emblemen hämtade`, gold, shards);
      return true;
    }
    if (act === 'trophy') {
      sfx.playUiMove();
      this.picked = arg;
      return true;
    }
    if (act === 'shut') {
      if (el.classList.contains('emblem-card') || el.closest('.emblem-card__x')) this.picked = null;
      return this.picked === null;
    }
    if (act === 'supreme' && openSupreme()) {
      const skin = skinById(SUPREME)!;
      this.host.celebrate({
        category: tr`Alla åtta seten`, title: skin.name, subtitle: skin.desc, art: lookPortrait(SUPREME, true), accentColor: skin.color, tier: 'iconic',
        stats: [{ tone: 'up', text: tr`Allt som seten ger räknas dubbelt` }, { tone: 'up', text: tr`Ny färg: ${skin.name}. Vex har den på sig.` }],
      });
      this.host.doll.sync();
      return true;
    }
    if (act === 'set' && openSet(arg as SetId)) {
      const s = setById(arg as SetId);
      const skin = skinById(s.gift.skin)!;
      this.host.celebrate({
        category: tr`Hela setet`, title: s.name, subtitle: skin.desc, art: lookPortrait(skin.id, true), accentColor: s.color, tier: 'iconic',
        stats: [{ tone: 'up', text: s.gift.text }, { tone: 'up', text: tr`Ny färg: ${skin.name}. Vex har den på sig.` }],
      });
      this.host.doll.sync();
      return true;
    }
    return false;
  }

  back(): boolean {
    if (!this.picked) return false;
    this.picked = null;
    return true;
  }

  /** The coin on the table follows the finger, so the light runs over it. */
  tilt(root: HTMLElement, x: number, y: number): void {
    const coin = root.querySelector<HTMLElement>('[data-coin]');
    if (!coin) return;
    const b = coin.getBoundingClientRect();
    const u = Math.max(-1, Math.min(1, (x - b.left - b.width / 2) / b.width));
    const v = Math.max(-1, Math.min(1, (y - b.top - b.height / 2) / b.height));
    coin.style.setProperty('--ry', `${(u * 32).toFixed(1)}deg`);
    coin.style.setProperty('--rx', `${(-v * 28).toFixed(1)}deg`);
    coin.style.setProperty('--gx', `${(50 + u * 60).toFixed(0)}%`);
    coin.style.setProperty('--gy', `${(50 + v * 60).toFixed(0)}%`);
  }

  private burst(el: HTMLElement, gold: number): void {
    const b = el.getBoundingClientRect();
    const out = document.createElement('div');
    out.className = 'coins';
    out.style.left = `${b.left + b.width / 2}px`;
    out.style.top = `${b.top + b.height / 2}px`;
    out.innerHTML = `${Array.from({ length: 10 }, (_, i) => `<i style="--a:${(i / 10) * 360 + Math.random() * 20}deg;--r:${(2.6 + Math.random() * 2.4).toFixed(1)}rem;--d:${(Math.random() * 0.06).toFixed(2)}s"></i>`).join('')}<b class="num">+${gold}</b>`;
    document.body.append(out);
    window.setTimeout(() => out.remove(), 1000);
  }
}
