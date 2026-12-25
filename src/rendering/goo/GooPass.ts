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

export class GooPass {
  readonly output: RenderTexture;
  private half: RenderTexture;
  private meshes: Mesh<Geometry, Shader>[] = [];

  constructor(field: CanvasSource) {
    const w = W * GOO_SCALE;
    const h = H * GOO_SCALE;
    const make = () => RenderTexture.create({ width: w, height: h, resolution: 1, scaleMode: 'linear' });
    this.half = make();
    this.output = make();
    this.add(blur(1 / w, 0, 'aa'), field);
    this.add(blur(0, 1 / h, 'rg'), this.half.source);
  }

  private add(fragment: string, from: TextureSource): void {
    const shader = new Shader({
      glProgram: GlProgram.from({ vertex: quadVertex(false), fragment, name: 'abyssal-goo', preferredFragmentPrecision: 'mediump' }),
      resources: { uTex: from, uTexSampler: from.style },
    });
    this.meshes.push(new Mesh({ geometry: quadGeometry, shader }));
  }

  render(renderer: WebGLRenderer): void {
    renderer.render({ container: this.meshes[0], target: this.half });
    renderer.render({ container: this.meshes[1], target: this.output });
  }

  destroy(): void {
    for (const m of this.meshes) {
      m.shader?.destroy();
      m.destroy();
    }
    this.meshes.length = 0;
    this.half.destroy(true);
    this.output.destroy(true);
  }
}

/** Reads the blurred field and paints wet, thick, see-through gel over `albedo`. */
export const GOO_UNIFORMS = `
uniform sampler2D uGoo;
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
    float thick = smoothstep(0.18, 0.8, field.g);
    vec3 under = texture(uTexture, clamp(uv - n.xy * (6.0 + thick * 7.0) / uStage, 0.001, 0.999)).rgb;
    float l = dot(n, normalize(vec3(-0.42, -0.68, 0.6)));
    vec3 gel = mix(uGelDeep, uGelMid, smoothstep(-0.35, 0.3, l));
    gel = mix(gel, uGelHi, smoothstep(0.42, 0.95, l) * 0.8);
    // Light that went in from above comes out glowing at the lower edge.
    gel += uGelHi * smoothstep(0.2, 0.9, n.y) * 0.42;
    gel = mix(gel, under * (uGelHi * 1.6 + 0.15) + uGelMid * 0.2, 0.5 * (1.0 - thick * 0.7));
    gel = mix(gel, uGelLine, (1.0 - smoothstep(0.34, 0.5, field.r)) * 0.86);
    albedo = mix(albedo, gel, wet);
    float shine = pow(max(dot(n, normalize(vec3(-0.34, -0.62, 0.7))), 0.0), 22.0);
    float spark = pow(max(dot(n, normalize(vec3(0.5, -0.3, 0.8))), 0.0), 60.0) * 0.35;
    float grazing = 1.0 - n.z;
    float rim = grazing * grazing * grazing * 0.27;
    gleam = vec3(0.92, 1.0, 0.97) * (shine + spark + rim) * wet * smoothstep(0.42, 0.6, field.r);
  }
`;
