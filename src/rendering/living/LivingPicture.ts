import { artUrl } from '../../assets/artFiles';
import { Bit, type Eye, type Picture } from './pictures';
import { BIT_FS, BIT_VS, PANE_VS, paneFs } from './shaders';
import { SHARD, WHOLE, shatter } from './shards';

type Uniforms = Record<string, WebGLUniformLocation | null>;
interface Program { id: WebGLProgram; at: Uniforms }
interface Plate { base: WebGLTexture; life: WebGLTexture; more: WebGLTexture | null; w: number; h: number }

/** More pixels than this cost more than they show in a painting. */
const MOST_PIXELS = 2.6e6;
/** Milliseconds for a picture, on average, before the resolution goes down a step. */
const TOO_SLOW = 22;
/** Paintings kept on the graphics chip, so going back to one costs nothing. */
const KEPT = 2;
const BIT = 20;

export interface Showing {
  /** 0 is sharp. Every whole step halves the detail. */
  blur?: number;
  dim?: number;
}

/** A little of the painting is kept outside the frame, for the sway. */
const KEEP = 0.965;

/** From the frame (0-1) to the painting (0-1): scale and start. Shapes are width through height. */
export function lay(picture: number, screen: number, focus: readonly [number, number]): [number, number, number, number] {
  const sx = Math.min(1, screen / picture) * KEEP;
  const sy = Math.min(1, picture / screen) * KEEP;
  const edge = (1 - KEEP) / 2;
  const place = (f: number, s: number) => Math.max(edge, Math.min(1 - edge - s, f - s / 2));
  return [sx, sy, place(focus[0], sx), place(focus[1], sy)];
}

/** Where a film camera stands: the point it looks at, in shares of the painting, and how close it is. 1 is the whole height. */
export interface Camera { x: number; y: number; zoom: number }

function aim(picture: number, screen: number, c: Camera): [number, number, number, number] {
  const sx = (Math.min(1, screen / picture) * KEEP) / c.zoom;
  const sy = (Math.min(1, picture / screen) * KEEP) / c.zoom;
  const edge = (1 - KEEP) / 2;
  const place = (f: number, s: number) => Math.max(edge, Math.min(1 - edge - s, f - s / 2));
  return [sx, sy, place(c.x, sx), place(c.y, sy)];
}

/** What is being put into a room right now: which part, where it hangs, and how much of it is built. */
export interface Coming { part: number; x: number; y: number; built: number }

/**
 * Lets a painting live: depth when the camera sways, jelly that wobbles, eyes that blink and follow, fire, saws,
 * wet floors, sparks and steam. One canvas and one context for the whole game, lent to whoever shows a painting.
 */
export class LivingPicture {
  private static one: LivingPicture | null | undefined;

  /** Null where the graphics chip cannot do it. The still picture is there in any case. */
  static get(): LivingPicture | null {
    if (LivingPicture.one !== undefined) return LivingPicture.one;
    const canvas = document.createElement('canvas');
    canvas.className = 'living';
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true });
    try {
      LivingPicture.one = gl ? new LivingPicture(canvas, gl) : null;
    } catch (e) {
      console.warn('Still pictures only:', e);
      LivingPicture.one = null;
    }
    return LivingPicture.one;
  }

  /** On for whatever is there, 0 to 1. Number 0 is the room itself. */
  readonly on = new Float32Array([1, 0, 0, 0, 0, 0, 0]);
  readonly coming: Coming[] = [];
  /** Set by the film, which has a camera of its own. */
  camera: Camera | null = null;
  /** Holds everybody's eyes this far shut. */
  asleep = 0;
  /** How many paintings may wait on the graphics chip. */
  keep = KEPT;

  private programs = new Map<string, Program>();
  private plates = new Map<string, Promise<Plate>>();
  private bits: Program;
  private pane: WebGLVertexArrayObject;
  private paneBuffer: WebGLBuffer;
  private corners = 6;
  private air: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; n: number };
  private picture: Picture | null = null;
  private plate: Plate | null = null;
  private host: HTMLElement | null = null;
  private blur = 0;
  private dim = 1;
  private t = 40;
  /** 1 until the phone turns out to be slow. */
  private quality = 1;
  private w = 0;
  private h = 0;
  private slow = { frames: 0, ms: 0 };
  private pan = [0, 0];
  private hand = [0, 0];
  private idle = 9;
  private gaze = [0, 0];
  private glance = { x: 0, y: 0, next: 0 };
  private lids = [{ shut: 0, next: 1.2, t: 9, again: false }, { shut: 0, next: 2.1, t: 9, again: false }];
  private kick = 0;
  /** `open` is how far the cracks have come, `loose` the seconds since the pieces came off. Below 0 they still hang there. */
  private broken = { on: false, open: 0, loose: -1, x: 0, y: 0 };
  private blood: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; n: number } | null = null;
  private lamps = [0, 1].map(() => ({ x: 0, y: 0, size: 1, power: 0, decay: 4, tint: [1, 1, 1] as readonly number[] }));
  private lampAt = new Float32Array(8);
  private lampTint = new Float32Array(6);
  private lid = new Float32Array(18);
  private come = new Float32Array(12);

  private constructor(readonly canvas: HTMLCanvasElement, private gl: WebGL2RenderingContext) {
    this.bits = this.program(BIT_VS, BIT_FS);
    this.pane = gl.createVertexArray()!;
    this.paneBuffer = gl.createBuffer()!;
    gl.bindVertexArray(this.pane);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.paneBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, WHOLE, gl.STATIC_DRAW);
    [[2, 0], [4, 8], [1, 24]].forEach(([n, from], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, SHARD * 4, from);
    });
    this.air = this.cloud();
    // The still picture underneath takes over, and the next one to ask gets a new canvas.
    canvas.addEventListener('webglcontextlost', () => {
      LivingPicture.one = undefined;
      this.hide();
    });
  }

  /** Room for small things, all drawn in one go. */
  private cloud(): { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; n: number } {
    const { gl } = this;
    const vao = gl.createVertexArray()!;
    const buffer = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, BIT * 4, i * 16);
      gl.vertexAttribDivisor(i + 1, 1);
    }
    return { vao, buffer, n: 0 };
  }

  get shown(): Picture | null {
    return this.plate ? this.picture : null;
  }

  /** Puts the canvas into `host`, on top of the still picture that should already be there. True once it lives. */
  async show(picture: Picture, host: HTMLElement, o: Showing = {}): Promise<boolean> {
    this.picture = picture;
    this.plate = null;
    this.host = host;
    this.blur = o.blur ?? 0;
    this.dim = o.dim ?? 1;
    this.broken = { on: false, open: 0, loose: -1, x: 0, y: 0 };
    this.kick = 0;
    for (const l of this.lamps) l.power = 0;
    this.canvas.classList.remove('is-on');
    host.append(this.canvas);
    const plate = await this.fetch(picture).catch(() => null);
    if (!plate || this.picture !== picture || this.host !== host) return false;
    this.wind(picture);
    this.whole();
    this.plate = plate;
    this.w = 0;
    this.slow = { frames: 0, ms: 0 };
    this.draw(0);
    this.canvas.classList.add('is-on');
    return true;
  }

  hide(host?: HTMLElement): void {
    if (host && host !== this.host) return;
    this.picture = null;
    this.plate = null;
    this.host = null;
    this.canvas.remove();
  }

  /** Fetches a painting ahead of time, and makes the program that draws it. */
  warm(picture: Picture): void {
    this.pick(picture);
    void this.fetch(picture).catch(() => {});
  }

  /** Where a finger or a stick points, -1 to 1 from the middle. */
  point(x: number, y: number): void {
    this.hand[0] = Math.max(-1, Math.min(1, x));
    this.hand[1] = Math.max(-1, Math.min(1, y));
    this.idle = 0;
  }

  /** Makes everything soft shake. */
  shake(power: number): void {
    this.kick = Math.max(this.kick, power);
  }

  /** A flash that lights up what is around it. Places are shares of the painting. */
  flash(x: number, y: number, size: number, power: number, tint: readonly number[], decay = 5): void {
    const l = this.lamps[0].power <= this.lamps[1].power ? this.lamps[0] : this.lamps[1];
    Object.assign(l, { x, y, size, power, tint, decay });
  }

  /** The glass in front of the painting cracks from a point, -1 to 1 from the middle. */
  crack(x: number, y: number): void {
    const { gl } = this;
    this.broken = { on: true, open: 0, loose: -1, x, y };
    const pieces = shatter(x, y, this.shape);
    this.corners = pieces.length / SHARD;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.paneBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, pieces, gl.STATIC_DRAW);
    const [px, py] = this.fromScreen(x / 2 + 0.5, y / 2 + 0.5);
    this.flash(px, py, 0.7, 1.6, [0.7, 1, 0.9], 7);
    this.shake(1);
  }

  /** And falls out of its frame, with slime from whoever sat behind it. */
  burst(): void {
    if (this.broken.loose >= 0) return;
    this.broken.loose = 0;
    const { gl, broken } = this;
    const x = broken.x / 2 + 0.5;
    const y = broken.y / 2 + 0.5;
    const all: number[] = [];
    for (let i = 0; i < 130; i++) {
      const a = Math.random() * Math.PI * 2;
      const glass = i % 3 === 0;
      const size = glass ? 0.003 + Math.random() * 0.004 : 0.006 + Math.random() ** 4 * 0.034;
      // The small ones fly the farthest.
      const speed = (0.2 + Math.random() * 1.3) * (glass ? 1.3 : 1.25 - size * 18);
      const out = Math.random() * 0.09;
      const tint = glass ? [0.8, 1, 0.95, 0.9] : [0.06 + Math.random() * 0.1, 0.66 + Math.random() * 0.3, 0.42, 1];
      all.push(x + (Math.cos(a) * out) / this.shape, y + Math.sin(a) * out, 0.03, 0.03, Math.cos(a) * speed, Math.sin(a) * speed - 0.35, 2.4, 0);
      all.push(1.75, size, glass ? Bit.Glow : Bit.Drop, 0, ...tint, 0, Math.random(), Math.random(), Math.random());
    }
    this.blood ??= this.cloud();
    this.blood.n = all.length / BIT;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.blood.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all), gl.STATIC_DRAW);
  }

  private get shape(): number {
    return this.w / Math.max(1, this.h);
  }

  private whole(): void {
    const { gl } = this;
    this.corners = 6;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.paneBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, WHOLE, gl.STATIC_DRAW);
  }

  draw(dt: number): void {
    const { gl, picture, plate, canvas } = this;
    if (!picture || !plate || !this.resize()) return;
    this.step(dt, picture);
    const aspect = plate.w / plate.h;
    const fit = this.fit(aspect, picture);
    const p = this.pick(picture);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(p.id);
    this.bind(0, plate.base, p.at.uBase);
    this.bind(1, plate.life, p.at.uLife);
    const { broken, lamps } = this;
    gl.uniform4f(p.at.uBreak, Math.max(0, broken.loose), broken.x, broken.y, broken.on ? Math.max(0.01, broken.open) : 0);
    gl.uniform1f(p.at.uShape, this.shape);
    gl.uniform4f(p.at.uFit, fit[0], fit[1], fit[2], fit[3]);
    gl.uniform2f(p.at.uPan, this.pan[0], this.pan[1]);
    gl.uniform1f(p.at.uTime, this.t);
    gl.uniform1f(p.at.uAspect, aspect);
    gl.uniform4f(p.at.uSoft, 1, this.kick, picture.rise ?? 0, picture.wet ?? (picture.boxes ? 1 : 0));
    gl.uniform4f(p.at.uFog, ...picture.fog);
    gl.uniform4f(p.at.uTone, this.blur, this.dim, picture.glow, picture.flicker);
    lamps.forEach((l, i) => {
      this.lampAt.set([l.x, l.y, l.size, l.power], i * 4);
      this.lampTint.set(l.tint, i * 3);
    });
    gl.uniform4fv(p.at.uLamp, this.lampAt);
    gl.uniform3fv(p.at.uLampTint, this.lampTint);
    if (picture.eyes) {
      picture.eyes.forEach((e, i) => this.lid.set([Math.max(this.asleep, this.lids[e[7]].shut), this.gaze[0], this.gaze[1]], i * 3));
      gl.uniform3fv(p.at.uLid, this.lid.subarray(0, picture.eyes.length * 3));
    }
    if (picture.boxes) {
      if (plate.more) this.bind(2, plate.more, p.at.uMore);
      gl.uniform1fv(p.at.uOn, this.on);
      this.come.fill(0);
      this.coming.slice(0, 3).forEach((c, i) => this.come.set([c.part, c.x, c.y, c.built], i * 4));
      gl.uniform4fv(p.at.uCome, this.come);
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.pane);
    gl.drawArrays(gl.TRIANGLES, 0, this.corners);

    if (broken.loose >= 0) {
      if (this.blood && broken.loose < 1.1) this.scatter(this.blood, broken.loose, this.shape, [1, 1, 0, 0]);
    } else if (this.air.n && this.blur < 2.5) this.scatter(this.air, this.t, aspect, fit);
  }

  private fit(aspect: number, picture: Picture): [number, number, number, number] {
    return this.camera ? aim(aspect, this.shape, this.camera) : lay(aspect, this.shape, picture.focus);
  }

  private scatter(cloud: { vao: WebGLVertexArrayObject; n: number }, time: number, aspect: number, fit: readonly number[]): void {
    const { gl, bits: b } = this;
    gl.useProgram(b.id);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform4f(b.at.uFit, fit[0], fit[1], fit[2], fit[3]);
    gl.uniform2f(b.at.uPan, this.pan[0], this.pan[1]);
    gl.uniform1f(b.at.uTime, time);
    gl.uniform1f(b.at.uAspect, aspect);
    gl.uniform1f(b.at.uShow, this.dim);
    gl.uniform1fv(b.at.uOn, this.on);
    gl.bindVertexArray(cloud.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cloud.n);
  }

  private step(dt: number, picture: Picture): void {
    const { broken } = this;
    this.idle += dt;
    this.kick *= Math.exp(-dt * 3.4);
    if (broken.on) {
      broken.open += (1 - broken.open) * (1 - Math.exp(-dt * 34));
      if (broken.loose >= 0) broken.loose += dt;
    }
    // Everything holds its breath once the glass has cracked.
    this.t += broken.on ? dt * 0.12 : dt;
    for (const l of this.lamps) l.power *= Math.exp(-dt * l.decay);
    const near = 1 - Math.exp(-dt * 3);
    const held = Math.exp(-Math.max(0, this.idle - 2) * 0.8);
    const { t, hand, pan, gaze, glance } = this;
    pan[0] += (Math.sin(t * 0.27) * 0.55 + hand[0] * held * 0.9 - pan[0]) * near;
    pan[1] += (Math.cos(t * 0.21) * 0.4 + hand[1] * held * 0.7 - pan[1]) * near;
    if (!picture.eyes) return;
    glance.next -= dt;
    if (glance.next <= 0) {
      const rest = Math.random() < 0.45;
      Object.assign(glance, { x: rest ? 0 : Math.random() * 1.6 - 0.8, y: rest ? 0 : Math.random() - 0.5, next: 0.7 + Math.random() * 2.4 });
    }
    const quick = 1 - Math.exp(-dt * 16);
    gaze[0] += ((this.idle < 2.5 ? hand[0] : glance.x) - gaze[0]) * quick;
    gaze[1] += ((this.idle < 2.5 ? hand[1] : glance.y) - gaze[1]) * quick;
    for (const l of this.lids) {
      l.next -= dt;
      l.t += dt;
      if (l.next <= 0) {
        l.t = 0;
        l.again = !l.again && Math.random() < 0.25;
        l.next = l.again ? 0.24 : 1.5 + Math.random() * 3.6;
      }
      l.shut = l.t < 0.055 ? l.t / 0.055 : l.t < 0.085 ? 1 : Math.max(0, 1 - (l.t - 0.085) / 0.1);
    }
  }

  /** The canvas follows its host. A phone that cannot keep up gets fewer pixels, not fewer pictures. */
  private resize(): boolean {
    const { host, canvas } = this;
    if (!host) return false;
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return false;
    if (w === this.w && h === this.h) return true;
    this.w = w;
    this.h = h;
    const density = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MOST_PIXELS / (w * h))) * this.quality * (this.blur > 1 ? 0.5 : 1);
    canvas.width = Math.max(2, Math.round(w * density));
    canvas.height = Math.max(2, Math.round(h * density));
    return true;
  }

  /** Called with how long the last picture took, by whoever runs the clock. */
  keepUp(ms: number): void {
    const { slow } = this;
    if (!this.plate || ++slow.frames <= 8 || ms > 250) return;
    slow.ms += ms;
    if (slow.frames < 32) return;
    if (slow.ms / 24 > TOO_SLOW && this.quality > 0.4) {
      this.quality *= 0.78;
      this.w = 0;
    }
    slow.frames = 8;
    slow.ms = 0;
  }

  /** Where a point of the painting is on the screen, both 0 to 1. */
  toScreen(x: number, y: number): [number, number] {
    const { plate, picture } = this;
    if (!plate || !picture || !this.h) return [0.5, 0.5];
    const f = this.fit(plate.w / plate.h, picture);
    return [(x - f[2]) / f[0], (y - f[3]) / f[1]];
  }

  /** And the other way round. */
  fromScreen(x: number, y: number): [number, number] {
    const { plate, picture } = this;
    if (!plate || !picture || !this.h) return [0.5, 0.5];
    const f = this.fit(plate.w / plate.h, picture);
    return [f[2] + x * f[0], f[3] + y * f[1]];
  }

  private pick(p: Picture): Program {
    const { gl } = this;
    const key = `${p.eyes ? `#define EYES ${p.eyes.length}\n` : ''}${p.saws ? `#define SAWS ${p.saws.length}\n` : ''}${p.boxes ? '#define MORE\n' : ''}`;
    let made = this.programs.get(key);
    if (!made) this.programs.set(key, (made = this.program(PANE_VS, paneFs(key))));
    gl.useProgram(made.id);
    if (p.eyes) {
      gl.uniform4fv(made.at.uEye, p.eyes.flatMap((e: Eye) => e.slice(0, 4)));
      gl.uniform3fv(made.at.uSkin, p.eyes.flatMap((e: Eye) => e.slice(4, 7)));
    }
    if (p.saws) gl.uniform4fv(made.at.uSaw, p.saws.flat());
    if (p.boxes) gl.uniform4fv(made.at.uBox, [0, 0, 1, 1, ...p.boxes.flat()]);
    return made;
  }

  /** Every spray becomes a fixed set of grains. The shader works out where each one is. */
  private wind(p: Picture): void {
    const { gl } = this;
    const all: number[] = [];
    for (const s of p.sprays) {
      for (let i = 0; i < s.n; i++) {
        all.push(...s.at, ...s.way, s.life, s.size, s.kind, s.part ?? 0, ...s.tint, Math.random(), Math.random(), Math.random(), Math.random());
      }
    }
    this.air.n = all.length / BIT;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.air.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all), gl.STATIC_DRAW);
  }

  private fetch(p: Picture): Promise<Plate> {
    const have = this.plates.get(p.id);
    if (have) {
      this.plates.delete(p.id);
      this.plates.set(p.id, have);
      return have;
    }
    const wanted = this.load(p);
    this.plates.set(p.id, wanted);
    wanted.catch(() => this.plates.delete(p.id));
    for (const [id, old] of this.plates) {
      if (this.plates.size <= this.keep) break;
      if (id === this.picture?.id || id === p.id) continue;
      this.plates.delete(id);
      void old.then((x) => [x.base, x.life, x.more].forEach((t) => t && this.gl.deleteTexture(t)), () => {});
    }
    return wanted;
  }

  private async load(p: Picture): Promise<Plate> {
    const bitmap = async (id: string, premultiplyAlpha: PremultiplyAlpha) => {
      const answer = await fetch(artUrl(id));
      if (!answer.ok) throw new Error(`${id}: ${answer.status}`);
      return createImageBitmap(await answer.blob(), { premultiplyAlpha, colorSpaceConversion: 'none' });
    };
    const [base, life, more] = await Promise.all([bitmap(p.id, 'none'), bitmap(`${p.id}-life`, 'none'), p.boxes ? bitmap(`${p.id}-more`, 'premultiply') : null]);
    const plate = { base: this.texture(base, true), life: this.texture(life, false), more: more && this.texture(more, true), w: base.width, h: base.height };
    base.close();
    life.close();
    more?.close();
    return plate;
  }

  private texture(from: ImageBitmap, mips: boolean): WebGLTexture {
    const { gl } = this;
    const tex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, from);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  private bind(unit: number, tex: WebGLTexture, at: WebGLUniformLocation | null): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(at, unit);
  }

  private program(vs: string, fs: string): Program {
    const { gl } = this;
    const id = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(id, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) {
      const logs = gl.getAttachedShaders(id)?.map((s) => gl.getShaderInfoLog(s)).join('\n');
      throw new Error(`${gl.getProgramInfoLog(id)}\n${logs}`);
    }
    const at: Uniforms = {};
    for (let i = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const { name } = gl.getActiveUniform(id, i)!;
      at[name.replace('[0]', '')] = gl.getUniformLocation(id, name);
    }
    return { id, at };
  }
}
