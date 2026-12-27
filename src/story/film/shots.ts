import { lang, tr } from '../../i18n';
import type { Camera } from '../../rendering/living/LivingPicture';
import { ABYSS, Bit, COVERS, drip, embers, GREEN, motes, type Picture, spark, type Spray, steam } from '../../rendering/living/pictures';
import { SCENES } from '../../rendering/living/scenes';
import type { SoundName } from '../../audio/SoundBank';
import type { Song } from '../../audio/AudioEngine';

const LAMP: Spray['tint'] = [1, 0.62, 0.22, 0.8];
const AIR = { fog: ABYSS, glow: 0.35, flicker: 0.7, focus: [0.5, 0.5] } as const;

/** The paintings that were made for the film. */
const drops: Picture = {
  ...AIR, id: 'film-drops', rise: 0,
  sprays: [{ ...motes([0.4, 0.66, 0.7, 0.3], 44, GREEN, 0.07), life: 4 }, steam([0.5, 0.45, 1, 0.2], 14, [0.1, 0.75, 0.5, 0.13], 0.12, 0.03), motes([0.4, 0.15, 0.7, 0.3], 14, LAMP)],
};
const hooks: Picture = {
  ...AIR, id: 'film-hooks', fog: [0.2, 0.32, 0.42, 0.3], flicker: 0.9,
  sprays: [
    motes([0.2, 0.42, 0.3, 0.6], 40, [0.7, 0.9, 1, 0.6], -0.012), steam([0.383, 0.53, 0.01, 0.02], 7, [0.8, 0.85, 0.9, 0.16], 0.03, 0.09), steam([0.59, 0.53, 0.01, 0.02], 7, [0.8, 0.85, 0.9, 0.16], 0.03, 0.09),
    motes([0.477, 0.68, 0.05, 0.12], 12, GREEN, 0.03),
  ],
};
const party: Picture = {
  ...AIR, id: 'film-party', focus: [0.5, 0.5], fog: [0.4, 0.25, 0.08, 0.14], flicker: 1,
  eyes: [[0.4713, 0.3418, 0.011, 0.0216, 0.6, 0.85, 0.35, 0], [0.5099, 0.3281, 0.0092, 0.0196, 0.64, 0.87, 0.43, 0]],
  sprays: [motes([0.35, 0.3, 0.9, 0.5], 60, LAMP, 0.04), motes([0.85, 0.7, 0.3, 0.3], 26, GREEN, 0.07), steam([0.605, 0.73, 0.03, 0.02], 7, [1, 0.95, 0.85, 0.16], 0.03, 0.07)],
};
const hero: Picture = {
  ...AIR, id: 'film-hero', focus: [0.4, 0.55], fog: [0.6, 0.25, 0.06, 0.2], flicker: 0.9,
  eyes: [[0.3559, 0.4, 0.0191, 0.034, 0.61, 0.85, 0.42, 0], [0.4088, 0.4059, 0.0169, 0.0399, 0.58, 0.84, 0.4, 0]],
  saws: [[0.174, 0.083, 0.19, 1.4], [0.965, 0.474, 0.17, -1.4], [0.912, 0.968, 0.205, 1.4]],
  sprays: [
    spark(0.24, 0.24, 0.06, 40, -0.5), spark(0.88, 0.6, 0.05, 40, -0.6), spark(0.76, 0.86, 0.06, 40, -0.4, -0.35), embers(70), drip(0.46, 0.8, 0.014), drip(0.605, 0.32, 0.012),
    { at: [0.5, 1, 1, 0.1], way: [0.1, -0.4, 0.1, 0.1], kind: Bit.Spark, n: 60, life: 1.6, size: 0.0044, tint: [1, 0.5, 0.15, 1] },
  ],
};
const two: Picture = {
  ...AIR, id: 'film-two', focus: [0.52, 0.55], flicker: 0.9,
  sprays: [motes([0.5, 0.68, 0.18, 0.2], 14, GREEN, 0.03), { ...embers(40), way: [0.03, -0.06, 0, 0.06] }, steam([0.15, 0.4, 0.05, 0.05], 6, [0.5, 0.45, 0.4, 0.14], 0.08, 0.08)],
};
const cover = (name: string): Picture => COVERS.find((c) => c.name === name)!.wide;

/** Seconds that every line takes. The pictures wait for whoever speaks. */
const SAID = {
  sv: { 1: 3.51, 2: 5.98, 3: 2.89, 5: 3.93, 6: 3.02, 7: 2.72, 8: 6.49, 9: 1.66, 10: 4.36, 11: 0.98 },
  en: { 1: 3.47, 2: 5.65, 3: 3.04, 5: 4.23, 6: 3.72, 7: 3.12, 8: 5.45, 9: 1.35, 10: 4.79, 11: 1.01 },
}[lang] as Record<number, number>;
/** And when in line 10 it says ouch. */
const OUCH = { sv: [0.03, 1.33, 2.26, 3.58], en: [0.13, 1.43, 2.53, 3.98] }[lang];

export type Limb = 'film_arm' | 'film_foot' | 'film_foot2' | 'film_whistle' | 'film_horn';

/** Everything a shot can ask for besides its picture. */
export interface Stage {
  sound(name: SoundName, level?: number, rate?: number): void;
  music(song: Song | null, atOnce?: boolean): void;
  shake(power: number): void;
  flash(color: string, power?: number): void;
  splat(n: number, x?: number, y?: number): void;
  limb(id: Limb, x: number, y: number): void;
  blade(): void;
  lost(what: string): void;
  crack(): void;
  burst(): void;
  /** How far shut all eyes are. */
  eyes(shut: number): void;
}

export interface Shot {
  /** No picture is black. */
  pic: Picture | null;
  secs: number;
  from?: Camera;
  to?: Camera;
  /** 0 is an even pace, 1 starts and stops softly, 2 rushes off at the end. */
  pace?: 0 | 1 | 2;
  /** Seconds to come out of black, and into it. */
  fade?: readonly [number, number];
  card?: string;
  lines?: readonly { n: number; at: number; who: string; text: string; far?: boolean }[];
  on?: readonly (readonly [number, (s: Stage) => void])[];
}

const after = (n: number, at: number, rest: number): number => at + SAID[n] + rest;
/** Three knocks, a pause, two knocks. Somebody has been knocking down there the whole time. */
const knocks = (at: number): (readonly [number, (s: Stage) => void])[] => [0, 0.42, 0.84, 1.75, 2.17].map((t) => [at + t, (s) => s.sound('knock', 0.8, 0.72)] as const);

const kaelen = 'Kaelen';
const one = tr`Ettan`;
const danced = after(5, 0.7, 0.35);
const fixed = after(6, danced, 0.4);

/** The night shaft 9 broke, and what came after it. */
export const SHOTS: readonly Shot[] = [
  { pic: null, secs: 2.9, on: knocks(0.3) },
  {
    pic: SCENES.lamps, secs: after(1, 1.6, 2.1), pace: 1, fade: [1.6, 0.3],
    from: { x: 0.6, y: 0.62, zoom: 2.5 }, to: { x: 0.11, y: 0.2, zoom: 2.9 },
    lines: [{ n: 1, at: 1.6, who: kaelen, text: tr`Vi var tio som gick ner. Jag räknade lamporna själv.` }],
    on: [[0.1, (s) => { s.music('quiet'); s.sound('lantern', 0.7); }], [1.2, (s) => s.sound('step', 0.4, 0.8)], [2.4, (s) => s.sound('step', 0.3, 0.75)], [4.4, (s) => s.sound('drip', 0.5)], [5.6, (s) => s.sound('lantern', 0.35, 1.5)]],
  },
  {
    pic: drops, secs: after(2, 0.9, 1.5), pace: 1, fade: [0.7, 0],
    from: { x: 0.3, y: 0.7, zoom: 1.75 }, to: { x: 0.76, y: 0.42, zoom: 1.5 },
    lines: [{ n: 2, at: 0.9, who: kaelen, text: tr`Längst ner låg något som nynnade. Jag tog med mig en droppe hem. Vem gör inte det?` }],
    on: [[0.4, (s) => s.sound('vex-hum', 0.35, 0.7)], [4.6, (s) => s.sound('suck', 0.5)], [5.3, (s) => s.sound('glass-creak', 0.4)], [after(2, 0.9, 0.35), (s) => { s.shake(0.5); s.sound('crumble', 0.6, 0.6); }], [after(2, 0.9, 0.9), (s) => s.sound('rocks', 0.5, 0.7)]],
  },
  {
    pic: hooks, secs: after(3, 1, 2.6), pace: 1, fade: [0.5, 0.7],
    from: { x: 0.44, y: 0.42, zoom: 1.65 }, to: { x: 0.85, y: 0.56, zoom: 3.1 },
    lines: [{ n: 3, at: 1, who: kaelen, text: tr`Tio lampor kom upp. Så det stämde.` }],
    on: [[0.2, (s) => s.sound('latch', 0.5)], [0.75, (s) => s.sound('chain', 0.3, 1.3)]],
  },
  { pic: null, secs: 2.5, card: tr`Nio år senare`, on: [[0.15, (s) => s.sound('stamp', 0.8)], [0.9, (s) => s.music('festival', true)]] },
  {
    pic: party, secs: fixed, pace: 0, fade: [0.35, 0],
    from: { x: 0.36, y: 0.58, zoom: 1.0 }, to: { x: 0.36, y: 0.6, zoom: 1.75 },
    lines: [
      { n: 5, at: 0.7, who: 'Rost', text: tr`Nio år utan fest! Kan någon ens dansa?` },
      { n: 6, at: danced, who: 'Skarv', text: tr`Jag har lagat alla knän i byn. Använd dem.` },
    ],
    on: [[0.05, (s) => s.sound('crowd-yay', 0.6)], [danced - 0.3, (s) => s.sound('laugh', 0.35)], [danced + 1.6, (s) => s.sound('crunch', 0.35, 1.3)]],
  },
  {
    pic: party, secs: after(7, 0.4, 2.0), pace: 2,
    from: { x: 0.52, y: 0.38, zoom: 2.1 }, to: { x: 0.6, y: 0.26, zoom: 2.9 },
    lines: [{ n: 7, at: 0.4, who: one, text: tr`En sista ton! Vad kan hända?` }],
    on: [[0, (s) => s.sound('crowd-yay', 0.45, 1.1)], [after(7, 0.4, 0.15), (s) => { s.sound('cart-horn', 1, 0.62); s.shake(1); }], [after(7, 0.4, 1.0), (s) => s.sound('glass-creak', 0.7, 0.8)], [after(7, 0.4, 1.7), (s) => s.music(null)]],
  },
  { pic: null, secs: 1.3, on: [[0.5, (s) => s.sound('drip', 0.6)]] },
  {
    pic: cover('eye'), secs: after(8, 1.0, 0.5), pace: 1, fade: [1.4, 0],
    from: { x: 0.68, y: 0.38, zoom: 5.4 }, to: { x: 0.72, y: 0.44, zoom: 1.9 },
    lines: [{ n: 8, at: 1.0, who: 'Overseer-9', text: tr`Ljudnivå överskriden. Källa: Randen. Åtgärd: ta bort Randen.` }],
    on: [[0, (s) => s.sound('power-on', 0.7, 0.7)], [0.8, (s) => s.sound('boss-dark', 0.5)], [after(8, 1.0, 0), (s) => { s.sound('gears', 0.8); s.music('overseer', true); }]],
  },
  {
    pic: hero, secs: 3.1, pace: 0,
    from: { x: 0.86, y: 0.62, zoom: 2.3 }, to: { x: 0.68, y: 0.6, zoom: 2.0 },
    on: [[0, (s) => { s.flash('#ffb066', 0.8); s.shake(1); s.sound('boss-boom', 0.9); }], [0.5, (s) => s.sound('crash', 0.8)], [1.1, (s) => { s.shake(0.8); s.sound('rocks', 0.8); }], [1.8, (s) => s.sound('roof', 0.6)], [2.3, (s) => { s.shake(0.7); s.sound('crowd-aww', 0.6); }]],
  },
  {
    pic: hero, secs: after(9, 1.2, 0.75), pace: 1,
    from: { x: 0.62, y: 0.3, zoom: 1.6 }, to: { x: 0.38, y: 0.5, zoom: 1.75 },
    lines: [{ n: 9, at: 1.2, who: one, text: tr`Jag har det här.` }],
    on: [[0, (s) => s.sound('rope-throw', 0.8)], [0.3, (s) => s.sound('whoop', 0.6)], [after(9, 1.2, 0.05), (s) => s.sound('star', 0.6)], [after(9, 1.2, 0.35), (s) => s.blade()]],
  },
  {
    pic: cover('splat'), secs: 2.75, pace: 0,
    from: { x: 0.47, y: 0.56, zoom: 1.0 }, to: { x: 0.47, y: 0.56, zoom: 1.16 },
    on: [
      [0, (s) => { s.music(null); s.flash('#ffffff', 1); s.shake(1.4); s.sound('death-saw', 1); s.sound('splat-huge', 1); s.splat(16); }],
      [0.35, (s) => s.sound('squelch', 0.6)], [1.0, (s) => s.sound('glass-creak', 0.9)], [1.05, (s) => s.crack()], [1.65, (s) => { s.burst(); s.sound('glass-break', 1); }],
    ],
  },
  {
    pic: cover('fall'), secs: after(10, 0.5, 0.25), pace: 2, fade: [0.15, 0.25],
    from: { x: 0.57, y: 0.5, zoom: 1.35 }, to: { x: 0.57, y: 0.6, zoom: 2.5 },
    lines: [{ n: 10, at: 0.5, who: one, text: tr`Aj! Aj! Min arm! Aj!` }],
    on: (
      [['film_foot', tr`1 fot`], ['film_foot2', tr`1 fot till`], ['film_arm', tr`1 arm (den bra)`], ['film_whistle', tr`Resten`]] as const
    ).map(([limb, what], i) => [0.5 + OUCH[i], (s: Stage) => {
      s.shake(1);
      s.flash('#7dffb0', 0.4);
      s.sound('splat-big', 0.9, 1 + i * 0.05);
      s.sound(i % 2 ? 'crunch' : 'rip', 0.7);
      s.splat(12);
      s.limb(limb, 0.5 + (i % 2 ? -0.06 : 0.06), 0.5);
      if (i === 3) s.limb('film_horn', 0.45, 0.45);
      s.lost(what);
    }] as const),
  },
  {
    pic: null, secs: 4.2,
    lines: [{ n: 11, at: 0.6, who: kaelen, text: tr`Vex!`, far: true }],
    on: [[2.7, (s) => s.sound('fall-scream', 0.12, 1.5)], [3.6, (s) => { s.sound('splat-small', 0.8, 1.2); s.sound('pane', 0.3); }]],
  },
  {
    pic: two, secs: 6.6, pace: 1, fade: [0.5, 0.5],
    from: { x: 0.5, y: 0.72, zoom: 2.1 }, to: { x: 0.56, y: 0.42, zoom: 1.7 },
    on: [[0.2, (s) => { s.music('roots'); s.sound('vex-bubble', 0.5); }], [1.3, (s) => s.sound('chalk', 0.7)], [2.2, (s) => s.sound('chalk', 0.7, 0.92)], [3.0, (s) => s.sound('vex-snore', 0.5)], ...knocks(3.7)],
  },
  { pic: null, secs: 2.4, card: tr`Nio dagar senare`, on: [[0.15, (s) => s.sound('stamp', 0.8)]] },
  {
    pic: SCENES.jar, secs: 5.2, pace: 1, fade: [0.8, 0.6],
    from: { x: 0.33, y: 0.52, zoom: 2.4 }, to: { x: 0.36, y: 0.52, zoom: 1.25 },
    on: [
      [0, (s) => s.eyes(1)], [0.6, (s) => s.sound('vex-snore-ugly', 0.6)], [2.0, (s) => { s.eyes(0); s.sound('vex-bubble-pop', 0.8); s.shake(0.25); }], [2.25, (s) => s.eyes(1)], [2.45, (s) => s.eyes(0)],
      [2.7, (s) => s.sound('vex-ohno', 0.7)], [4.0, (s) => s.sound('glass-creak', 0.5)],
    ],
  },
];

export const LENGTH = SHOTS.reduce((t, s) => t + s.secs, 0);
export const SPOKEN = SHOTS.flatMap((s) => s.lines ?? []).map((l) => l.n);
