/**
 * Some graphics cards make black out of a light that every other one can draw, and nobody can know that beforehand.
 * So a few points around Vex are looked at while he shoots. If they were lit before and are pitch black now, the
 * picture is made in a safer way from then on, and that is remembered.
 */
export const SAFER = { lamps: 0, simple: 1, plain: 2, slow: 3 } as const;
const KEY = 'abyssal_light';
/** Offsets from Vex in world units. All of them well inside the light of a shot, none of them on him. */
const POINTS: readonly (readonly [number, number])[] = [[-105, -60], [105, -60], [-150, 25], [150, 25], [-70, -140], [70, -140], [-85, 95], [85, 95]];
/** Frames between two looks, and how many in a row have to be black. */
const EVERY = 5;
const SURE = 3;
/** The same for whoever never stops shooting, so that nobody knows how it should have looked. */
const BLIND = 9;

export function savedLevel(): number {
  try {
    // For whoever helps somebody from afar: the way it is drawn can be asked for in the address.
    const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search ?? '').get('ljus');
    const n = Number(asked ?? localStorage.getItem(KEY) ?? 0), good = Number.isInteger(n) && n >= 0 && n <= SAFER.slow ? n : 0;
    if (asked !== null) localStorage.setItem(KEY, String(good));
    return good;
  } catch {
    return 0;
  }
}

export class Watchman {
  level = savedLevel();
  private gl: WebGL2RenderingContext | null = null;
  private buffer: WebGLBuffer | null = null;
  private fence: WebGLSync | null = null;
  private readonly bytes = new Uint8Array(POINTS.length * 4);
  /** Frames since the last look. */
  private since = 0;
  private shotThen = false;
  /** How many of the points had something in them the last time nobody shot. */
  private lit = 0;
  private dark = 0;
  private blind = 0;

  /**
   * Right after the picture is made. `shooting`: the flame of the gun shines. `calm`: nothing else may be black
   * now, like a door that closes. Says true when this machine needs the next safer way.
   */
  look(gl: WebGL2RenderingContext | undefined, x: number, y: number, scale: number, shooting: boolean, calm: boolean): boolean {
    if (!gl || this.level >= SAFER.plain) return false;
    if (gl !== this.gl) {
      this.gl = gl;
      this.buffer = gl.createBuffer();
      this.fence = null;
    }
    this.since++;
    if (this.fence) {
      // Never waited for: the card says when the points have arrived.
      const s = gl.clientWaitSync(this.fence, 0, 0);
      if (s !== gl.ALREADY_SIGNALED && s !== gl.CONDITION_SATISFIED) return false;
      gl.deleteSync(this.fence);
      this.fence = null;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffer);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.bytes);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      return this.judge();
    }
    if (!calm) {
      this.dark = this.blind = 0;
      return false;
    }
    // The first moment of a shot is always worth a look.
    if (this.since < (shooting || !this.lit ? EVERY : EVERY * 4) && shooting === this.shotThen) return false;
    this.since = 0;
    this.shotThen = shooting;
    const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffer);
    // A fresh one each time, so nothing has to be waited for.
    gl.bufferData(gl.PIXEL_PACK_BUFFER, this.bytes.length, gl.STREAM_READ);
    POINTS.forEach(([dx, dy], i) => {
      const px = Math.max(0, Math.min(w - 1, Math.round((x + dx) * scale))), py = Math.max(0, Math.min(h - 1, h - 1 - Math.round((y + dy) * scale)));
      gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, i * 4);
    });
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    return false;
  }

  private small: CanvasRenderingContext2D | null = null;

  /** The plain picture, looked at now and then as well. True when not even that has anything in it while he shoots. */
  lookPlain(scene: HTMLCanvasElement, shooting: boolean): boolean {
    if (this.level !== SAFER.plain || !shooting || ++this.since < EVERY * 4) return false;
    this.since = 0;
    if (!this.small) {
      const c = document.createElement('canvas');
      c.width = c.height = 8;
      this.small = c.getContext('2d', { willReadFrequently: true });
    }
    const g = this.small;
    if (!g) return false;
    g.drawImage(scene, 0, 0, 8, 8);
    const d = g.getImageData(0, 0, 8, 8).data;
    let any = 0;
    for (let i = 0; i < d.length; i += 4) any += d[i] + d[i + 1] + d[i + 2];
    this.blind = any > 60 ? 0 : this.blind + 1;
    if (this.blind < SURE) return false;
    this.blind = 0;
    this.step();
    return true;
  }

  private judge(): boolean {
    let lit = 0;
    for (let i = 0; i < POINTS.length; i++) if (this.bytes[i * 4] + this.bytes[i * 4 + 1] + this.bytes[i * 4 + 2] > 2) lit++;
    return this.count(lit, this.shotThen);
  }

  /** The rule by itself, so that it can be tried without a graphics card. */
  count(lit: number, shooting: boolean): boolean {
    if (!shooting) {
      // What is counted goes on from one shot to the next: single shots are short.
      this.lit = lit;
      return false;
    }
    this.dark = this.lit >= 5 && lit <= 1 ? this.dark + 1 : 0;
    // Not one of eight points with anything at all in it, time after time: no place in the game looks like that.
    this.blind = lit ? 0 : this.blind + 1;
    if (this.dark < SURE && this.blind < BLIND) return false;
    this.dark = this.lit = this.blind = 0;
    this.step();
    return true;
  }

  step(): void {
    this.level = Math.min(SAFER.slow, this.level + 1);
    try {
      localStorage.setItem(KEY, String(this.level));
    } catch {
      // Then it is found out again the next time.
    }
  }
}
