import type { JellyBody } from '../physics/JellyBody';
import type { GelPalette } from '../rendering/vex/gel';
import { drop, limb } from '../rendering/vex/ooze';
import { TAU } from '../rendering/vex/shared';
import type { Platform } from '../world/Entities';
import { INKS } from '../world/Inks';

/**
 * Loose slime: drops in the air, the threads between them, and strands that hold on to Vex until
 * they snap. Everything lives in fixed arrays that are reused, and everything is painted in four
 * fills no matter how much there is of it.
 */
const GRAVITY = 1180;
const DARK = 1.5;
/** Drops smaller than this land without splashing. */
const SPLASHES = 2.7;

export type Landing = Pick<Platform, 'x' | 'y' | 'w' | 'broken'> & Partial<Pick<Platform,'angle'|'h'|'slack'|'surfaceVx'|'surfaceSpin'>>;

/** Use the same centre of rotation as PlatformArt and the liquid mask. */
export function sheetX(p:Landing,rx:number,down=0):number {
  if(!p.angle)return p.x+rx;
  return p.x+p.w/2+(rx-p.w/2)*Math.cos(p.angle)-(down-(p.h??0)/2)*Math.sin(p.angle);
}
export function sheetY(p:Landing,rx:number,down=0):number {
  if(!p.angle)return p.y+down;
  const mid=(p.h??0)/2;
  return p.y+mid+(rx-p.w/2)*Math.sin(p.angle)+(down-mid)*Math.cos(p.angle);
}
export function sheetOffset(p:Pick<Landing,'x'|'w'|'h'|'angle'>,x:number,down=0):number {
  if(!p.angle)return x-p.x;
  return p.w/2+(x-p.x-p.w/2+(down-(p.h??0)/2)*Math.sin(p.angle))/Math.cos(p.angle);
}

export interface SlimeWorld<P extends Landing> {
  platforms: readonly P[];
  wallL: number;
  wallR: number;
  /** A drop landed. `speed` is how fast it fell. */
  onFloor(plat: P, x: number, r: number, speed: number, ink: number): void;
  onWall(side: 'L' | 'R', y: number, r: number, ink: number): void;
}

const STRANDS = 18;
const CREST_LIFE = 1;
const CREST_TEAR = CREST_LIFE - .22;

// The centre line of limb() has control points at .36 and .72 of its span.
const alongThread = (k: number) => k * (1.08 - .08 * k * k);
const bow = (k: number) => 3 * k * (1 - k);

export class SlimeDrops {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly r: Float32Array;
  readonly life: Float32Array;
  /** What it is made of, see `world/Inks.ts`. */
  readonly ink: Uint8Array;
  /** Index of the drop this one still hangs together with, or -1. */
  private link: Int16Array;
  /** Tear length of a splash web. Zero for an ordinary thread. */
  private reach: Uint8Array;
  // A reused pool slot must never drag the tail of its previous occupant.
  private revision: Uint32Array;
  private atStart: Uint32Array;
  private parentRevision: Uint32Array;
  private cursor = 0;
  /** Live drops, including splash fragments emitted during collisions. */
  alive = 0;

  // Strands from a fixed place to a point on Vex's skin.
  private sOn = new Uint8Array(STRANDS);
  private sPlat: (Landing | null)[] = new Array(STRANDS).fill(null);
  private sX = new Float32Array(STRANDS);
  private sY = new Float32Array(STRANDS);
  private sSkin = new Float32Array(STRANDS);
  private sAudible = new Uint8Array(STRANDS);
  private sW = new Float32Array(STRANDS);
  private sMax = new Float32Array(STRANDS);
  private sCurve = new Float32Array(STRANDS);
  private sRate = new Float32Array(STRANDS);
  private sAge = new Float32Array(STRANDS);
  /** 0 while it holds, then 0..1 while both ends pull back. */
  private sSnap = new Float32Array(STRANDS);
  private sBead = new Float32Array(STRANDS);
  private sFlow = new Float32Array(STRANDS);
  private sBreakX = new Float32Array(STRANDS);
  private sBreakY = new Float32Array(STRANDS);
  private sCursor = 0;

  constructor(readonly capacity: number) {
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.r = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.ink = new Uint8Array(capacity);
    this.reach = new Uint8Array(capacity);
    this.link = new Int16Array(capacity).fill(-1);
    this.revision=new Uint32Array(capacity);
    this.atStart = new Uint32Array(capacity);
    this.parentRevision=new Uint32Array(capacity);
  }

  clear(): void {
    this.life.fill(0);
    this.link.fill(-1);
    this.sOn.fill(0);
    this.sPlat.fill(null);
    this.alive = 0;
  }

  /** Returns the index, so the next drop can hang on to this one. */
  spawn(x: number, y: number, vx: number, vy: number, r: number, link = -1, life = 1.7, ink = 0): number {
    const i = this.cursor;
    this.cursor = (i + 1) % this.capacity;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.r[i] = r;
    this.alive += Number(life>0) - Number(this.life[i]>0);
    this.life[i] = life;
    this.ink[i] = ink;
    this.revision[i]++;
    this.reach[i] = 0;
    this.link[i] = link===i || link>=this.capacity || link<0 || this.life[link]<=0 ? -1 : link;
    if(this.link[i]>=0)this.parentRevision[i]=this.revision[link];
    return i;
  }

  /** The tip and foot of a splash share the same collision and slot reuse rules as ordinary drops. */
  crest(foot: number, vx: number, vy: number, radius: number, reach: number): void {
    const tip = this.spawn(this.x[foot], this.y[foot], vx, vy, radius, foot, CREST_LIFE, this.ink[foot]);
    this.reach[tip] = reach;
  }

  /** Glues a point of Vex's skin to a place. On a platform the strand moves along with it. */
  strand(x: number, y: number, skin: number, width: number, reach: number, plat: Landing | null, audible = false, down = 0): void {
    const i = this.sCursor;
    this.sCursor = (i + 1) % STRANDS;
    this.sOn[i] = 1;
    this.sPlat[i] = plat;
    // A platform root lives in its local frame, including the underside of a ceiling.
    this.sX[i] = plat ? sheetOffset(plat, x, down) : x;
    this.sY[i] = plat ? down : y;
    this.sSkin[i] = skin;
    this.sW[i] = width;
    this.sAudible[i] = Number(audible);
    this.sMax[i] = reach;
    this.sAge[i] = 0;
    this.sBead[i] = .5;
    this.sFlow[i] = 0;
    this.sCurve[i]=this.sRate[i]=0;
    this.sSnap[i] = 0;
  }

  /** The world moved up. */
  scroll(by: number, left = 0): void {
    for (let i = 0; i < this.capacity; i++) {
      this.y[i] -= by;
      this.x[i] -= left;
    }
    for (let i = 0; i < STRANDS; i++) {
      if (!this.sPlat[i]) {
        this.sY[i] -= by;
        this.sX[i] -= left;
      }
      if (this.sSnap[i] > 0) {
        this.sBreakY[i] -= by;
        this.sBreakX[i] -= left;
      }
    }
  }

  update<P extends Landing>(dt: number, world: SlimeWorld<P> | null, floor = Infinity): void {
    if (!this.alive) return;
    const { x, y, vx, vy, r, life, link } = this;
    // Impact fragments wait for the next step, even when the pool wraps mid-splash.
    this.atStart.set(this.revision);
    for (let i = 0; i < this.capacity; i++) {
      if (life[i] <= 0 || this.atStart[i] !== this.revision[i]) continue;
      life[i] -= dt;
      if (life[i] <= 0) { this.alive--; continue; }
      const before = y[i], fromX=x[i];
      vy[i] += GRAVITY * dt;
      vx[i] *= 1 - dt * 0.7;
      // Two drops on one thread pull at each other until it breaks.
      const o = link[i];
      if (o >= 0) {
        const dx = x[o] - x[i];
        const dy = y[o] - y[i];
        const far = Math.sqrt(dx * dx + dy * dy);
        const reach = this.reach[i];
        if (this.revision[o] !== this.parentRevision[i] || life[o] <= 0 ||
            (reach ? life[i] <= CREST_TEAR || far > reach : far > 5 + (r[i] + r[o]) * 3)) link[i] = -1;
        else if (far > 5) {
          const pull = (far - 5) * (reach ? 20 : 60) * dt;
          vx[i] += (dx / far) * pull;
          vy[i] += (dy / far) * pull;
          vx[o] -= (dx / far) * pull;
          vy[o] -= (dy / far) * pull;
        }
      }
      x[i] += vx[i] * dt;
      y[i] += vy[i] * dt;
      if (y[i] >= floor) {
        this.alive--;
        life[i] = 0;
        continue;
      }
      if (!world) continue;
      // First intersection on this step wins, even at a corner or with overlapping shelves.
      const dx=x[i]-fromX,dy=y[i]-before;
      const left=x[i]<world.wallL+1, wall=left || x[i]>world.wallR-1;
      const edge=left?world.wallL+1:world.wallR-1;
      let first=wall ? Math.max(0,Math.min(1,dx?(edge-fromX)/dx:0)) : Infinity;
      let hit:P|undefined;
      let px = 0;
      for (let k = 0; k < world.platforms.length; k++) {
        const p = world.platforms[k];
        if (p.broken || p.slack) continue;
        const tilt = p.angle ?? 0, spin = p.surfaceSpin ?? 0;
        if (!tilt && !spin && (dy <= 0 || y[i] < p.y || before > p.y + 3)) continue;
        const travel = (p.surfaceVx ?? 0) * dt;
        // Express both ends of the flight in the deck's own coordinates. A rising
        // edge can catch a bead even when the bead itself is moving upwards.
        const start = fromX + travel;
        if (Math.max(start, x[i]) < p.x - 8 || Math.min(start, x[i]) > p.x + p.w + 8) continue;
        let gap = p.y - before, advance = dy;
        if (tilt || spin) {
          const cx = p.x + p.w / 2, h = (p.h ?? 0) / 2;
          const previous = tilt - spin * dt;
          gap = (p.y + h - before) * Math.cos(previous) + (start - cx) * Math.sin(previous) - h;
          advance = gap - ((p.y + h - y[i]) * Math.cos(tilt) + (x[i] - cx) * Math.sin(tilt) - h);
        }
        if (advance <= 0 || gap < -3 || gap > advance) continue;
        const when = Math.max(0, gap / advance);
        if (when >= first) continue;
        const contact = start + (dx - travel) * when;
        const at = sheetOffset(p, contact);
        if (at < -2 || at > p.w + 2) continue;
        hit = p;
        first = when;
        px = contact;
      }
      if(!hit && !wall)continue;
      const radius=r[i], speedX=vx[i], speedY=vy[i], impactY=before+first*dy;
      this.alive--;
      life[i]=0;
      if(!hit) {
        const ink=this.ink[i];
        world.onWall(left?'L':'R',impactY,radius,ink);
        if(radius>3.1 && Math.abs(speedX)>255) {
          const dir=left?1:-1;
          const kick=Math.min(175,Math.abs(speedX)*.27);
          const tip=this.spawn(edge+dir*2,impactY,dir*kick,speedY*.22-120,radius*.48,-1,.86,ink);
          this.spawn(edge+dir,impactY+3,dir*kick*.62,speedY*.24-68,radius*.32,tip,.72,ink);
        }
        continue;
      }
      const angle = hit.angle ?? 0, spin = hit.surfaceSpin ?? 0;
      const sn = Math.sin(angle), cs = Math.cos(angle);
      const py = sheetY(hit, sheetOffset(hit, px));
      const ux = (hit.surfaceVx ?? 0) - spin * (py - hit.y - (hit.h ?? 0) / 2);
      const uy = spin * (px - hit.x - hit.w / 2);
      const normal = (speedY - uy) * cs - (speedX - ux) * sn;
      const tangent = (speedX - ux) * cs + (speedY - uy) * sn;
      const ink=this.ink[i];
      world.onFloor(hit,px,radius,normal,ink);
      if (radius>SPLASHES && normal>230) {
        const n=2+Number(radius>3.6);
        for(let c=0;c<n;c++) {
          const side=c===0?-1:c===1?1:Math.random()-.5;
          const along=tangent*.3+side*(40+Math.random()*70);
          const lift=55+Math.min(70,normal*.11)+Math.random()*60;
          this.spawn(px+sn,py-cs,ux+along*cs+lift*sn,uy+along*sn-lift*cs,radius*.38,-1,.8,ink);
        }
      }
    }
  }

  /** Stretches the strands after Vex, and snaps the ones that are too long. */
  pull(dt: number, bodyX: number, bodyY: number, jelly: JellyBody): number | undefined {
    let tearAt: number | undefined;
    for (let i = 0; i < STRANDS; i++) {
      if (!this.sOn[i]) continue;
      this.sAge[i] += dt;
      if (this.sSnap[i] > 0) {
        this.sSnap[i] += dt / 0.2;
        if (this.sSnap[i] >= 1) {
          this.sOn[i] = 0;
          this.sPlat[i] = null;
        }
        continue;
      }
      const plat = this.sPlat[i];
      const ax = plat ? sheetX(plat, this.sX[i], this.sY[i]) : this.sX[i];
      const ay = plat ? sheetY(plat, this.sX[i], this.sY[i]) : this.sY[i];
      const bx = bodyX + jelly.skinX(this.sSkin[i]);
      const by = bodyY + jelly.skinY(this.sSkin[i]);
      const dx = bx - ax, dy = by - ay, far = Math.hypot(dx, dy);
      const slack = Math.max(0, 1 - far / this.sMax[i]);
      const sag = Math.min(21, Math.abs(dx) * .44) * Math.sqrt(slack);
      // Exact critically damped spring for this step's target.
      const offset = this.sCurve[i] - sag, drive = this.sRate[i] + 20 * offset;
      const decay = Math.exp(-20 * dt);
      this.sCurve[i] = sag + (offset + drive * dt) * decay;
      this.sRate[i] = (this.sRate[i] - 20 * drive * dt) * decay;

      // Project gravity along the local tangent. Viscous drag lets a bead
      // coast through a change in direction and settle in the lowest part.
      const k = this.sBead[i], scale = 1.08 - .24 * k * k;
      const tx = dx * scale, ty = dy * scale + 3 * (1 - 2 * k) * this.sCurve[i];
      const terminal = GRAVITY * ty / (10 * Math.max(36 ** 2, tx * tx + ty * ty));
      const drag = Math.exp(-10 * dt), excess = this.sFlow[i] - terminal;
      const next = k + terminal * dt + excess * (1 - drag) / 10;
      this.sBead[i] = Math.max(.19, Math.min(.81, next));
      this.sFlow[i] = next < .19 || next > .81 ? 0 : terminal + excess * drag;
      if (far < this.sMax[i] && this.sAge[i] < .6 && !plat?.broken) continue;

      this.sSnap[i] = .001;
      if (this.sAudible[i] && far >= this.sMax[i]) tearAt = ax;
      const bead = this.sBead[i], u = alongThread(bead);
      // Use the same inset as the drawn joint so the bead does not jump on release.
      const x = this.sBreakX[i] = ax + (dx - .2 * (bx - bodyX)) * u;
      const y = this.sBreakY[i] = ay + (dy - .2 * (by - bodyY)) * u + 1 - u + this.sCurve[i] * bow(bead);
      const w = this.sW[i], split = w * .55 / Math.max(1, far);
      const kick = Math.min(2.6, 160 / Math.max(1, far));
      const vx = tx * this.sFlow[i] + (plat?.surfaceVx ?? 0) * (1 - u);
      const vy = ty * this.sFlow[i] + this.sRate[i] * bow(bead) - 35;
      const first = this.spawn(x - dx * split, y - dy * split,
        vx - dx * kick * .54, vy - dy * kick * .54, w * .62);
      this.spawn(x + dx * split, y + dy * split,
        vx + dx * kick * .66, vy + dy * kick * .66, w * .5, first);
    }
    return tearAt;
  }

  /** Whether there is anything to draw. */
  get any(): boolean {
    return this.alive > 0 || this.sOn.includes(1);
  }

  /** One bit for every ink that is in the air. */
  get inks(): number {
    let bits = 0;
    if (this.alive) for (let i = 0; i < this.capacity; i++) if (this.life[i] > 0) bits |= 1 << this.ink[i];
    return bits;
  }

  /**
   * Adds every drop, thread and strand to the current path, each `e` wider than it is. `back`: seconds before the
   * latest step that the picture shows. `ink`: only what is made of that. The strands on Vex are his own.
   */
  shapes(ctx: CanvasRenderingContext2D, e: number, back: number, bodyX: number, bodyY: number, jelly: JellyBody | null, ink = -1): void {
    const { x, y, vx, vy, r, life, link, capacity } = this;
    for (let i = 0; i < capacity; i++) {
      if (life[i] <= 0 || (ink >= 0 && this.ink[i] !== ink)) continue;
      const px = x[i] - vx[i] * back;
      const py = y[i] - vy[i] * back;
      const size = r[i] * Math.min(1, life[i] * 5);
      drop(ctx, px, py, size + e, vx[i], vy[i]);
      const o = link[i];
      if (o < 0 || life[o] <= 0 || this.revision[o]!==this.parentRevision[i]) continue;
      const ox = x[o] - vx[o] * back;
      const oy = y[o] - vy[o] * back;
      const far = Math.hypot(ox - px, oy - py);
      if (far < 2) continue;
      const reach = this.reach[i];
      if (reach) {
        // The foot rolls outwards as the tip lifts, stretching the sheet into a curved lip.
        // Narrow the neck as either the extension or the drain time runs out.
        const slack = Math.max(0, Math.min(1 - far / reach, (life[i] + back - CREST_TEAR) / .16));
        const curl = .32 * far * (1 - slack);
        limb(ctx, ox, oy, r[o] * (.83 + .65 * slack) + e, px, py, size * .72 + e,
          size * (1.7 * slack - .24) + e, Math.sign(ox - px) * curl * .45, curl);
        continue;
      }
      // Thick while they are close, a hair just before it breaks.
      const thin = 1 - far / (5 + (r[i] + r[o]) * 3);
      limb(ctx, px, py, size * 0.9 + e, ox, oy, r[o] * 0.9 + e, 0.4 + Math.min(size, r[o]) * Math.max(0, thin) * 1.1 + e);
    }
    if (jelly && ink <= 0) for (let i = 0; i < STRANDS; i++) if (this.sOn[i]) this.drawStrand(ctx, i, e, bodyX, bodyY, jelly);
  }

  /** Painted straight on to the scene, for screens without a graphics card. */
  draw(ctx: CanvasRenderingContext2D, gel: GelPalette, back: number, bodyX: number, bodyY: number, jelly: JellyBody | null): void {
    if (!this.any) return;
    const { x, y, vx, vy, r, life, capacity } = this;
    ctx.save();
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass === 0 ? gel.outline : gel.hi;
      ctx.beginPath();
      this.shapes(ctx, pass === 0 ? DARK : 0, back, bodyX, bodyY, jelly, 0);
      ctx.fill();
    }
    const bits = this.inks;
    for (let ink = 1; ink < INKS.length; ink++) {
      if (!(bits & (1 << ink))) continue;
      ctx.fillStyle = INKS[ink];
      ctx.beginPath();
      this.shapes(ctx, 0, back, bodyX, bodyY, null, ink);
      ctx.fill();
    }
    if (jelly) this.sheen(ctx, gel, bodyX, bodyY, jelly);
    // Shade below and to the right, light above and to the left.
    ctx.fillStyle = gel.mid;
    ctx.beginPath();
    for (let i = 0; i < capacity; i++) {
      if (life[i] <= 0.12 || r[i] < 2 || this.ink[i]) continue;
      const s = r[i];
      const px = x[i] - vx[i] * back + s * 0.26;
      const py = y[i] - vy[i] * back + s * 0.3;
      ctx.moveTo(px + s * 0.62, py);
      ctx.arc(px, py, s * 0.62, 0, TAU);
    }
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    for (let i = 0; i < capacity; i++) {
      if (life[i] <= 0.12 || r[i] < 1.5) continue;
      const s = r[i];
      const px = x[i] - vx[i] * back - s * 0.34;
      const py = y[i] - vy[i] * back - s * 0.36;
      ctx.moveTo(px + s * 0.27, py);
      ctx.arc(px, py, s * 0.27, 0, TAU);
    }
    ctx.fill();
    ctx.restore();
  }

  /** A line of light down the side of every strand that holds. */
  private sheen(ctx: CanvasRenderingContext2D, gel: GelPalette, bodyX: number, bodyY: number, jelly: JellyBody): void {
    ctx.strokeStyle = gel.rim;
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    for (let i = 0; i < STRANDS; i++) {
      if (!this.sOn[i] || this.sSnap[i] > 0) continue;
      const plat = this.sPlat[i];
      const ax = plat ? sheetX(plat, this.sX[i], this.sY[i]) : this.sX[i];
      const ay = (plat ? sheetY(plat, this.sX[i], this.sY[i]) : this.sY[i]) + 1;
      const dx = bodyX + jelly.skinX(this.sSkin[i]) * .8 - ax;
      const dy = bodyY + jelly.skinY(this.sSkin[i]) * .8 - ay;
      const side = this.sW[i] * .26, sag = this.sCurve[i];
      const u = alongThread(.15), v = alongThread(.85);
      ctx.moveTo(ax + dx * u - side, ay + dy * u + sag * bow(.15) - side);
      ctx.quadraticCurveTo(ax + dx * .55 - side, ay + dy * .55 + sag * 1.12 - side,
        ax + dx * v - side, ay + dy * v + sag * bow(.85) - side);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  private drawStrand(ctx: CanvasRenderingContext2D, i: number, e: number, bodyX: number, bodyY: number, jelly: JellyBody): void {
    const plat = this.sPlat[i];
    const ax = plat ? sheetX(plat, this.sX[i], this.sY[i]) : this.sX[i];
    const ay = (plat ? sheetY(plat, this.sX[i], this.sY[i]) : this.sY[i]) + 1;
    const w = this.sW[i];
    const t = this.sSnap[i];
    // The end on the body starts a little inside it, which hides the joint.
    const bx = bodyX + jelly.skinX(this.sSkin[i]) * 0.8;
    const by = bodyY + jelly.skinY(this.sSkin[i]) * 0.8;
    if (t <= 0) {
      const far = Math.hypot(bx - ax, by - ay);
      const thin = Math.max(0.16, 1 - far / this.sMax[i]);
      const sag = this.sCurve[i];
      limb(ctx, ax, ay, w * 1.7 + e, bx, by, w + e, w * thin * 0.85 + e, 0, sag);
      // A bead that slides down the thread.
      const k = this.sBead[i], u = alongThread(k);
      const s = w * (0.45 + thin * 0.3) + e;
      const qx = ax + (bx - ax) * u;
      const qy = ay + (by - ay) * u + sag * bow(k);
      ctx.moveTo(qx + s, qy);
      ctx.arc(qx, qy, s, 0, TAU);
      return;
    }
    // Both tips start where the bead tore. The short half recoils first.
    const u = alongThread(this.sBead[i]);
    const a = Math.max(0, 1 - t / (.42 + .65 * u));
    const b = Math.max(0, 1 - t / (1.07 - .65 * u));
    const x = this.sBreakX[i], y = this.sBreakY[i];
    if (a > 0) limb(ctx, ax, ay, (w * 1.7 + e) * a,
      ax + (x - ax) * a * a, ay + (y - ay) * a * a,
      (w * (.55 + 1.7 * (1 - a)) + e) * a, (w * .32 + e) * a,
      0, this.sCurve[i] * u * u * a * a);
    if (b > 0) limb(ctx, bx, by, (w + e) * b,
      bx + (x - bx) * b * b, by + (y - by) * b * b,
      (w * (.48 + 1.4 * (1 - b)) + e) * b, (w * .32 + e) * b,
      0, this.sCurve[i] * (1 - u) ** 2 * b * b);
  }
}

/** Everything that drips in the shaft. */
export const slime = new SlimeDrops(620);
