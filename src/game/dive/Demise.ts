import { sfx } from '../../audio/AudioEngine';
import type { SoundName } from '../../audio/SoundBank';
import { fx } from '../../core/ParticlePool';
import { slime } from '../../core/SlimeDrops';
import { tr } from '../../i18n';
import { cam } from '../../rendering/Camera2D';
import type { EndId } from '../../rpg/Ends';
import type { Burst } from './Burst';
import { chunks, type Cut } from './Chunks';

/** What that very thing does to jelly. The three without an act of their own go off at once, as they always have. */
export type Fate = 'pop' | 'slices' | 'flat' | 'headless' | 'strip' | 'hang' | 'melt' | 'cut' | 'snip' | 'hole' | 'eaten' | 'glass' | 'fry' | 'ice' | 'drain' | 'stamp' | 'shrink';

export const FATE_OF: Record<EndId, Fate> = {
  floor: 'flat', saw: 'slices', headless: 'headless', gear: 'strip', spikes: 'hang', acid: 'melt', lava: 'melt', laser: 'cut', shot: 'hole', snip: 'snip',
  eaten: 'eaten', bomb: 'glass', volt: 'fry', short: 'fry', frost: 'ice', drip: 'ice', void: 'drain', rocks: 'stamp', pressure: 'shrink', press: 'stamp', cart: 'glass', form: 'cut',
  boss_drill: 'drain', boss_ice: 'ice', boss_soup: 'melt', boss_smith: 'stamp', boss_seraph: 'cut', boss_overseer: 'fry',
};

/** Other ways that go just as well with what got him, so that the saw does not make the same picture every time. */
const ALSO: Partial<Record<EndId, readonly Fate[]>> = {
  saw: ['headless', 'cut', 'snip', 'strip', 'glass', 'hole', 'hang'], headless: ['slices', 'cut', 'glass', 'snip', 'strip'],
  floor: ['stamp', 'glass', 'pop', 'shrink'], pressure: ['stamp', 'flat'], gear: ['snip', 'slices'], spikes: ['hole', 'pop'], acid: ['shrink'], lava: ['fry'], laser: ['snip', 'fry'],
  shot: ['pop', 'glass'], snip: ['cut', 'eaten'], bomb: ['fry', 'pop'], volt: ['pop'], short: ['shrink'], drip: ['hole'], rocks: ['flat'], press: ['strip'], form: ['snip', 'shrink'],
};
let last: Fate | undefined;
const bags = new Map<EndId, Fate[]>();

/** Its own the first time. After that all of them in turn, and never what happened the last time he died. */
export function pickFate(end: EndId, times = 2): Fate {
  const all = [FATE_OF[end], ...(ALSO[end] ?? [])];
  let pick = FATE_OF[end];
  if (times > 1 && all.length > 1) {
    let bag = bags.get(end) ?? [];
    if (!bag.some((f) => f !== last)) bag = [...bag, ...all.filter((f) => !bag.includes(f)).sort(() => Math.random() - 0.5)];
    pick = bag.find((f) => f !== last) ?? pick;
    bags.set(end, bag.filter((f) => f !== pick));
  }
  return (last = pick);
}

/** What he looks like afterwards, and what there is to say about it. */
export const AFTER: Record<Fate, { art: string; title: string; lines: readonly string[] }> = {
  slices: { art: 'body_slices', title: tr`Lagom tunna skivor`, lines: [tr`De håller fortfarande varandra i handen.`, tr`Räcker till hela familjen.`, tr`Den mittersta vill ha skilsmässa.`] },
  flat: { art: 'body_flat', title: tr`Tumme upp`, lines: [tr`Ligger bra till.`, tr`Golvet säger att det var ömsesidigt.`, tr`Går lätt att skicka på posten.`] },
  hole: { art: 'body_hole', title: tr`Genomskådad`, lines: [tr`Nu med utsikt.`, tr`Han letar efter det som satt där.`, tr`Bättre luftflöde än någonsin.`] },
  ice: { art: 'body_ice', title: tr`Håll dig sval`, lines: [tr`Hälsar till nästa istid.`, tr`Tinas i rumstemperatur. Ät inte.`, tr`Han blev lite kall i mötet.`] },
  melt: { art: 'body_melt', title: tr`Flytande tillgångar`, lines: [tr`Han tar det med ro. Och med en trasa.`, tr`Resten rann ner på nästa våning.`, tr`Rinner av skam. Mest av värme.`] },
  fry: { art: 'body_fry', title: tr`Väl genomstekt`, lines: [tr`Krispig utanpå, förvånad inuti.`, tr`Blinkar du? Det är kortslutningen.`, tr`Luktar som en glömd brödrost.`] },
  headless: { art: 'body_headless', title: tr`Huvudet under armen`, lines: [tr`Praktiskt i låga gångar.`, tr`Kroppen sprang vidare. Den hade tid att passa.`, tr`Han har tappat det. Och plockat upp det.`] },
  stamp: { art: 'body_stamp', title: tr`Fyrkantigt tänkt`, lines: [tr`Går äntligen att stapla.`, tr`Passar i en standardlåda.`, tr`Han har fått hörn. Han är stolt över dem.`] },
  hang: { art: 'body_hang', title: tr`Välspikad`, lines: [tr`Nio hål och lika många ursäkter.`, tr`Ser ut som ett nålkudde-kap.`, tr`Rör honom inte. Eller jo, försiktigt.`] },
  eaten: { art: 'body_eaten', title: tr`Provsmakad`, lines: [tr`Betyg: för mycket gelé.`, tr`Någon tog en tugga och ångrade sig.`, tr`Resten kan värmas i mikro.`] },
  shrink: { art: 'body_shrink', title: tr`Reseförpackning`, lines: [tr`Oj, sa han. Ganska ljust.`, tr`Krymper i tvätten. Och överallt annars.`, tr`Nu ryms han i en ficka.`] },
  pop: { art: 'body_patched', title: tr`Hopsydd igen`, lines: [tr`Skarv hittade nästan alla bitar.`, tr`Två stygn blev över. Ingen vågar fråga.`, tr`Som ny. Om man blundar.`] },
  cut: { art: 'die_laser', title: tr`Ett rent snitt`, lines: [tr`Han märkte det först när han skrattade.`, tr`Överdelen har bett om förflyttning.`, tr`Skär sig med omgivningen.`] },
  snip: { art: 'die_snip', title: tr`Två meningar om saken`, lines: [tr`Halvorna talar inte med varandra.`, tr`Vänster säger att det var högers fel.`, tr`Dubbelt så mycket Vex. Hälften så bra.`] },
  strip: { art: 'die_gear', title: tr`Mangel ingår`, lines: [tr`Fyra meter lång och helt slät.`, tr`Går att rulla ihop och ställa i ett hörn.`, tr`Vinkade hela vägen igenom.`] },
  glass: { art: 'die_bomb', title: tr`För nära kameran`, lines: [tr`Kan någon torka av skärmen?`, tr`Han ville bara titta till dig.`, tr`Fläcken går bort. Skammen sitter kvar.`] },
  drain: { art: 'die_void', title: tr`Uppsugen`, lines: [tr`Han var väldigt uppslukad av jobbet.`, tr`Kom ut någon annanstans, baklänges.`, tr`Tomrummet säger tack för maten.`] },
};

type Beat = readonly [at: number, sound: SoundName, level?: number, rate?: number];
interface Act {
  /** Seconds it takes before he comes apart. */
  hold: number;
  /** How he is cut, how hard the pieces fly, and how much of him hits the walls: 0 to 1. */
  cut: Cut;
  force: number;
  mess: number;
  /** Laid over his picture: the colour of what got him. */
  tint?: string;
  beats: readonly Beat[];
  /** The scream and the splash that fit. */
  as: Burst['cause'];
}

const act = (hold: number, cut: Cut, force: number, mess: number, as: Burst['cause'], beats: readonly Beat[], tint?: string): Act => ({ hold, cut, force, mess, as, beats, tint });

export const ACTS: Partial<Record<Fate, Act>> = {
  headless: act(0.95, 'belt', 0.7, 0.8, 'saw', [[0, 'slice', 1], [0.16, 'yelp', 0.7], [0.3, 'step', 0.6], [0.45, 'step', 0.6, 1.1], [0.6, 'step', 0.6], [0.75, 'step', 0.6, 1.1], [0.9, 'vex-ohno', 0.8]]),
  strip: act(0.85, 'burst', 0.45, 0.7, 'pancake', [[0, 'gears', 1], [0.1, 'vex-hup', 0.7, 1.2], [0.4, 'crunch', 0.8], [0.7, 'stretch', 0.9]]),
  hang: act(0.95, 'burst', 0.2, 0.5, 'pop', [[0, 'spikes', 0.9], [0.05, 'hole', 0.9], [0.4, 'stretch', 0.7, 0.8], [0.7, 'guts', 0.8]]),
  melt: act(1.05, 'whole', 0, 0.12, 'pop', [[0, 'dissolve', 1], [0.15, 'vex-bubble', 0.7], [0.35, 'lava-pop', 0.6], [0.55, 'acid-pop', 0.7], [0.75, 'lava-pop', 0.6, 0.8], [0.92, 'vex-bubble-pop', 0.7]]),
  cut: act(1, 'belt', 0.16, 0.3, 'pop', [[0, 'slice', 0.8, 1.4], [0.28, 'vex-ha', 0.7], [0.62, 'gasp', 0.7], [0.72, 'slide', 0.8]]),
  snip: act(0.8, 'halves', 0.24, 0.4, 'pop', [[0, 'crunch', 0.9], [0.3, 'vex-ohno', 0.7], [0.6, 'rip', 0.9]]),
  hole: act(0.95, 'burst', 0.3, 0.4, 'pop', [[0, 'hole', 1], [0.25, 'vex-scratch', 0.7], [0.5, 'vex-mumble', 0.7], [0.76, 'vex-raspberry', 0.8]]),
  eaten: act(1.05, 'burst', 0.55, 0.5, 'pop', [[0, 'chest-teeth', 1], [0.24, 'crunch', 1], [0.5, 'crunch', 1, 0.9], [0.76, 'crunch', 1, 0.8], [0.92, 'vex-burp', 0.9]]),
  glass: act(1.15, 'burst', 0.4, 0.5, 'pop', [[0, 'whoop', 0.8], [0.3, 'splat-huge', 1], [0.32, 'glass-creak', 0.7], [0.55, 'slide', 0.6, 0.7], [0.8, 'glass-creak', 0.5, 1.3]]),
  fry: act(0.85, 'burst', 1, 1, 'pop', [[0, 'zap', 1], [0.2, 'fry', 0.8], [0.4, 'zap', 0.9, 1.1], [0.7, 'zap', 1, 1.25]], '#0a1238'),
  ice: act(1.05, 'burst', 0.85, 0, 'pop', [[0, 'ice-crack', 0.9, 1.3], [0.15, 'vex-chatter', 0.8], [0.45, 'ice-crack', 0.8], [0.62, 'gust', 0.4]], '#8fe6ff'),
  drain: act(0.85, 'burst', 0, 0, 'pop', [[0, 'graviton', 0.9], [0.1, 'vex-dizzy', 0.7], [0.4, 'suck', 1], [0.8, 'suck', 0.9, 1.5]]),
  stamp: act(0.75, 'burst', 0.2, 0.6, 'pancake', [[0, 'press', 1], [0.02, 'flatten', 1], [0.5, 'vex-wobble', 0.8]]),
  shrink: act(1.05, 'burst', 0.15, 0.08, 'pop', [[0.14, 'squelch', 0.7, 1], [0.38, 'squelch', 0.7, 1.35], [0.62, 'squelch', 0.7, 1.7], [0.84, 'squelch', 0.6, 2.1]]),
};

/** What somebody who is about to stop says about it. */
function word(b: Burst, end: EndId | undefined, was: number, is: number): void {
  const say = (at: number, text: string, size: number, color = '#eafff4') => {
    if (was < at && is >= at) fx.spawnText(b.x, b.y - 46, text, color, size);
  };
  if (b.fate === 'shrink') {
    say(0.14, tr`Oj`, 26);
    say(0.38, tr`Oj`, 20);
    say(0.62, tr`Oj`, 14);
    say(0.84, tr`Oj`, 9);
  } else if (end === 'form') say(0.2, tr`Det var väl ingent`, 17);
  else if (end === 'drip') say(0.04, tr`Du, jag skulle just s`, 17);
}

/** One step of the act. `b.t` runs from minus the hold up to nothing. */
export function playAct(b: Burst, was: number): void {
  const a = ACTS[b.fate!]!, from = 1 + was / a.hold, to = 1 + b.t / a.hold;
  for (const [at, sound, level = 0.8, rate = 1] of a.beats) if (from <= at && to > at) sfx.sound(sound, b.x, level, rate);
  word(b, b.end, from, to);
  const on = (at: number): boolean => from <= at && to > at;
  const feet = b.y + 20;
  if (b.fate === 'melt') {
    // It boils, and what boils over runs.
    if (Math.random() < 0.3) slime.spawn(b.x + (Math.random() - 0.5) * 46, feet - 4, (Math.random() - 0.5) * 120, -60 - Math.random() * 130, 1.4 + Math.random() * 2);
    if (Math.random() < 0.35) fx.spawnParticles(b.x + (Math.random() - 0.5) * 40, feet - 14, 1, b.hot ? '#ff9a3c' : '#c6ff3d', 60, 3.4, -190, false, null, Math.PI * 2, true);
  } else if (b.fate === 'hang' && on(0.5)) {
    // The skin stays. The rest falls out.
    for (const small of ['bolt', 'gear', 'spring', 'bolt', 'tooth'] as const) {
      const c = chunks.add(b.x + (Math.random() - 0.5) * 16, b.y + 14, (Math.random() - 0.5) * 130, 40, 4 + Math.random() * 2, 3);
      c.small = small;
    }
  } else if (b.fate === 'glass' && on(0.3)) {
    cam.addTrauma(0.9);
    cam.flash('#ffffff', 0.12);
  } else if (b.fate === 'stamp' && on(0)) cam.addTrauma(0.8);
  else if (b.fate === 'eaten' && (on(0.24) || on(0.5) || on(0.76))) {
    cam.addTrauma(0.3);
    for (let i = 0; i < 9; i++) slime.spawn(b.x + (Math.random() - 0.5) * 40, b.y + 8, (Math.random() - 0.5) * 330, -90 - Math.random() * 150, 1.8 + Math.random() * 2.4);
  } else if (b.fate === 'hole' && on(0)) {
    for (let i = 0; i < 12; i++) slime.spawn(b.x, b.y, 160 + Math.random() * 320, (Math.random() - 0.5) * 120, 1.6 + Math.random() * 2.2);
  }
}

/** What else lies about when it is over, besides him. */
export function leave(b: Burst): void {
  if (b.fate === 'ice') {
    for (let i = 0; i < 12; i++) chunks.add(b.x + (Math.random() - 0.5) * 30, b.y + (Math.random() - 0.5) * 24, (Math.random() - 0.5) * 420, -120 - Math.random() * 260, 4 + Math.random() * 5, 1.6 + Math.random()).small = 'shard';
    sfx.sound('glass-break', b.x, 0.9);
  } else if (b.fate === 'fry') fx.spawnParticles(b.x, b.y, 24, '#2b3038', 120, 6, -150, false, null, Math.PI * 2, false);
  else if (b.fate === 'melt') sfx.sound('steam', b.x, 0.6);
  else if (b.fate === 'drain' || b.fate === 'shrink') {
    sfx.sound('vex-bubble-pop', b.x, 1, 1.3);
    fx.spawnShockwave(b.x, b.y, '#ffffff', 34, 0.16);
  }
}
