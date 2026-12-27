import { CanvasSource, Geometry, GlProgram, Mesh, RenderTexture, Shader, TextureSource, WebGLRenderer } from 'pixi.js';
import { H, W } from '../../core/Constants';
import { quadGeometry, quadVertex } from '../BloomChain';

/** Goo pixels per world unit. The edge is cut out of a smooth field later on, so few are enough. */
export const GOO_SCALE = 0.5;

/**
 * Blurs the slime of a frame twice over in one go: a little (red) for the outline and a lot (green)
 * for how thick it is. Cut at a threshold, shapes close to each other melt together.
 */
const blur = (dx: number, dy: number, from: string) => `#version 300 es
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTex;
const vec2 px = vec2(${dx.toFixed(8)}, ${dy.toFixed(8)});
void main() {
  vec2 sum = vec2(0.0);
  for (int i = -5; i <= 5; i++) {
    float d = float(i);
    vec2 w = vec2(exp(-d * d / 1.7) * 0.4336, exp(-d * d / 13.0) * 0.1597);
    sum += texture(uTex, vTextureCoord + px * d).${from} * w;
  }
  finalColor = vec4(sum, 0.0, 1.0);
}`;

/** The colours smeared out as far as the outline reaches. Divided by the alpha they are clean again. */
const smear = (dx: number, dy: number) => `#version 300 es
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTex;
const vec2 px = vec2(${dx.toFixed(8)}, ${dy.toFixed(8)});
void main() {
  vec4 sum = vec4(0.0);
  for (int i = -4; i <= 4; i++) {
    float d = float(i);
    sum += texture(uTex, vTextureCoord + px * d) * exp(-d * d / 7.0) * 0.2145;
  }
  finalColor = sum;
}`;

export class GooPass {
  readonly output: RenderTexture;
  readonly ink: RenderTexture;
  private half: RenderTexture;
  private inkHalf: RenderTexture;
  private meshes: Mesh<Geometry, Shader>[] = [];

  constructor(field: CanvasSource) {
    const w = W * GOO_SCALE;
    const h = H * GOO_SCALE;
    const make = () => RenderTexture.create({ width: w, height: h, resolution: 1, scaleMode: 'linear' });
    this.half = make();
    this.output = make();
    this.inkHalf = make();
    this.ink = make();
    this.add(blur(1 / w, 0, 'aa'), field);
    this.add(blur(0, 1 / h, 'rg'), this.half.source);
    this.add(smear(1 / w, 0), field);
    this.add(smear(0, 1 / h), this.inkHalf.source);
  }

  private add(fragment: string, from: TextureSource): void {
    const shader = new Shader({
      glProgram: GlProgram.from({ vertex: quadVertex(false), fragment, name: 'abyssal-goo', preferredFragmentPrecision: 'mediump' }),
      resources: { uTex: from, uTexSampler: from.style },
    });
    this.meshes.push(new Mesh({ geometry: quadGeometry, shader }));
  }

  render(renderer: WebGLRenderer, inked: boolean): void {
    renderer.render({ container: this.meshes[0], target: this.half });
    renderer.render({ container: this.meshes[1], target: this.output });
    if (!inked) return;
    renderer.render({ container: this.meshes[2], target: this.inkHalf });
    renderer.render({ container: this.meshes[3], target: this.ink });
  }

  destroy(): void {
    for (const m of this.meshes) {
      m.shader?.destroy();
      m.destroy();
    }
    this.meshes.length = 0;
    this.half.destroy(true);
    this.output.destroy(true);
    this.inkHalf.destroy(true);
    this.ink.destroy(true);
  }
}

/** Reads the blurred field and paints wet, thick, see-through gel over `albedo`. */
export const GOO_UNIFORMS = `
uniform sampler2D uGoo;
uniform sampler2D uInk;
uniform float uInked;
uniform vec3 uGelHi;
uniform vec3 uGelMid;
uniform vec3 uGelDeep;
uniform vec3 uGelLine;
`;

export const GOO_SHADE = `
  float wet = 0.0;
  vec3 gelNormal = vec3(0.,0.,1.);
  vec3 gleam = vec3(0.0);
  vec2 field = texture(uGoo, uv).rg;
  if (field.r > 0.2) {
    // Never over the face.
    wet = smoothstep(0.27, 0.36, field.r) * smoothstep(uPlayerMask.z * 0.5, uPlayerMask.z * 0.78, length((uv - uPlayerMask.xy) * aspect));
    vec2 e = 2.6 / uStage;
    vec2 a = texture(uGoo, uv + vec2(e.x, 0.0)).rg - texture(uGoo, uv - vec2(e.x, 0.0)).rg;
    vec2 b = texture(uGoo, uv + vec2(0.0, e.y)).rg - texture(uGoo, uv - vec2(0.0, e.y)).rg;
    vec2 lean = -vec2(a.r * 0.35 + a.g * 1.5, b.r * 0.35 + b.g * 1.5);
    vec3 n = normalize(vec3(lean, 0.3));
    gelNormal = n;
    // Vex's own gel is white in the field. Anything else brings its own colour.
    vec3 hi = uGelHi, middle = uGelMid, deep = uGelDeep, line = uGelLine;
    float dye = 0.0;
    if (uInked > 0.5) {
      vec4 raw = texture(uInk, uv);
      vec3 ink = raw.rgb / max(raw.a, 0.02);
      dye = 1.0 - smoothstep(0.5, 0.94, min(ink.r, min(ink.g, ink.b)));
      hi = mix(hi, min(ink * 1.25 + 0.2, vec3(1.0)), dye);
      middle = mix(middle, ink, dye);
      deep = mix(deep, ink * 0.36, dye);
      line = mix(line, ink * 0.13, dye);
    }
    float thick = smoothstep(0.18, 0.8, field.g);
    vec3 under = texture(uTexture, clamp(uv - n.xy * (6.0 + thick * 7.0) / uStage, 0.001, 0.999)).rgb;
    float l = dot(n, normalize(vec3(-0.42, -0.68, 0.6)));
    vec3 gel = mix(deep, middle, smoothstep(-0.35, 0.3, l));
    gel = mix(gel, hi, smoothstep(0.42, 0.95, l) * 0.8);
    // Light that went in from above comes out glowing at the lower edge.
    gel += hi * smoothstep(0.2, 0.9, n.y) * mix(0.42, 0.2, dye);
    gel = mix(gel, under * (hi * 1.6 + 0.15) + middle * 0.2, mix(0.5, 0.24, dye) * (1.0 - thick * 0.7));
    gel = mix(gel, line, (1.0 - smoothstep(0.34, 0.5, field.r)) * 0.86);
    albedo = mix(albedo, gel, wet);
    float shine = pow(max(dot(n, normalize(vec3(-0.34, -0.62, 0.7))), 0.0), 22.0);
    float spark = pow(max(dot(n, normalize(vec3(0.5, -0.3, 0.8))), 0.0), 60.0) * 0.35;
    float grazing = 1.0 - n.z;
    float rim = grazing * grazing * grazing * 0.27;
    gleam = vec3(0.92, 1.0, 0.97) * (shine + spark + rim) * wet * smoothstep(0.42, 0.6, field.r);
  }
`;
