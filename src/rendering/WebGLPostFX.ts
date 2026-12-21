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

/** One quad over the whole screen. Row 0 of the scene canvas is the top of the picture. */
const VERTEX = `#version 300 es
in vec2 aPosition;
out vec2 vTextureCoord;
void main() {
  vTextureCoord = aPosition;
  gl_Position = vec4(aPosition.x * 2.0 - 1.0, 1.0 - aPosition.y * 2.0, 0.0, 1.0);
}
`;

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
uniform vec3 uWave;       // xy = center UV, z = progress (0..1)
uniform vec3 uPlayerMask; // xy = player UV, z = player UV radius
uniform float uLightCount;
uniform vec4 uLightPos[16]; // x = uvX, y = uvY, z = zNorm, w = radiusNorm
uniform vec4 uLightCol[16]; // rgb = color, w = intensity (negative w = player light with anti-self-glow!)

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
  vec2 aspect = vec2(1.5, 1.0); // 1200 / 800

  // 1. Magma Forge Heat-Haze UV Refraction
  if (abs(uBiome - 3.0) < 0.5) {
    float wave = sin(uv.y * 44.0 + uTime * 5.0) * 0.0014 + cos(uv.x * 30.0 - uTime * 3.6) * 0.001;
    uv.x += wave * smoothstep(0.15, 0.95, uv.y);
  }

  // 2. Cyberpunk Edgerunner Overclock Glitch-Slices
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
    float radius = uWave.z * 0.94;
    float band = 1.0 - smoothstep(0.0, 0.072, abs(wDist - radius));
    float fade = 1.0 - uWave.z;
    vec2 wDir = wDist > 0.0001 ? normalize(wVec) : vec2(0.0);
    uv -= wDir * band * fade * 0.025;
    waveChroma = band * fade * 0.011;
  }

  uv = clamp(uv, vec2(0.001), vec2(0.999));

  // 4. Radial Chromatic Aberration on Impacts
  vec2 dir = uv - vec2(0.5);
  float distCenter = length(dir);
  float ca = (uChroma * 0.0075 + abs(glitchShift) * 0.4) * (0.32 + distCenter * 1.25) + waveChroma;

  float r = texture(uTexture, clamp(uv + dir * ca, 0.001, 0.999)).r;
  float g = texture(uTexture, uv).g;
  float b = texture(uTexture, clamp(uv - dir * ca, 0.001, 0.999)).b;
  vec3 albedo = vec3(r, g, b);

  // 5. GPU Sobel Surface Relief -> Per-Pixel 3D Normal Map (Nx, Ny, Nz)!
  vec2 texel = vec2(1.0 / 1200.0, 1.0 / 800.0);
  float hL = luma(texture(uTexture, uv - vec2(texel.x * 1.5, 0.0)).rgb);
  float hR = luma(texture(uTexture, uv + vec2(texel.x * 1.5, 0.0)).rgb);
  float hU = luma(texture(uTexture, uv - vec2(0.0, texel.y * 1.5)).rgb);
  float hD = luma(texture(uTexture, uv + vec2(0.0, texel.y * 1.5)).rgb);

  // Mask normal bump on Vex's interior so Vex's face & eyes stay ultra-clean and readable!
  float pDist = length((uv - uPlayerMask.xy) * aspect);
  float playerBodyProtect = smoothstep(uPlayerMask.z * 0.85, uPlayerMask.z * 1.55, pDist);
  float bumpScale = mix(0.45, 2.85, playerBodyProtect);
  vec3 normal = normalize(vec3((hL - hR) * bumpScale, (hU - hD) * bumpScale, 1.0));

  // Sample 2D Shadow Occlusion (R = shadow visibility 0..1, GBA = soft emissive bounce)
  vec4 shadowSample = texture(uShadowTex, uv);
  float shadowVis = mix(1.0, shadowSample.a, playerBodyProtect);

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
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  int count = int(uLightCount + 0.5);

  for (int i = 0; i < 16; i++) {
    if (i >= count) break;
    vec4 lp = uLightPos[i];
    vec4 lc = uLightCol[i];
    bool isPlayerSrc = lc.w < 0.0;
    float intensity = abs(lc.w);

    vec2 delta = (lp.xy - uv) * aspect;
    float d2d = length(delta);
    if (d2d >= lp.w) continue;

    // Smooth physical inverse-square-like cubic window attenuation
    float normD = clamp(d2d / max(0.001, lp.w), 0.0, 1.0);
    float atten = (1.0 - normD * normD);
    atten *= atten;

    // STRICT ANTI-GLOW ON PLAYER: Vex's own light illuminates walls/platforms/enemies, ZERO self-whiteout!
    if (isPlayerSrc) {
      atten *= playerBodyProtect * shadowVis;
    } else {
      // External lights (lanterns, crystals, lasers, explosions) also don't wash out Vex's core
      atten *= mix(0.22, 1.0, playerBodyProtect);
    }

    vec3 lightVec = normalize(vec3(delta, lp.z));
    float ndotl = max(dot(normal, lightVec), 0.0);

    // Blinn-Phong metallic/wet bevel specular glint on edges!
    vec3 halfVec = normalize(lightVec + viewDir);
    float edgeMask = clamp(length(vec2(hL - hR, hU - hD)) * 3.2, 0.0, 1.0);
    float spec = pow(max(dot(normal, halfVec), 0.0), 26.0) * edgeMask * 0.65;

    diffuseAccum += lc.rgb * (ndotl * intensity * atten);
    specAccum += lc.rgb * (spec * intensity * atten);
  }

  // Physically shaded color: Albedo * (Ambient + 3D Normal-Mapped Diffuse) + Crisp Bevel Specular!
  // Notice: Vex (where playerBodyProtect == 0) keeps 100% pure crisp un-washed sprite colors!
  vec3 litScene = albedo * mix(vec3(1.0), ambient + diffuseAccum * 0.88, playerBodyProtect) + specAccum * 0.42;

  // 7. Subtle Volumetric Diagonal Cavern Shaft God-Rays (background atmosphere only, masked off Vex!)
  float rayCoord = uv.x * 3.6 - uv.y * 1.15 + sin(uTime * 0.35) * 0.12;
  float rays = pow(0.5 + 0.5 * sin(rayCoord * 6.2831), 5.0) * (1.0 - smoothstep(0.05, 0.88, uv.y));
  vec3 rayCol = abs(uBiome - 3.0) < 0.5 ? vec3(1.0, 0.45, 0.15)
              : abs(uBiome - 1.0) < 0.5 ? vec3(0.4, 0.88, 1.0)
              : vec3(0.22, 0.85, 0.95);
  float bgMask = (1.0 - smoothstep(0.08, 0.32, luma(albedo))) * playerBodyProtect;
  vec3 col = litScene + rayCol * rays * 0.055 * bgMask;

  // 7b. Bloom: bright things spill into their surroundings. The blur comes free from the mip chain
  // of the scene, softened with four offset reads per level so no blocks show.
  if (uBloom > 0.01) {
    vec2 o3 = vec2(8.0 / 1200.0, 8.0 / 800.0);
    vec2 o5 = o3 * 3.6;
    vec3 near = (textureLod(uTexture, uv + o3, 3.0).rgb + textureLod(uTexture, uv - o3, 3.0).rgb
      + textureLod(uTexture, uv + vec2(o3.x, -o3.y), 3.0).rgb + textureLod(uTexture, uv + vec2(-o3.x, o3.y), 3.0).rgb) * 0.25;
    vec3 wide = (textureLod(uTexture, uv + o5, 5.0).rgb + textureLod(uTexture, uv - o5, 5.0).rgb
      + textureLod(uTexture, uv + vec2(o5.x, -o5.y), 5.0).rgb + textureLod(uTexture, uv + vec2(-o5.x, o5.y), 5.0).rgb) * 0.25;
    vec3 glow = near * near * 0.62 + wide * wide * 0.85;
    col += glow * uBloom * mix(0.12, 1.0, playerBodyProtect);
  }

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
  private quad: Mesh<Geometry, Shader> | null = null;
  private sceneSource: CanvasSource | null = null;
  private shadowSource: CanvasSource | null = null;
  private uniforms: UniformGroup | null = null;
  private lightPosData = new Float32Array(MAX_GPU_LIGHTS * 4);
  private lightColData = new Float32Array(MAX_GPU_LIGHTS * 4);

  /** Strength of the glow around bright things. 0 turns the pass off on slow machines. */
  public bloom = 0.85;
  private resolution = 1;

  public enabled = false;
  public initializing = false;

  init(
    displayCanvas: HTMLCanvasElement,
    sceneCanvas: HTMLCanvasElement,
    shadowCanvas: HTMLCanvasElement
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
          autoGenerateMipmaps: true,
        });
        this.shadowSource = new CanvasSource({
          resource: shadowCanvas,
          scaleMode: 'linear',
        });

        this.uniforms = new UniformGroup({
          uTime: { value: 0, type: 'f32' },
          uChroma: { value: 0, type: 'f32' },
          uGlitch: { value: 0, type: 'f32' },
          uBiome: { value: 0, type: 'f32' },
          uFever: { value: 0, type: 'f32' },
          uChrono: { value: 0, type: 'f32' },
          uBloom: { value: 0, type: 'f32' },
          uWave: { value: new Float32Array([0.5, 0.5, 0]), type: 'vec3<f32>' },
          uPlayerMask: { value: new Float32Array([0.5, 0.5, 0.032]), type: 'vec3<f32>' },
          uLightCount: { value: 0, type: 'f32' },
          uLightPos: { value: this.lightPosData, type: 'vec4<f32>', size: MAX_GPU_LIGHTS },
          uLightCol: { value: this.lightColData, type: 'vec4<f32>', size: MAX_GPU_LIGHTS },
        });

        const shader = new Shader({
          glProgram: GlProgram.from({ vertex: VERTEX, fragment: FRAGMENT, name: 'abyssal-light', preferredFragmentPrecision: 'highp' }),
          resources: {
            lightUniforms: this.uniforms,
            uTexture: this.sceneSource,
            uTextureSampler: this.sceneSource.style,
            uShadowTex: this.shadowSource,
            uShadowTexSampler: this.shadowSource.style,
          },
        });
        const geometry = new Geometry({
          attributes: { aPosition: [0, 0, 1, 0, 1, 1, 0, 1] },
          indexBuffer: [0, 1, 2, 0, 2, 3],
        });
        this.quad = new Mesh({ geometry, shader });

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

  /** The scene canvas was resized to `resolution` pixels per world unit. */
  resize(resolution: number): void {
    if (this.resolution === resolution && this.sceneSource?.resolution === resolution) return;
    this.resolution = resolution;
    this.sceneSource?.resize(W, H, resolution);
    this.renderer?.resize(W, H, resolution);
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

    const u = this.uniforms.uniforms as any;
    u.uTime = time;
    u.uChroma = chroma;
    u.uGlitch = glitch;
    u.uBiome = biomeIdx;
    u.uFever = feverActive ? 1.0 : 0.0;
    u.uChrono = chronoActive ? 1.0 : 0.0;

    u.uWave[0] = waveX;
    u.uWave[1] = waveY;
    u.uWave[2] = waveProg;

    u.uPlayerMask[0] = playerScreenX / W;
    u.uPlayerMask[1] = playerScreenY / H;
    u.uPlayerMask[2] = (playerRadiusPx / H) * 1.15;

    u.uLightCount = count;
    u.uBloom = this.bloom;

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
      // Negative intensity signals player light in GLSL so it never washes out Vex!
      this.lightColData[base + 3] = L.isPlayerLight ? -Math.abs(L.intensity) : Math.abs(L.intensity);
    }

    this.uniforms.update();
    this.renderer.render({ container: this.quad });
  }
}
