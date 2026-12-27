import type { Mouth, Portrait } from './Mouths';

const VS = `attribute vec2 at; varying vec2 uv; void main(){ uv=vec2(at.x*.5+.5,.5-at.y*.5); gl_Position=vec4(at,0.,1.); }`;

/**
 * The paintings on a sheet, warped. The mouth is painted open, and closed here: the lower lip comes up over
 * the tongue, the teeth of the upper jaw stay where they are, and the chin follows. The whole head turns a
 * little as if it had a nose.
 */
const FS = `precision highp float;
varying vec2 uv;
uniform sampler2D uSheet;
uniform mat3 uView;
uniform vec4 uCells;
uniform vec2 uGrid, uShut;
uniform float uGive;
uniform float uMix;
uniform vec4 uCornersA, uCornersB, uLipsA, uLipsB;
uniform vec4 uTalk;
uniform vec4 uEyes[2];
uniform float uLid;
uniform vec4 uMove;
uniform vec4 uLamp;
uniform vec3 uLampColor;
uniform vec3 uKey;

vec4 cell(vec2 p, vec2 c){
  vec2 q=clamp(p,.005,.995);
  vec4 t=texture2D(uSheet,(c+q)/uGrid);
  // Nothing at all outside the painting, and nothing hard along its sides.
  vec2 e=smoothstep(vec2(-.004),vec2(.006),p)*smoothstep(vec2(-.004),vec2(.006),1.-p);
  return t*e.x*e.y;
}

vec2 jaw(vec2 p, vec4 m, vec4 n, float k, float w){
  float cx=(m.x+m.z)*.5, hw=max(.001,(m.z-m.x)*.5), tall=n.y-n.x;
  float dx=p.x-cx, s=abs(dx)/(hw*2.2);
  float near=1.-smoothstep(.5,1.7,abs(p.y-(n.x+n.y*k+n.x*(1.-k))*.5)/(tall*k+.07));
  if(s<1.) dx*=mix(1.,1./w,near*(1.-s*s)*(1.-s*s));
  float x=cx+dx, u=(x-m.x)/(m.z-m.x)*2.-1.;
  float lens=max(0.,1.-pow(abs(u),n.z)), mid=(m.y+m.w)*.5, base=mix(m.y,m.w,clamp(u*.5+.5,0.,1.));
  float top=base-(mid-n.x)*lens, h=(tall)*lens, g=h*k, y=p.y;
  // The chin follows, but not all the way: the skin under the lip gives a little. The jaw goes along to its corners.
  float gone=tall*(1.-k)*uGive, side=1.-smoothstep(.9,3.3,abs(u));
  if(y<top) return vec2(x,y);
  if(g>.0005 && y<top+g){
    float t=(y-top)/g;
    return vec2(x,y+(h-g)*smoothstep(0.,1.,t));
  }
  float chin=n.w-gone, t=smoothstep(0.,.62,(y-top-g)/max(.1,chin-top-g));
  float down=mix(h-g,gone*side,t);
  down*=1.-smoothstep(chin,chin+.13+1.75*abs(gone),y);
  return vec2(x,y+down);
}

void main(){
  vec2 p=(uView*vec3(uv,1.)).xy;
  // The middle of the face is closer than the ears, and the shoulders breathe.
  vec2 f=(p-vec2(.49,.43))/vec2(.3,.36);
  float nose=exp(-dot(f,f)*1.15);
  p-=uMove.xy*nose;
  p.x=mix(p.x,(p.x-.5)*(1.-uMove.z)+.5,smoothstep(.72,1.,p.y));
  p.y+=uMove.w*smoothstep(.25,0.,p.y)*(p.x-.5);
  vec4 a=cell(uTalk.x<9. ? jaw(p,uCornersA,uLipsA,uTalk.x,uTalk.y) : p,uCells.xy);
  if(uMix>0.) a=mix(a,cell(uTalk.z<9. ? jaw(p,uCornersB,uLipsB,uTalk.z,uTalk.w) : p,uCells.zw),uMix);
  if(uLid>0.) for(int i=0;i<2;i++){
    vec4 e=uEyes[i];
    if(e.z<=0.) continue;
    vec2 d=(p-e.xy)/e.zw;
    float line=smoothstep(.14,-.14,d.y-(uLid*2.3-1.15)+.22*d.x*d.x);
    a=mix(a,cell(p,uShut),line*smoothstep(1.,.72,length(d)));
  }
  if(uLamp.w>0.){
    float l=exp(-dot(p-uLamp.xy,p-uLamp.xy)/(uLamp.z*uLamp.z));
    a.rgb+=uLampColor*l*uLamp.w*a.a;
  }
  a.rgb*=1.+uKey*(p.x-.5+.35*(.5-p.y));
  gl_FragColor=a;
}`;

const UNIFORMS = ['uSheet', 'uView', 'uCells', 'uGrid', 'uShut', 'uGive', 'uMix', 'uCornersA', 'uCornersB', 'uLipsA', 'uLipsB', 'uTalk', 'uEyes', 'uLid', 'uMove', 'uLamp', 'uLampColor', 'uKey'] as const;
/** Sheets are big, and seldom more than three people talk. */
const KEPT = 4;

/** One painting out of a sheet. Without a mouth it is shown as it is. */
export interface Pose {
  cell: number;
  mouth: Mouth | null;
}

export interface Frame {
  from: Pose;
  to: Pose;
  /** 0 is `from`, 1 is `to`. */
  mix: number;
  open: number;
  wide: number;
  /** 0 open eyes, 1 shut. */
  lid: number;
  turnX: number;
  turnY: number;
  breath: number;
  sway: number;
  /** The painting on the canvas: middle of the lower edge, size as a share of the canvas width, and lean. */
  x: number;
  y: number;
  size: number;
  lean: number;
  lamp: number;
  key: readonly [number, number, number];
}

export class FacePainter {
  readonly canvas = document.createElement('canvas');
  private gl: WebGLRenderingContext;
  private u = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  private sheets = new Map<string, WebGLTexture>();
  private view = new Float32Array(9);
  private eyes = new Float32Array(8);
  lost = false;

  static make(): FacePainter | null {
    try {
      return new FacePainter();
    } catch {
      return null;
    }
  }

  private constructor() {
    const gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) throw new Error('no gl');
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      this.sheets.clear();
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.build();
      this.lost = false;
    });
    this.build();
  }

  private build(): void {
    const { gl } = this;
    const program = gl.createProgram()!;
    for (const [type, code] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link');
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'at');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    for (const name of UNIFORMS) this.u[name] = gl.getUniformLocation(program, name);
    gl.uniform1i(this.u.uSheet, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
  }

  has(id: string): boolean {
    return this.sheets.has(id);
  }

  /** Hands a sheet to the graphics card. That is slow once, so it is done before the talk. */
  load(id: string, sheet: ImageBitmap | HTMLImageElement | ImageData): void {
    if (this.sheets.has(id) || this.lost) return;
    const { gl } = this;
    while (this.sheets.size >= KEPT) {
      const [old, texture] = this.sheets.entries().next().value!;
      gl.deleteTexture(texture);
      this.sheets.delete(old);
    }
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.sheets.set(id, texture);
  }

  resize(w: number, h: number): void {
    if (this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w;
    this.canvas.height = h;
  }

  draw(id: string, who: Portrait, f: Frame): boolean {
    const texture = this.sheets.get(id);
    if (!texture || this.lost) return false;
    // The one that was used last is let go of last.
    this.sheets.delete(id);
    this.sheets.set(id, texture);
    const { gl, u, canvas } = this;
    const { width: w, height: h } = canvas;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    // From the canvas to the painting: it turns around the middle of its lower edge.
    const c = Math.cos(f.lean) / f.size;
    const s = Math.sin(f.lean) / f.size;
    const tall = h / w;
    this.view.set([c, -s, 0, s * tall, c * tall, 0, 0.5 - c * f.x - s * tall * f.y, 1 + s * f.x - c * tall * f.y, 1]);
    gl.uniformMatrix3fv(u.uView, false, this.view);
    const [cols, rows] = who.grid ?? [4, 4];
    const shut = who.shut ?? 15;
    gl.uniform2f(u.uGrid, cols, rows);
    gl.uniform1f(u.uGive, who.give ?? 0.72);
    gl.uniform2f(u.uShut, shut % cols, Math.floor(shut / cols));
    gl.uniform4f(u.uCells, f.from.cell % cols, Math.floor(f.from.cell / cols), f.to.cell % cols, Math.floor(f.to.cell / cols));
    gl.uniform1f(u.uMix, f.mix);
    for (const [pose, corners, lips] of [[f.from, u.uCornersA, u.uLipsA], [f.to, u.uCornersB, u.uLipsB]] as const) {
      const m = pose.mouth;
      if (!m) continue;
      gl.uniform4f(corners, m[0], m[1], m[2], m[3]);
      gl.uniform4f(lips, m[4], m[5], m[6], m[7]);
    }
    gl.uniform4f(u.uTalk, f.from.mouth ? f.open : 9, f.wide, f.to.mouth ? f.open : 9, f.wide);
    this.eyes.fill(0);
    who.eyes.forEach((e, i) => this.eyes.set(e, i * 4));
    gl.uniform4fv(u.uEyes, this.eyes);
    gl.uniform1f(u.uLid, who.eyes.length && (!who.blinks || who.blinks.includes(f.to.cell)) ? f.lid : 0);
    gl.uniform4f(u.uMove, f.turnX, f.turnY, f.breath, f.sway);
    const l = who.lamp;
    gl.uniform4f(u.uLamp, l?.[0] ?? 0, l?.[1] ?? 0, l?.[2] ?? 1, l ? f.lamp : 0);
    if (l) gl.uniform3f(u.uLampColor, ...rgb(l[3]));
    gl.uniform3f(u.uKey, ...(f.key as [number, number, number]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }
}

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
