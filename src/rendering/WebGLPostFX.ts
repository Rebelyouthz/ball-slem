import {
  WebGLRenderer,
  CanvasSource,
  Geometry,
  GlProgram,
  Mesh,
  Shader,
  UniformGroup,
} from 'pixi.js';
import { W, H } from '../core/Constants';
import { BloomChain, quadGeometry, quadVertex } from './BloomChain';
import { rgbOf } from './GlowSprites';
import { GOO_SHADE, GOO_UNIFORMS, GooPass } from './goo/GooPass';
import type { GelPalette } from './vex/gel';

/**
 * Lights the finished scene and puts it on screen in a single pass: surface relief from the
 * picture itself, up to 16 point lights with highlights, platform shadows, bloom, heat haze,
 * shockwaves and a filmic curve. Vex is masked so no light washes out the face.
 */

export const MAX_GPU_LIGHTS = 16;

export interface GpuPointLight {
  x: number;       // World/Screen X (0..W)
  y: number;       // World/Screen Y (0..H)
  z: number;       // Virtual 3D height above 2D plane (px, e.g. 55..110)
  radius: number;  // Falloff radius in px
  r: number;       // 0..1
  g: number;       // 0..1
  b: number;       // 0..1
  intensity: number;
  isPlayerLight?: boolean;
}

const FRAGMENT = `#version 300 es
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform sampler2D uShadowTex;

uniform float uTime;
uniform float uChroma;
uniform float uGlitch;
uniform float uBiome;
uniform float uFever;
uniform float uChrono;
uniform float uBloom;
uniform vec2 uStage;       // width and height of the stage in world units
uniform sampler2D uBloomTex;
uniform vec3 uWave;       // xy = center UV, z = progress (0..1)
uniform vec3 uPlayerMask; // xy = player UV, z = player UV radius
uniform float uLightCount;
uniform vec4 uLightPos[16]; // x = uvX, y = uvY, z = zNorm, w = radiusNorm
uniform vec4 uLightCol[16]; // rgb = color, w = intensity (negative w = player light with anti-self-glow!)
${GOO_UNIFORMS}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

// Filmic ACES-inspired contrast curve that preserves rich deep shadows & crisp highlights without whiteout
vec3 acesFilmic(vec3 x) {
  float a = 2.51;
  float b = 0.03;
  float c = 2.43;
  float d = 0.59;
  float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec2 uv = vTextureCoord;
  vec2 aspect = vec2(uStage.x / uStage.y, 1.0);
  // Effects are measured on a stage 800 units high.
  float unit = 800.0 / uStage.y;

  // 1. Magma Forge Heat-Haze UV Refraction
  if (abs(uBiome - 3.0) < 0.5) {
    float wave = sin(uv.y * 44.0 + uTime * 5.0) * 0.0014 + cos(uv.x * 30.0 - uTime * 3.6) * 0.001;
    uv.x += wave * smoothstep(0.15, 0.95, uv.y);
  }

  // Slices that jump sideways while Vex runs over the limit.
  float glitchShift = 0.0;
  if (uGlitch > 0.01) {
    float band = floor(uv.y * 38.0 + uTime * 18.0);
    float rnd = hash12(vec2(band, floor(uTime * 22.0)));
    if (rnd > 1.0 - uGlitch * 0.26) {
      glitchShift = (rnd - 0.5) * 0.028 * uGlitch;
      uv.x += glitchShift;
    }
  }

  // 3. GPU Radial Impact Shockwave Refraction Ring
  float waveChroma = 0.0;
  if (uWave.z > 0.001) {
    vec2 wVec = uv - uWave.xy;
    float wDist = length(wVec * aspect);
    float radius = uWave.z * 0.94 * unit;
    float band = 1.0 - smoothstep(0.0, 0.072 * unit, abs(wDist - radius));
    float fade = 1.0 - uWave.z;
    vec2 wDir = wDist > 0.0001 ? normalize(wVec) : vec2(0.0);
    uv -= wDir * band * fade * 0.025 * unit;
    waveChroma = band * fade * 0.011;
  }

  uv = clamp(uv, vec2(0.001), vec2(0.999));

  // 4. Radial Chromatic Aberration on Impacts
  vec2 dir = uv - vec2(0.5);
  float distCenter = length(dir);
  float ca = (uChroma * 0.0075 + abs(glitchShift) * 0.4) * (0.32 + distCenter * 1.25) + waveChroma;

  vec3 albedo = texture(uTexture, uv).rgb;
  if (ca > 0.0002) {
    albedo.r = texture(uTexture, clamp(uv + dir * ca, 0.001, 0.999)).r;
    albedo.b = texture(uTexture, clamp(uv - dir * ca, 0.001, 0.999)).b;
  }

  // 4b. Loose slime lies over everything else as a wet layer of its own.
${GOO_SHADE}
  // 5. Surface relief: brightness as height. Forward differences need two reads instead of four.
  vec2 texel = 1.0 / uStage;
  float hC = luma(texture(uTexture, uv).rgb);
  float dX = (hC - luma(texture(uTexture, uv + vec2(texel.x * 1.5, 0.0)).rgb)) * 1.7;
  float dY = (hC - luma(texture(uTexture, uv + vec2(0.0, texel.y * 1.5)).rgb)) * 1.7;

  // Mask normal bump on Vex's interior so Vex's face & eyes stay ultra-clean and readable.
  float pDist = length((uv - uPlayerMask.xy) * aspect);
  float playerBodyProtect = smoothstep(uPlayerMask.z * 0.85, uPlayerMask.z * 1.55, pDist);
  float bumpScale = mix(0.45, 2.85, playerBodyProtect) * (1.0 - wet * 0.9);
  vec3 normal = normalize(vec3(dX * bumpScale, dY * bumpScale, 1.0));

  // Wet beads catch moving lamps along their curved surface, not the rock behind them.
  if (wet > 0.001) normal = normalize(mix(normal, gelNormal, wet * 0.86));

  // Sample 2D Shadow Occlusion (R = shadow visibility 0..1, GBA = soft emissive bounce)
  vec4 shadowSample = texture(uShadowTex, uv);
  float shadowVis = mix(1.0, shadowSample.a, playerBodyProtect);
  // Gel keeps its colour in the dark, but lamps still tint it.
  playerBodyProtect *= 1.0 - wet * 0.55;

  // 6. Custom Multi-Point 3D Normal-Mapped Lighting (Lambertian Diffuse + Blinn-Phong Specular!)
  // Rich atmospheric base illumination so colors stay crisp & deep
  vec3 ambient = vec3(0.76, 0.80, 0.88);
  if (abs(uBiome - 1.0) < 0.5) ambient = vec3(0.72, 0.84, 0.95);
  else if (abs(uBiome - 2.0) < 0.5) ambient = vec3(0.74, 0.86, 0.75);
  else if (abs(uBiome - 3.0) < 0.5) ambient = vec3(0.86, 0.74, 0.70);
  else if (abs(uBiome - 4.0) < 0.5) ambient = vec3(0.78, 0.76, 0.94);
  else if (abs(uBiome - 5.0) < 0.5) ambient = vec3(0.74, 0.70, 0.88);

  vec3 diffuseAccum = vec3(0.0);
  vec3 specAccum = vec3(0.0);
  float edgeMask = clamp(length(vec2(dX, dY)) * 3.2, 0.0, 1.0);
  edgeMask = max(edgeMask, wet * (1.0 - gelNormal.z * 0.65));
  int count = int(uLightCount + 0.5);

  for (int i = 0; i < 16; i++) {
    if (i >= count) break;
    vec4 lp = uLightPos[i];
    vec4 lc = uLightCol[i];
    bool isPlayerSrc = lc.w < 0.0;
    float intensity = abs(lc.w);

    vec2 delta = (lp.xy - uv) * aspect;
    // Squared distances all the way: no square root per lamp and pixel.
    float reach = dot(delta, delta) / (lp.w * lp.w);
    if (reach >= 1.0) continue;
    float atten = (1.0 - reach) * (1.0 - reach);

    // Vex's own light falls on everything except Vex.
    if (isPlayerSrc) {
      atten *= playerBodyProtect * shadowVis;
    } else {
      atten *= mix(0.22, 1.0, playerBodyProtect);
    }

    vec3 lightVec = normalize(vec3(delta, lp.z));
    float ndotl = max(dot(normal, lightVec), 0.0);

    diffuseAccum += lc.rgb * (ndotl * intensity * atten);
    // Highlights only where there is an edge to catch them.
    if (edgeMask > 0.04) {
      float spec = pow(max(dot(normal, normalize(lightVec + vec3(0.0, 0.0, 1.0))), 0.0), 26.0);
      specAccum += lc.rgb * (spec * edgeMask * 0.65 * intensity * atten);
    }
  }

  // Physically shaded color: Albedo * (Ambient + 3D Normal-Mapped Diffuse) + Crisp Bevel Specular.
  // Notice: Vex (where playerBodyProtect == 0) keeps 100% pure crisp un-washed sprite colors.
  vec3 litScene = albedo * mix(vec3(1.0), ambient + diffuseAccum * 0.88, playerBodyProtect) + specAccum * 0.42 + gleam;

  // 7. Subtle Volumetric Diagonal Cavern Shaft God-Rays (background atmosphere only, masked off Vex!)
  float rayCoord = uv.x * 3.6 - uv.y * 1.15 + sin(uTime * 0.35) * 0.12;
  float rays = pow(0.5 + 0.5 * sin(rayCoord * 6.2831), 5.0) * (1.0 - smoothstep(0.05, 0.88, uv.y));
  vec3 rayCol = abs(uBiome - 3.0) < 0.5 ? vec3(1.0, 0.45, 0.15)
              : abs(uBiome - 1.0) < 0.5 ? vec3(0.4, 0.88, 1.0)
              : vec3(0.22, 0.85, 0.95);
  float bgMask = (1.0 - smoothstep(0.08, 0.32, luma(albedo))) * playerBodyProtect;
  vec3 col = litScene + rayCol * rays * 0.055 * bgMask;

  // 7b. Bloom, blurred beforehand on small copies of the scene.
  if (uBloom > 0.01) col += texture(uBloomTex, uv).rgb * uBloom * mix(0.12, 1.0, playerBodyProtect);

  // 8. Sandevistan Bullet-Time & Overdrive Edge Rim (never washes center!)
  if (uChrono > 0.01) {
    vec3 lum = vec3(luma(col));
    vec3 sandeTint = vec3(1.04, 0.93, 0.58) + 0.12 * cos(uTime * 8.0 + uv.xyx * 4.0 + vec3(0.0, 2.0, 4.0));
    col = mix(col, mix(lum, col, 0.68) * sandeTint, uChrono * 0.48);
  }
  if (uFever > 0.01) {
    float pulse = 0.5 + 0.5 * sin(uTime * 14.0);
    float edge = smoothstep(0.48, 0.78, distCenter);
    col += vec3(1.0, 0.76, 0.18) * edge * (0.18 + 0.10 * pulse) * uFever;
  }

  // 9. Cinema Depth Vignette & ACES Contrast Polish
  float vig = smoothstep(0.92, 0.36, distCenter);
  col *= mix(0.56, 1.03, vig);
  col = mix(col, acesFilmic(col * 1.06), 0.32);

  finalColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export class WebGLPostFX {
  private renderer: WebGLRenderer | null = null;
  private chain: BloomChain | null = null;
  private quad: Mesh<Geometry, Shader> | null = null;
  private sceneSource: CanvasSource | null = null;
  private shadowSource: CanvasSource | null = null;
  private gooSource: CanvasSource | null = null;
  private goo: GooPass | null = null;
  /** Whether anything in the liquid of this frame has a colour of its own. */
  inked = false;
  private gelShown = '';
  private uniforms: UniformGroup | null = null;
  private lightPosData = new Float32Array(MAX_GPU_LIGHTS * 4);
  private lightColData = new Float32Array(MAX_GPU_LIGHTS * 4);

  /** Strength of the glow around bright things. 0 turns the pass off on slow machines. */
  public bloom = 0.85;
  /** How much of that the place can take: a lit village has far more bright walls than the shaft. */
  public air = 1;
  private resolution = 1;
  private applied = 0;
  private builtW = 0;
  private builtH = 0;

  public enabled = false;
  public initializing = false;

  init(
    displayCanvas: HTMLCanvasElement,
    sceneCanvas: HTMLCanvasElement,
    shadowCanvas: HTMLCanvasElement,
    gooCanvas: HTMLCanvasElement
  ): boolean {
    if (this.enabled || this.initializing) return true;
    this.initializing = true;

    const renderer = new WebGLRenderer();
    renderer
      .init({
        canvas: displayCanvas,
        width: W,
        height: H,
        resolution: this.resolution,
        antialias: false,
        powerPreference: 'high-performance',
        backgroundAlpha: 1,
        clearBeforeRender: false,
      })
      .then(() => {
        this.sceneSource = new CanvasSource({
          resource: sceneCanvas,
          scaleMode: 'linear',
          resolution: this.resolution,
        });
        this.shadowSource = new CanvasSource({
          resource: shadowCanvas,
          scaleMode: 'linear',
        });

        this.gooSource = new CanvasSource({ resource: gooCanvas, scaleMode: 'linear' });

        this.uniforms = new UniformGroup({
          uTime: { value: 0, type: 'f32' },
          uChroma: { value: 0, type: 'f32' },
          uGlitch: { value: 0, type: 'f32' },
          uBiome: { value: 0, type: 'f32' },
          uFever: { value: 0, type: 'f32' },
          uChrono: { value: 0, type: 'f32' },
          uBloom: { value: 0, type: 'f32' },
          uStage: { value: new Float32Array([W, H]), type: 'vec2<f32>' },
          uWave: { value: new Float32Array([0.5, 0.5, 0]), type: 'vec3<f32>' },
          uPlayerMask: { value: new Float32Array([0.5, 0.5, 0.032]), type: 'vec3<f32>' },
          uInked: { value: 0, type: 'f32' },
          uGelHi: { value: new Float32Array(3), type: 'vec3<f32>' },
          uGelMid: { value: new Float32Array(3), type: 'vec3<f32>' },
          uGelDeep: { value: new Float32Array(3), type: 'vec3<f32>' },
          uGelLine: { value: new Float32Array(3), type: 'vec3<f32>' },
          uLightCount: { value: 0, type: 'f32' },
          uLightPos: { value: this.lightPosData, type: 'vec4<f32>', size: MAX_GPU_LIGHTS },
          uLightCol: { value: this.lightColData, type: 'vec4<f32>', size: MAX_GPU_LIGHTS },
        });

        this.build();
        this.renderer = renderer;
        this.enabled = true;
        this.initializing = false;
      })
      .catch((err) => {
        console.warn('PixiJS WebGLRenderer init fallback:', err);
        this.initializing = false;
        this.enabled = false;
      });

    return true;
  }

  /** The passes that are made for one size of the stage. */
  private build(): void {
    this.quad?.shader?.destroy();
    this.quad?.destroy();
    this.chain?.destroy();
    this.goo?.destroy();
    const scene = this.sceneSource!;
    const shadow = this.shadowSource!;
    this.chain = new BloomChain(scene);
    this.goo = new GooPass(this.gooSource!);
    const shader = new Shader({
      glProgram: GlProgram.from({ vertex: quadVertex(true), fragment: FRAGMENT, name: 'abyssal-light', preferredFragmentPrecision: 'highp' }),
      resources: {
        lightUniforms: this.uniforms,
        uTexture: scene,
        uTextureSampler: scene.style,
        uBloomTex: this.chain.output.source,
        uBloomTexSampler: this.chain.output.source.style,
        uShadowTex: shadow,
        uShadowTexSampler: shadow.style,
        uGoo: this.goo.output.source,
        uGooSampler: this.goo.output.source.style,
        uInk: this.goo.ink.source,
        uInkSampler: this.goo.ink.source.style,
      },
    });
    this.quad = new Mesh({ geometry: quadGeometry, shader });
    this.builtW = W;
    this.builtH = H;
  }

  /** The scene canvas was resized to `resolution` pixels per world unit, or the stage changed shape. */
  resize(resolution: number): void {
    this.resolution = resolution;
    // Until the GPU is ready there is nothing to resize. The first frame after that catches up.
    if (!this.renderer || !this.sceneSource) return;
    const reshaped = this.builtW !== W || this.builtH !== H;
    if (this.applied === resolution && !reshaped) return;
    this.applied = resolution;
    this.sceneSource.resize(W, H, resolution);
    this.renderer.resize(W, H, resolution);
    if (!reshaped) return;
    this.shadowSource!.resize(W / 2, H / 2, 1);
    this.gooSource!.resize(this.gooSource!.resource.width, this.gooSource!.resource.height, 1);
    const size = (this.uniforms!.uniforms as { uStage: Float32Array }).uStage;
    size[0] = W;
    size[1] = H;
    this.build();
  }

  /** The colour of the slime. */
  tint(gel: GelPalette): void {
    if (!this.uniforms || this.gelShown === gel.hi) return;
    this.gelShown = gel.hi;
    const u = this.uniforms.uniforms as Record<string, Float32Array>;
    const set = (name: string, hex: string) => rgbOf(hex).forEach((v, i) => (u[name][i] = v / 255));
    set('uGelHi', gel.hi);
    set('uGelMid', gel.mid);
    set('uGelDeep', gel.deep);
    set('uGelLine', gel.outline);
  }

  present(
    lights: readonly GpuPointLight[],
    count: number,
    playerScreenX: number,
    playerScreenY: number,
    playerRadiusPx: number,
    time: number,
    chroma: number,
    glitch: number,
    biomeIdx: number,
    feverActive: boolean,
    chronoActive: boolean,
    waveX = 0.5,
    waveY = 0.5,
    waveProg = 0
  ): void {
    if (!this.enabled || !this.renderer || !this.quad || !this.sceneSource || !this.shadowSource || !this.uniforms) {
      return;
    }

    this.sceneSource.update();
    this.shadowSource.update();
    this.gooSource!.update();

    const u = this.uniforms.uniforms as any;
    u.uTime = time;
    u.uChroma = chroma;
    u.uGlitch = glitch;
    u.uBiome = biomeIdx;
    u.uInked = this.inked ? 1.0 : 0.0;
    u.uFever = feverActive ? 1.0 : 0.0;
    u.uChrono = chronoActive ? 1.0 : 0.0;

    u.uWave[0] = waveX;
    u.uWave[1] = waveY;
    u.uWave[2] = waveProg;

    u.uPlayerMask[0] = playerScreenX / W;
    u.uPlayerMask[1] = playerScreenY / H;
    u.uPlayerMask[2] = (playerRadiusPx / H) * 1.15;

    u.uLightCount = count;
    u.uBloom = this.bloom * this.air;

    for (let i = 0; i < count; i++) {
      const L = lights[i];
      const base = i * 4;
      this.lightPosData[base] = L.x / W;
      this.lightPosData[base + 1] = L.y / H;
      this.lightPosData[base + 2] = L.z / H;
      this.lightPosData[base + 3] = L.radius / H;

      this.lightColData[base] = L.r;
      this.lightColData[base + 1] = L.g;
      this.lightColData[base + 2] = L.b;
      // Negative intensity signals player light in GLSL so it never washes out Vex.
      this.lightColData[base + 3] = L.isPlayerLight ? -Math.abs(L.intensity) : Math.abs(L.intensity);
    }

    this.uniforms.update();
    if (this.bloom > 0.01) this.chain?.render(this.renderer);
    this.goo?.render(this.renderer, this.inked);
    this.renderer.render({ container: this.quad });
  }
}
