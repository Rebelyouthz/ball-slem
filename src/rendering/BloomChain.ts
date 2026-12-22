import { Geometry, GlProgram, Mesh, RenderTexture, Shader, TextureSource, WebGLRenderer } from 'pixi.js';
import { H, W } from '../core/Constants';

/** One quad over the target. `aPosition` doubles as the texture coordinate. */
export const quadGeometry = new Geometry({
  attributes: { aPosition: [0, 0, 1, 0, 1, 1, 0, 1] },
  indexBuffer: [0, 1, 2, 0, 2, 3],
});

/** Row 0 of a texture is its top on screen, but its bottom when it is drawn into. */
export const quadVertex = (toScreen: boolean): string => `#version 300 es
in vec2 aPosition;
out vec2 vTextureCoord;
void main() {
  vTextureCoord = aPosition;
  gl_Position = vec4(aPosition.x * 2.0 - 1.0, ${toScreen ? '1.0 - aPosition.y * 2.0' : 'aPosition.y * 2.0 - 1.0'}, 0.0, 1.0);
}
`;

const HEAD = `#version 300 es
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTex;
`;
const px = (w: number, h: number) => `const vec2 px = vec2(${(1 / w).toFixed(8)}, ${(1 / h).toFixed(8)});\n`;

/** Averages 4x4 scene pixels and keeps what is bright. */
const extract = () => `${HEAD}${px(W, H)}
void main() {
  vec3 c = texture(uTex, vTextureCoord + px).rgb + texture(uTex, vTextureCoord - px).rgb
    + texture(uTex, vTextureCoord + vec2(px.x, -px.y)).rgb + texture(uTex, vTextureCoord + vec2(-px.x, px.y)).rgb;
  c *= 0.25;
  float peak = max(c.r, max(c.g, c.b));
  finalColor = vec4(c * smoothstep(0.34, 0.95, peak), 1.0);
}`;

const down = (w: number, h: number) => `${HEAD}${px(w, h)}
void main() {
  vec3 c = texture(uTex, vTextureCoord).rgb * 4.0
    + texture(uTex, vTextureCoord + px).rgb + texture(uTex, vTextureCoord - px).rgb
    + texture(uTex, vTextureCoord + vec2(px.x, -px.y)).rgb + texture(uTex, vTextureCoord + vec2(-px.x, px.y)).rgb;
  finalColor = vec4(c * 0.125, 1.0);
}`;

/** Spreads the smaller level and adds the sharper one on top. */
const up = (w: number, h: number) => `${HEAD}${px(w, h)}uniform sampler2D uAdd;
void main() {
  vec3 c = (texture(uTex, vTextureCoord + px).rgb + texture(uTex, vTextureCoord - px).rgb
    + texture(uTex, vTextureCoord + vec2(px.x, -px.y)).rgb + texture(uTex, vTextureCoord + vec2(-px.x, px.y)).rgb) * 0.25;
  finalColor = vec4(c * 0.92 + texture(uAdd, vTextureCoord).rgb * 0.75, 1.0);
}`;

interface Pass {
  mesh: Mesh<Geometry, Shader>;
  target: RenderTexture;
}

/**
 * Light spilling over from bright things. Works on small copies of the picture, so the whole
 * chain touches fewer pixels than a single full-size blur tap would. Built for one size of the stage;
 * a new size needs a new chain.
 */
export class BloomChain {
  readonly output: RenderTexture;
  private passes: Pass[] = [];

  constructor(scene: TextureSource) {
    const rt = (k: number) => RenderTexture.create({ width: W / k, height: H / k, resolution: 1, scaleMode: 'linear' });
    const [a, b, c, d] = [rt(4), rt(8), rt(16), rt(32)];
    const c2 = rt(16);
    this.output = rt(8);
    this.add(extract(), scene, a);
    this.add(down(W / 4, H / 4), a.source, b);
    this.add(down(W / 8, H / 8), b.source, c);
    this.add(down(W / 16, H / 16), c.source, d);
    this.add(up(W / 32, H / 32), d.source, c2, c.source);
    this.add(up(W / 16, H / 16), c2.source, this.output, b.source);
  }

  private add(fragment: string, from: TextureSource, target: RenderTexture, sharper?: TextureSource): void {
    const shader = new Shader({
      glProgram: GlProgram.from({ vertex: quadVertex(false), fragment, name: 'abyssal-bloom', preferredFragmentPrecision: 'mediump' }),
      resources: {
        uTex: from,
        uTexSampler: from.style,
        ...(sharper ? { uAdd: sharper, uAddSampler: sharper.style } : {}),
      },
    });
    this.passes.push({ mesh: new Mesh({ geometry: quadGeometry, shader }), target });
  }

  destroy(): void {
    // Each pass reads the picture of the one before, so no picture goes before the last reader.
    for (const p of this.passes) {
      p.mesh.shader?.destroy();
      p.mesh.destroy();
    }
    for (const p of this.passes) p.target.destroy(true);
    this.passes.length = 0;
  }

  render(renderer: WebGLRenderer): void {
    for (const p of this.passes) renderer.render({ container: p.mesh, target: p.target });
  }
}
