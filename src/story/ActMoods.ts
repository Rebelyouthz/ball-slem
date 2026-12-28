/** Made by tools/plan/moods.mjs out of the script. Do not edit. */
const BY_MOOD: Readonly<Record<string, string>> = {
  angry: 'k1-12 k6-16 k10-01 k10-10 k11-06 k16-08',
  astonished: 'k11-09 k13-06 k12-23 k15-01 k19-03',
  calm: 'p2-12 p2-22 k1-02 k3-03 k5-01 k10-03 k13-02 k18-02 k19-06',
  crosseyed: 'p2-02 k2-04 k10-09 k18-09',
  cry: 'k6-07 k18-12 k19-05',
  disgust: 'p2-28 k11-02',
  exhausted: 'k7-02',
  grumpy: 'k5-02 k16-10',
  happy: 'p2-05 k5-09 k13-05',
  hero: 'k13-07 k19-02',
  hurt: 'k1-11 k8-04 k18-10 k18-13 k18-18 k14-07 k16-09',
  laugh: 'p2-20 p2-26 k2-01 k3-07 k9-01 k9-07 k13-08 k12-21 k19-07 k17-10',
  love: 'k5-12',
  nervous: 'p2-07 p2-21 k1-06 k3-02 k9-04 k14-02',
  sad: 'p3-02 k2-03 k3-11 k8-07 k10-07 k10-11 k14-01 k18-08 k18-14 k18-15 k18-16 k14-09 k16-11 k17-08',
  scared: 'p2-11 p2-32 k1-13 k6-10 k11-07 k13-03 k18-05 k14-06',
  scream: 'p2-33 k6-06 k6-12',
  shout: 'p2-34 k3-06 k5-04 k6-05 k9-06 k19-04',
  silly: 'k17-06',
  sly: 'p2-13 p2-25 k1-04 k2-05 k3-01 k5-06 k6-02 k10-02 k14-05',
  smug: 'p2-15 k1-05 k1-09 k3-08 k4-06 k5-03 k6-09 k9-05 k9-08 k10-04 k10-12 k11-10 k13-10 k15-02 k19-01 k17-02',
  stalks: 'k6-08',
  stars: 'p2-24 k4-05 k6-17 k13-09',
  suspicious: 'p2-09 p2-14 p2-35 k1-14 k3-10 k6-13 k8-06',
  talk: 'p2-06 p2-10 p2-16 k1-01 k3-04 k4-04 k6-01 k8-02 k9-03 k12-22 k18-07',
  think: 'p2-01 p2-04 k1-10 k3-09 k5-05 k6-11 k6-15 k7-04 k10-05 k10-08 k11-05 k13-04 k18-01 k18-03 k19-09',
  warm: 'p2-08 k1-07 k5-11 k13-11 k18-06 k18-17 k18-19',
  weary: 'p2-36 k3-05 k4-01 k6-14 k7-05 k9-02 k11-04 k14-03 k18-11',
  wide: 'p2-03 p3-01 k3-12 k4-03 k7-06 k13-01',
  wink: 'k12-24',
};

const moods = new Map(Object.entries(BY_MOOD).flatMap(([mood, ids]) => ids.split(' ').map((id) => [id, mood] as const)));

/** The face a recorded line was written for. */
export const moodOf = (take: string | undefined): string | undefined => (take ? moods.get(take) : undefined);
