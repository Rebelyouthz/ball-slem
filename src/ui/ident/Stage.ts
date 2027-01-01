import type { Pose } from './Act';
import { DOWN_FS, LENS_FS, LOGO_FS, LOGO_VS, ROOM_FS, SCREEN_VS, SLIME_FS, SPECK_FS, SPECK_VS, SPRITE_FS, SPRITE_VS, UP_FS, SHARDS } from './shaders';

/** Everything the picture depends on at one moment. Lengths are CSS pixels, y is down. */
export interface Look {
  time: number;
  /** Seconds since the logo hit. Negative before. */
  since: number;
  box: { x: number; y: number; w: number; h: number };
  floor: number;
  scale: number;
  tilt: readonly [number, number];
  shift: readonly [number, number];
  /** How far out from the middle the burning line has drawn the edges. */
  trace: number;
  /** Where the enamel has risen to, as a share of the height from the top. */
  fill: number;
  pulse: number;
  /** Light on the metal, 0 to 1. */
  lit: number;
  /** Where the tall lamp stands, -1.5 to 1.5. */
  lamp: number;
  glow: number;
  flash: number;
  ring: number;
  fringe: number;
  fade: number;
  sag: Float32Array;
  /** x, y, age, strength for every ring on the wet floor. */
  rings: Float32Array;
  /** Where the slime begins and ends, or null before it comes. */
  slime: { front: number; back: number; surge: number; covered: boolean; /** How full of air it is, and how far it has burst. */ swell: number; tear: number } | null;
  /** How much of the logo has come together out of its pieces, how much lightning there is, and how far the light reaches. */
  join: number;
  volt: number;
  shaft: number;
  /** Corners of the logo, of Vex and of his mirror image: x, y and depth for each. */
  at: Float32Array;
  vex: Float32Array;
  wet: Float32Array;
  act: Pose;
  /** How far the green has come from where it was hit. */
  goo: number;
  /** Cosines of how far it has turned and tipped, for the mirror image in the floor. */
  spin: number;
  fold: number;
  /** x, y, size and tail of what sticks to the glass. */
  blobs: Float32Array;
}

/** x, y, size, angle | red, green, blue, strength | kind, stretch */
export const SPECK = 10;
export const SPECKS = 560;
/** Room around the game's name in its texture, so that the slime can swell around it. */
export const MARGIN = 0.12;

/** The drips in the painting: middle, half width, where they start and where they end, in shares of the logo. */
export const DRIPS: readonly (readonly [number, number, number, number])[] = [
  [0.201, 0.024, 0.795, 0.957], [0.263, 0.0145, 0.79, 0.941], [0.301, 0.0085, 0.79, 0.889], [0.147, 0.007, 0.785, 0.855],
  [0.716, 0.0105, 0.785, 0.889], [0.8, 0.0235, 0.795, 0.964], [0.8515, 0.0105, 0.785, 0.867], [0.2325, 0.0145, 0.26, 0.406],
  [0.159, 0.0085, 0.21, 0.299], [0.297, 0.007, 0.285, 0.363], [0.767, 0.0125, 0.255, 0.421], [0.842, 0.0095, 0.215, 0.331],
  [0.133, 0.0105, 0.525, 0.63], [0.8625, 0.0105, 0.53, 0.624],
];

type Uniforms = Record<string, WebGLUniformLocation | null>;
interface Program { id: WebGLProgram; at: Uniforms }
interface Target { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number }

const LEVELS = 4;

/** Draws the intro. Knows nothing about when things happen, only what they look like. */
export class Stage {
  private room: Program;
  private logo: Program;
  private speck: Program;
  private down: Program;
  private up: Program;
  private lens: Program;
  private slime: Program;
  private sprite: Program;
  private vex: WebGLTexture;
  private word: WebGLTexture | null = null;
  /** The same, soft and swollen, for the shape it has under the slime. */
  private puff: WebGLTexture | null = null;
  /** Where the game's name is to stand, in CSS pixels, and how far it has come out: the shape, and then the paint. */
  name = { x: 0, y: 0, w: 0, h: 0, up: 0, on: 0 };
  private empty: WebGLVertexArrayObject;
  private speckVao: WebGLVertexArrayObject;
  private speckBuffer: WebGLBuffer;
  private painting: WebGLTexture;
  private relief: WebGLTexture;
  private hasRelief: boolean;
  private scene: Target | null = null;
  private blooms: Target[] = [];
  private drips = new Float32Array(DRIPS.flat());
  private w = 1;
  private h = 1;

  private constructor(private gl: WebGL2RenderingContext, private canvas: HTMLCanvasElement, painting: TexImageSource, relief: TexImageSource | null) {
    this.room = this.program(SCREEN_VS, ROOM_FS);
    this.logo = this.program(LOGO_VS, LOGO_FS);
    this.speck = this.program(SPECK_VS, SPECK_FS);
    this.down = this.program(SCREEN_VS, DOWN_FS);
    this.up = this.program(SCREEN_VS, UP_FS);
    this.lens = this.program(SCREEN_VS, LENS_FS);
    this.slime = this.program(SCREEN_VS, SLIME_FS);
    this.sprite = this.program(SPRITE_VS, SPRITE_FS);
    this.empty = gl.createVertexArray()!;
    this.speckVao = gl.createVertexArray()!;
    this.speckBuffer = gl.createBuffer()!;
    gl.bindVertexArray(this.speckVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.speckBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, SPECK * SPECKS * 4, gl.DYNAMIC_DRAW);
    [[4, 0], [4, 16], [2, 32]].forEach(([n, from], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, SPECK * 4, from);
      gl.vertexAttribDivisor(i, 1);
    });
    this.painting = this.texture(painting, true);
    this.vex = this.texture(new ImageData(1, 1), true);
    this.hasRelief = !!relief;
    this.relief = this.texture(relief ?? new ImageData(new Uint8ClampedArray([128, 128, 115, 255]), 1, 1), false);
  }

  /** Null where the graphics chip cannot do it. Then the plain picture is shown instead. */
  static make(canvas: HTMLCanvasElement, painting: TexImageSource, relief: TexImageSource | null): Stage | null {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    try {
      return new Stage(gl, canvas, painting, relief);
    } catch (e) {
      console.warn('Intro without light:', e);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return null;
    }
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

  private texture(from: TexImageSource, premultiply: boolean): WebGLTexture {
    const { gl } = this;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, from);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameteri(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return tex;
  }

  /** Vex, as he looks right now. */
  dress(picture: HTMLCanvasElement): void {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.vex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }

  /** The name of the game, with some air around it. */
  title(picture: HTMLImageElement): void {
    const c = document.createElement('canvas');
    const { naturalWidth: w, naturalHeight: h } = picture;
    c.width = Math.round(w * (1 + MARGIN * 2));
    c.height = Math.round(h * (1 + MARGIN * 2));
    c.getContext('2d')!.drawImage(picture, w * MARGIN, h * MARGIN);
    this.word = this.texture(c, true);
    // Small and up again, twice over, is as soft as a blur and works everywhere.
    const soft = document.createElement('canvas');
    soft.width = 420;
    soft.height = Math.round((420 * c.height) / c.width);
    const g = soft.getContext('2d')!;
    g.globalCompositeOperation = 'lighter';
    g.imageSmoothingQuality = 'high';
    for (const [across, much] of [[26, 0.45], [60, 0.35], [130, 0.2]]) {
      let from = c;
      for (const w2 of [360, 180, across]) {
        const to = document.createElement('canvas');
        to.width = w2;
        to.height = Math.max(2, Math.round((w2 * c.height) / c.width));
        const t = to.getContext('2d')!;
        t.imageSmoothingQuality = 'high';
        t.drawImage(from, 0, 0, to.width, to.height);
        from = to;
      }
      g.globalAlpha = much;
      g.drawImage(from, 0, 0, soft.width, soft.height);
    }
    this.puff = this.texture(soft, true);
  }

  private target(w: number, h: number): Target {
    const { gl } = this;
    // Light brighter than white has to survive until the lens has seen it.
    const deep = !!(gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'));
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, deep ? gl.RGBA16F : gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h };
  }

  /** `density` is canvas pixels per CSS pixel. */
  resize(w: number, h: number, density: number): void {
    const { gl, canvas } = this;
    this.w = w;
    this.h = h;
    const cw = Math.max(1, Math.round(w * density));
    const ch = Math.max(1, Math.round(h * density));
    if (this.scene && canvas.width === cw && canvas.height === ch) return;
    canvas.width = cw;
    canvas.height = ch;
    for (const t of [this.scene, ...this.blooms]) {
      if (!t) continue;
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    }
    this.scene = this.target(cw, ch);
    this.blooms = Array.from({ length: LEVELS }, (_, i) => this.target(Math.max(2, cw >> (i + 2)), Math.max(2, ch >> (i + 2))));
  }

  private use(p: Program, to: Target | null): Uniforms {
    const { gl, canvas } = this;
    gl.useProgram(p.id);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fbo ?? null);
    gl.viewport(0, 0, to?.w ?? canvas.width, to?.h ?? canvas.height);
    return p.at;
  }

  private bind(unit: number, tex: WebGLTexture, at: WebGLUniformLocation | null): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(at, unit);
  }

  draw(look: Look, specks: Float32Array, count: number): void {
    const { gl, scene } = this;
    if (!scene || gl.isContextLost()) return;
    const { box, slime } = look;
    const gone = slime?.covered ?? false;
    gl.bindVertexArray(this.empty);
    if (!gone) {
      gl.disable(gl.BLEND);
      let at = this.use(this.room, scene);
      this.bind(0, this.painting, at.uLogo);
      gl.uniform2f(at.uRes, this.w, this.h);
      gl.uniform4f(at.uBox, box.x + look.shift[0], box.y + look.shift[1], box.w, box.h);
      gl.uniform1f(at.uFloor, look.floor);
      gl.uniform1f(at.uScale, look.scale);
      gl.uniform1f(at.uTime, look.time);
      gl.uniform1f(at.uGlow, look.glow);
      gl.uniform1f(at.uLit, look.lit);
      gl.uniform1f(at.uFlash, look.flash);
      gl.uniform4fv(at.uRings, look.rings);
      gl.uniform1f(at.uVolt, look.volt);
      gl.uniform1f(at.uGreen, Math.min(1, look.goo));
      gl.uniform2f(at.uTurn, Math.abs(look.spin) < 0.03 ? 0.03 : look.spin, look.fold);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const { act } = look;
      if (act.seen && !act.stuck) this.vexed(look, look.wet, 1);
      if (act.seen && act.stuck && look.spin < 0) this.vexed(look, look.vex, 0);
      at = this.use(this.logo, scene);
      this.bind(0, this.painting, at.uLogo);
      this.bind(1, this.relief, at.uMap);
      gl.uniform3fv(at.uAt, look.at);
      gl.uniform2f(at.uTilt, look.tilt[0], look.tilt[1]);
      gl.uniform1f(at.uTime, look.time);
      gl.uniform1f(at.uSince, look.since);
      gl.uniform1f(at.uTrace, look.trace);
      gl.uniform1f(at.uFill, look.fill);
      gl.uniform1f(at.uPulse, look.pulse);
      gl.uniform1f(at.uLit, look.lit);
      gl.uniform1f(at.uLamp, look.lamp);
      gl.uniform1f(at.uRelief, this.hasRelief ? 1 : 0);
      gl.uniform1f(at.uGoo, look.goo);
      gl.uniform1f(at.uBehind, look.spin < 0 ? 1 : 0);
      gl.uniform4fv(at.uDrips, this.drips);
      gl.uniform1fv(at.uSag, look.sag);
      gl.uniform1f(at.uJoin, look.join);
      gl.uniform1f(at.uVolt, look.volt);
      gl.uniform1f(at.uAspect, box.h / box.w);
      gl.drawArrays(gl.TRIANGLES, 0, SHARDS.across * SHARDS.down * 6);
      if (act.seen && !(act.stuck && look.spin < 0)) this.vexed(look, look.vex, 0);

      if (count > 0) {
        at = this.use(this.speck, scene);
        gl.bindVertexArray(this.speckVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.speckBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, specks, 0, count * SPECK);
        gl.uniform2f(at.uRes, this.w, this.h);
        gl.uniform1f(at.uLamp, look.lamp);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        gl.bindVertexArray(this.empty);
      }
      this.bloom(scene);
    }
    gl.disable(gl.BLEND);
    const thick = slime || look.goo > 0;
    const at = this.use(thick ? this.slime : this.lens, null);
    this.bind(0, scene.tex, at.uScene);
    this.bind(1, this.blooms[0].tex, at.uBloom);
    gl.uniform2f(at.uRes, this.w, this.h);
    gl.uniform2f(at.uHit, box.x + box.w / 2, this.h - box.y - box.h * 0.5);
    gl.uniform1f(at.uRing, Math.max(0, look.ring));
    gl.uniform1f(at.uFringe, look.fringe);
    gl.uniform1f(at.uTime, look.time);
    gl.uniform1f(at.uFade, look.fade);
    gl.uniform1f(at.uUnit, box.w);
    gl.uniform1f(at.uShaft, look.shaft);
    if (thick) {
      gl.uniform1f(at.uSwell, slime?.swell ?? 0);
      gl.uniform1f(at.uTear, slime?.tear ?? 0);
      const { name, word } = this;
      gl.uniform1f(at.uFront, slime?.front ?? this.h * 9);
      gl.uniform1f(at.uBack, slime?.back ?? this.h * 9);
      gl.uniform1f(at.uSurge, slime?.surge ?? 0);
      gl.uniform1f(at.uCovered, gone ? 1 : 0);
      gl.uniform4fv(at.uBlobs, look.blobs);
      this.bind(2, word ?? this.vex, at.uWord);
      this.bind(3, this.puff ?? this.vex, at.uPuff);
      gl.uniform4f(at.uWordBox, name.x - name.w * MARGIN, name.y - name.h * MARGIN, Math.max(1, name.w * (1 + MARGIN * 2)), Math.max(1, name.h * (1 + MARGIN * 2)));
      gl.uniform2f(at.uWordUp, word && gone ? name.up : 0, word && gone ? name.on : 0);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private vexed(look: Look, corners: Float32Array, wet: number): void {
    const { gl } = this;
    const at = this.use(this.sprite, this.scene);
    this.bind(0, this.vex, at.uPic);
    gl.uniform3fv(at.uAt, corners);
    gl.uniform1f(at.uWet, wet);
    gl.uniform1f(at.uTime, look.time);
    gl.uniform1f(at.uFlash, look.flash);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** Bright things glow: down through smaller and smaller pictures, and softly up again. */
  private bloom(scene: Target): void {
    const { gl, blooms } = this;
    gl.disable(gl.BLEND);
    let at = this.use(this.down, blooms[0]);
    blooms.forEach((to, i) => {
      const from = i ? blooms[i - 1] : scene;
      this.use(this.down, to);
      this.bind(0, from.tex, at.uTex);
      gl.uniform2f(at.uTexel, 1 / from.w, 1 / from.h);
      gl.uniform1f(at.uKnee, i ? 0 : 0.62);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    at = this.use(this.up, blooms[0]);
    for (let i = LEVELS - 1; i > 0; i--) {
      this.use(this.up, blooms[i - 1]);
      this.bind(0, blooms[i].tex, at.uTex);
      gl.uniform2f(at.uTexel, 1 / blooms[i].w, 1 / blooms[i].h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  /** Gives the memory back right away, because the game is waiting for it. */
  dispose(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
