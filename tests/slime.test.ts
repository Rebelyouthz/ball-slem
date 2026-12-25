import { describe, expect, it } from 'vitest';
import { SlimeDrops, SlimeWorld } from '../src/core/SlimeDrops';
import { settleSquash } from '../src/game/dive/Body';
import { JellyBody, JellyDrive, RING } from '../src/physics/JellyBody';
import { CELL, SlimeSheet } from '../src/world/SlimeSheet';

const DT = 1 / 120;
const R = 24;

/** The same "random" numbers every time. */
function dice(seed = 7): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const drive = (over: Partial<JellyDrive> = {}): JellyDrive => ({
  vx: 0,
  vy: 0,
  r: R,
  squishX: 1,
  squishY: 1,
  shear: 0,
  onGround: false,
  wall: 0,
  ledgeL: -Infinity,
  ledgeR: Infinity,
  wallL: -Infinity,
  wallR: Infinity,
  pullX: 0,
  pullY: 0,
  ...over,
});

const settle = (j: JellyBody, d: JellyDrive, seconds: number) => {
  for (let t = 0; t < seconds; t += DT) j.update(DT, d);
};
const area = (j: JellyBody) => {
  let a = 0;
  for (let i = 0; i < RING; i++) {
    const n = (i + 1) % RING;
    a += j.x[i] * j.y[n] - j.x[n] * j.y[i];
  }
  return a / 2;
};
const lowest = (j: JellyBody) => Math.max(...j.y);

describe('the body of Vex', () => {
  it('goes flat and wide when a fall ends, and comes back to rest', () => {
    const j = new JellyBody(R, dice());
    settle(j, drive({ vy: 700 }), 0.5);
    const falling = j.tall;
    let flattest = 9;
    let widest = 0;
    const p = { squishX: 1, squishY: 1, squishVx: 0, squishVy: -9, onGround: true };
    for (let t = 0; t < 0.4; t += DT) {
      settleSquash(p, DT);
      j.update(DT, drive({ onGround: true, squishX: p.squishX, squishY: p.squishY }));
      flattest = Math.min(flattest, j.tall);
      widest = Math.max(widest, j.wide);
    }
    expect(falling).toBeGreaterThan(1.05);
    expect(flattest).toBeLessThan(0.78);
    expect(widest).toBeGreaterThan(1.15);
    settle(j, drive({ onGround: true, squishY: 0.91, squishX: 1.08 }), 1.5);
    expect(j.tall).toBeGreaterThan(0.82);
    expect(j.tall).toBeLessThan(1.02);
  });

  it('never sinks through the floor it lies on', () => {
    const j = new JellyBody(R, dice());
    settle(j, drive({ vy: 900 }), 0.3);
    for (let t = 0; t < 1; t += DT) {
      j.update(DT, drive({ onGround: true, squishY: 0.5, squishX: 1.6 }));
      if (t > 0.1) expect(lowest(j)).toBeLessThanOrEqual(R + 0.5);
    }
  });

  it('keeps roughly the same amount of gel whatever happens to it', () => {
    const j = new JellyBody(R, dice());
    settle(j, drive(), 0.5);
    const full = area(j);
    j.shove(500, -200);
    for (let t = 0; t < 0.6; t += DT) {
      j.update(DT, drive());
      expect(area(j) / full).toBeGreaterThan(0.6);
      expect(area(j) / full).toBeLessThan(1.6);
    }
  });

  it('stays finite through the hardest treatment there is', () => {
    const j = new JellyBody(R, dice());
    const roll = dice(3);
    for (let i = 0; i < 4000; i++) {
      if (i % 40 === 0) j.shove((roll() - 0.5) * 3000, (roll() - 0.5) * 3000);
      if (i % 90 === 0) j.squash(0.5 + roll(), 0.5 + roll());
      j.update(roll() < 0.1 ? 0.05 : DT, drive({ vx: (roll() - 0.5) * 2400, vy: (roll() - 0.5) * 2400, onGround: roll() < 0.4, wallL: -30, wallR: 30 }));
    }
    settle(j, drive(), 2);
    for (let i = 0; i < RING; i++) expect(Math.hypot(j.x[i], j.y[i])).toBeLessThan(R * 1.6);
    expect(j.tall).toBeCloseTo(1, 0);
  });

  it('hangs down over a ledge', () => {
    const j = new JellyBody(R, dice());
    settle(j, drive({ onGround: true, squishY: 0.91, ledgeR: 6 }), 1);
    expect(lowest(j)).toBeGreaterThan(R + 2);
  });

  it('lets drops go in the air, and draws them in on the floor', () => {
    const j = new JellyBody(R, dice());
    let shed = 0;
    j.shed = () => shed++;
    settle(j, drive({ vy: 500 }), 2);
    expect(shed).toBeGreaterThan(1);
    const before = shed;
    for (let t = 0; t < 1; t += DT) {
      j.update(DT, drive({ onGround: true }));
      for (let i = 0; i < j.dropSize.length; i++) if (j.dropSize[i] > 0) expect(j.dropY[i]).toBeLessThanOrEqual(R);
    }
    expect(shed).toBe(before);
    expect(Math.max(...j.dropSize)).toBe(0);
  });
});

describe('slime on a platform', () => {
  const none = () => {};
  const amount = (s: SlimeSheet) => s.height.slice(0, s.n).reduce((a, b) => a + b, 0) * CELL;

  it('spreads out and gets lower', () => {
    const s = new SlimeSheet(dice()).lay(400);
    s.pour(200, 200, 16);
    const top = Math.max(...s.height);
    const wet = () => s.height.filter((h) => h > 0.5).length;
    const before = wet();
    for (let t = 0; t < 3; t += DT) s.step(DT, 0, none);
    expect(Math.max(...s.height)).toBeLessThan(top);
    expect(wet()).toBeGreaterThan(before);
  });

  it('never makes slime out of nothing', () => {
    const s = new SlimeSheet(dice()).lay(400);
    s.pour(200, 200, 40);
    let last = amount(s);
    expect(last).toBeLessThanOrEqual(201);
    for (let t = 0; t < 3; t += DT) {
      s.step(DT, 0, none);
      expect(amount(s)).toBeLessThanOrEqual(last + 1e-3);
      last = amount(s);
    }
  });

  it('runs over the end and drips when there is much of it', () => {
    const s = new SlimeSheet(dice()).lay(160);
    let off = 0;
    for (let t = 0; t < 4; t += DT) {
      if (t < 1.5) s.pour(156, 2.2, 20);
      s.step(DT, 0, (rx) => {
        if (rx > 160) off++;
      });
    }
    expect(s.endRun[1]).toBeGreaterThan(10);
    expect(s.endRun[0]).toBeLessThan(s.endRun[1]);
    expect(off).toBeGreaterThan(0);
  });

  it('runs towards the lower side of a platform that tilts', () => {
    const s = new SlimeSheet(dice()).lay(400);
    s.pour(200, 260, 30);
    for (let t = 0; t < 3; t += DT) s.step(DT, 0.35, none);
    const left = s.height.slice(0, 25).reduce((a, b) => a + b, 0);
    const right = s.height.slice(25, 50).reduce((a, b) => a + b, 0);
    expect(right).toBeGreaterThan(left * 1.3);
  });

  it('sets after a while and then costs nothing', () => {
    const s = new SlimeSheet(dice()).lay(300);
    s.pour(150, 100, 20);
    for (let t = 0; t < 8; t += DT) s.step(DT, 0, none);
    expect(s.wet).toBe(false);
    const still = s.revision;
    s.step(DT, 0, none);
    expect(s.revision).toBe(still);
  });

  it('gets no thicker however often Vex runs over it', () => {
    const s = new SlimeSheet(dice()).lay(300);
    for (let i = 0; i < 500; i++) s.smear(150, 2.3);
    expect(Math.max(...s.height)).toBeCloseTo(2.3, 5);
  });
});

describe('loose drops', () => {
  const floor = { x: 100, y: 300, w: 200, broken: false };
  const world = (hits: number[]): SlimeWorld<typeof floor> => ({
    platforms: [floor],
    wallL: 0,
    wallR: 800,
    onFloor: (_p, x) => hits.push(x),
    onWall: () => hits.push(-1),
  });

  it('land on the platform under them, and nowhere else', () => {
    const hits: number[] = [];
    const s = new SlimeDrops(16);
    s.spawn(200, 200, 0, 0, 2);
    s.spawn(500, 200, 0, 0, 2);
    for (let t = 0; t < 0.8; t += DT) s.update(DT, world(hits));
    expect(hits).toEqual([200]);
    expect(s.alive).toBe(1);
  });

  it('stick to a wall', () => {
    const hits: number[] = [];
    const s = new SlimeDrops(4);
    s.spawn(20, 100, -400, 0, 2);
    for (let t = 0; t < 0.2; t += DT) s.update(DT, world(hits));
    expect(hits).toEqual([-1]);
  });

  it('reuse the same places when there are too many', () => {
    const s = new SlimeDrops(8);
    for (let i = 0; i < 100; i++) s.spawn(i, 0, 0, 0, 2);
    s.update(DT, null);
    expect(s.alive).toBe(8);
    expect(s.x.length).toBe(8);
  });

  it('are all gone after a while', () => {
    const s = new SlimeDrops(8);
    let last = -1;
    for (let i = 0; i < 8; i++) last = s.spawn(400, 0, i * 20, 0, 2, last);
    for (let t = 0; t < 2; t += DT) s.update(DT, null);
    expect(s.alive).toBe(0);
  });

  it('leave a strand behind that snaps when Vex gets too far away', () => {
    const s = new SlimeDrops(16);
    const j = new JellyBody(R, dice());
    s.strand(200, 300, Math.PI / 2, 3, 60, floor);
    s.pull(DT, 200, 280, j);
    s.update(DT, null);
    expect(s.alive).toBe(0);
    s.pull(DT, 200, 180, j);
    s.update(DT, null);
    expect(s.alive).toBe(2);
  });
});

import { sheetX,sheetY,sheetOffset } from '../src/core/SlimeDrops';
describe('wet surfaces',()=>{
  const slab={x:150,y:240,h:20,w:200,broken:false,angle:.28};
  const pool=(platforms:typeof slab[],hits:number[])=>({
    platforms,wallL:0,wallR:600,onFloor:(p:typeof slab)=>hits.push(p.y),onWall:()=>hits.push(-1)
  });
  it('lands along the same tilted edge as the painted film',()=>{
    for(const angle of [-.35,0,.35]){
      const p={...slab,angle};
      for(const rx of [10,100,190]){
        const x=sheetX(p,rx),y=sheetY(p,rx);
        expect(sheetOffset(p,x)).toBeCloseTo(rx,6);
        const s=new SlimeDrops(16),hits:number[]=[];
        s.spawn(x,y-7,0,500,2);
        s.update(DT,pool([p],hits));
        expect(hits).toHaveLength(0);
        s.update(DT,pool([p],hits));
        expect(hits).toEqual([240]);
      }
    }
  });
  it('uses the earliest swept contact, even if the ledges are in reverse order',()=>{
    const s=new SlimeDrops(16),hits:number[]=[];
    const pl={...slab,angle:0};
    s.spawn(200,225,0,3200,1.4);
    s.update(DT,pool([pl,{...pl,y:230}],hits));
    expect(hits).toEqual([230]);
  });
  it('breaks links when a slot is reused instead of pulling an unrelated bead',()=>{
    const s=new SlimeDrops(2);
    const old=s.spawn(200,200,0,0,4);
    const child=s.spawn(208,200,0,0,4,old);
    s.spawn(220,200,0,0,4);
    s.update(DT,null);
    expect(s.vx[child]).toBe(0);
  });
  it('sheds two smaller beads back into the tunnel after a heavy wall impact',()=>{
    const s=new SlimeDrops(16),hits:number[]=[];
    s.spawn(3,180,-600,80,4);
    s.update(DT,pool([],hits));
    expect(hits).toEqual([-1]);
    expect(s.life.filter(v=>v>0)).toHaveLength(2);
    expect(s.alive).toBe(2);
    expect(s.vx[1]).toBeGreaterThan(0);
  });
});

describe('deck-relative splashes', () => {
  const deck = { x: 100, y: 200, h: 20, w: 200, angle: 0, broken: false };
  function sample(p: typeof deck, s: SlimeDrops) {
    const contacts: number[] = [];
    s.update(DT, { platforms: [p], wallL: 0, wallR: 600, onWall() {},
      onFloor: (_, x) => contacts.push(x) });
    return contacts;
  }

  it('catches grazing beads on either slope even while rising', () => {
    for (const sign of [-1, 1]) {
      const p = { ...deck, angle: .31 * sign };
      const s = new SlimeDrops(8);
      s.spawn(sheetX(p, 100), sheetY(p, 100) - 1, -sign * 830, -35, 2);
      s.spawn(sheetX(p, 100), sheetY(p, 100) - 1, sign * 830, -35, 2);
      expect(sample(p, s)).toHaveLength(1);
      expect(s.alive).toBe(1);
    }
  });

  it('allows the rising end of a see-saw to pick up a bead', () => {
    const p = { ...deck, surfaceSpin: -2 };
    const s = new SlimeDrops(8);
    s.spawn(290, 200.6, 0, -30, 2);
    expect(sample(p, s)).toEqual([290]);
  });

  it('deposits at the moving contact patch, including the trailing edge', () => {
    const p = { ...deck, surfaceVx: 960 };
    const s = new SlimeDrops(8);
    s.spawn(96, 199, 0, 470, 2);
    s.spawn(299, 199, 0, 470, 2);
    const hits = sample(p, s);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toBeCloseTo(102, 1);
  });

  it('gives both halves of a splash the same birthday across a pool wrap', () => {
    for (const offset of [0, 2, 3]) {
      const s = new SlimeDrops(4);
      for (let i = 0; i < offset; i++) s.spawn(200, 190, 0, 0, 1);
      s.clear();
      s.spawn(200, 199, 0, 500, 4);
      sample(deck, s);
      expect(s.alive).toBe(3);
      for (const life of s.life) if (life) expect(life).toBeCloseTo(.8, 6);
    }
  });
});

describe('sticky takeoff', () => {
  const jelly = new JellyBody(R, dice());
  function pull(s: SlimeDrops, dt: number, x: number, y: number) {
    s.pull(dt, x - jelly.skinX(0), y - jelly.skinY(0), jelly);
  }

  it('lets gravity choose the break point and keeps the two pearls together at release', () => {
    for (const sign of [-1, 1]) {
      const s = new SlimeDrops(16);
      s.strand(100, 200, 0, 3, 80, null);
      for (let i = 0; i < 20; i++) pull(s, DT, 100, 200 + sign * 50);
      pull(s, DT, 100, 200 + sign * 90);
      expect(s.alive).toBe(2);
      expect((s.y[0] + s.y[1]) / 2).toBeGreaterThan(200 + sign * 45);
      expect(Math.abs(s.y[0] - s.y[1])).toBeLessThan(4);
      expect(sign * (s.vy[1] - s.vy[0])).toBeGreaterThan(120);
    }
  });

  it('keeps the bead continuous across a reversal and a scroll', () => {
    const s = new SlimeDrops(8);
    s.strand(100, 200, 0, 3, 100, null);
    function bead(y: number, left: number) {
      let x = 0;
      const pen = { moveTo() {}, closePath() {}, bezierCurveTo() {}, arc(bx: number) { x = bx; } };
      pull(s, DT, 160 - left, y);
      s.shapes(pen as unknown as CanvasRenderingContext2D, 0, 0, 160 - left - jelly.skinX(0), y, jelly);
      return x + left;
    }
    const before = bead(201, 0);
    s.scroll(0, 37);
    expect(Math.abs(bead(199, 37) - before)).toBeLessThan(1);
  });

  it('releases at the same place across 30, 60 and 120 Hz steps and cleans up', () => {
    const positions = [30, 60, 120].map(hz => {
      const s = new SlimeDrops(8);
      s.strand(100, 200, 0, 4, 90, null);
      for (let i = 0; i < hz / 5; i++) pull(s, 1 / hz, 160, 240);
      pull(s, DT, 195, 240);
      const x = s.x[0];
      for (let i = 0; i < hz * 2; i++) {
        pull(s, 1 / hz, 140, 180);
        s.update(1 / hz, null);
      }
      expect(s.any).toBe(false);
      return x;
    });
    expect(Math.max(...positions) - Math.min(...positions)).toBeLessThan(1);
  });
});

describe('pendant slime tips', () => {
  const none = () => {};
  it('hangs vertically after a tilted deck comes to rest', () => {
    for (const angle of [-.32, .32]) {
      const s = new SlimeSheet(dice()).lay(160);
      s.endRun[1] = 20;
      s.awake = 4;
      for (let i = 0; i < 360; i++) s.step(DT, Math.sin(angle), none);
      expect(s.edgeX(1)).toBeCloseTo(161 + Math.tan(angle) * 20, 3);
    }
  });

  it('lags rail acceleration, swings past the root on braking and resets on reuse', () => {
    const s = new SlimeSheet(dice()).lay(160);
    s.run[2] = 20;
    const start = s.tipX(2);
    s.awake = 3;
    for (let i = 0; i < 12; i++) s.step(DT, 0, none, 150);
    expect(s.tipX(2)).toBeLessThan(start - 3);
    for (let i = 0; i < 12; i++) s.step(DT, 0, none, 0);
    expect(s.tipX(2)).toBeGreaterThan(start + 1);
    s.lay(160);
    s.endRun[1] = 20;
    s.awake = 1;
    s.step(DT, 0, none);
    expect(s.edgeX(1)).toBe(161);
  });

  it('releases the bead at the drawn tip and carries its sideways speed', () => {
    const s = new SlimeSheet(dice()).lay(160);
    s.awake = 2;
    s.endRun[0] = 30;
    s.endAmount[0] = 100;
    let calls = 0;
    s.step(DT, .25, (x, y, r, drift) => {
      expect(x).toBe(s.edgeX(0));
      expect(y).toBe(32);
      expect(r).toBeGreaterThan(3);
      expect(drift).toBeGreaterThan(0);
      calls++;
    });
    expect(calls).toBe(1);
    expect(s.endRun[0]).toBe(21);
  });
});

describe('wall skin', () => {
  it('lets just the wet side lag a slide in either direction and spring back after release', () => {
    for (const side of [-1, 1]) for (const sign of [-1, 1]) {
      const wall = { wallL: side === -1 ? -R : -1e4, wallR: side === 1 ? R : 1e4 };
      const j = new JellyBody(R, dice());
      const ref = new JellyBody(R, dice());
      const angle = side === 1 ? 0 : Math.PI;
      settle(j, drive({ ...wall, wall: side, vy: sign * 230 }), .35);
      settle(ref, drive({ ...wall, vy: sign * 230 }), .35);
      expect((ref.skinY(angle) - j.skinY(angle)) * sign).toBeGreaterThan(4);
      expect(Math.abs(ref.skinY(angle + Math.PI) - j.skinY(angle + Math.PI))).toBeLessThan(2);
      settle(j, drive(), 1);
      expect(Math.abs(j.skinY(angle))).toBeLessThan(2);
    }
  });

  it('signals the audible strand only once, on release by tension', () => {
    const j = new JellyBody(R, dice()), s = new SlimeDrops(18);
    s.strand(0, 100, Math.PI, 3, 60, null, true);
    expect(s.pull(DT, 24, 100, j)).toBeUndefined();
    expect(s.pull(DT, 96, 100, j)).toBe(0);
    expect(s.pull(DT, 112, 100, j)).toBeUndefined();
    s.strand(50, 100, Math.PI, 3, 60, null, true);
    for (let i = 0; i < 80; i++) expect(s.pull(DT, 74, 100, j)).toBeUndefined();
  });
});
