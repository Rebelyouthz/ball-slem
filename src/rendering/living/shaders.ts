/**
 * What makes a flat painting live. Everything happens in one pass over the picture, steered by a small map
 * with two tiles side by side. Left: depth, how soft it is (below half: jelly, above: fire), light. Right: depth
 * with what a bigger house adds, wet floor or saw blade, and which addition (or, on a cover, where the eyes are).
 */

/** The whole picture, or the pieces of it once the glass has been hit. */
export const PANE_VS = /* glsl */ `#version 300 es
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 aShard;
layout(location=2) in float aRim;
/** Seconds since the pieces came loose, where the blow landed, and how open the cracks are. */
uniform vec4 uBreak;
uniform float uShape;
out vec2 vP;
out vec3 vGlass;
vec3 turned(vec3 q, vec3 axis, float a) {
  float c = cos(a), s = sin(a);
  return q * c + cross(axis, q) * s + axis * dot(axis, q) * (1. - c);
}
void main() {
  vP = aPos * .5 + .5;
  vGlass = vec3(aRim, 0., 0.);
  vec4 at = vec4(aPos.x, -aPos.y, 0., 1.);
  if (uBreak.w > 0.) {
    vec2 wide = vec2(uShape, 1.);
    vec2 mid = aShard.xy * wide, off = (aPos - aShard.xy) * wide, away = mid - uBreak.yz * wide;
    float far = length(away), t = max(0., uBreak.x - far * .13 - aShard.z * .07);
    vec2 out2 = away / max(far, .05);
    vec3 axis = normalize(vec3(-out2.y + .8 * (aShard.w - .5), out2.x + .8 * (aShard.z - .5), 1.5 * (aShard.w - .5)) + vec3(1e-3));
    float a = t * (1.3 + 5.2 * aShard.w) + uBreak.w * .02 * (aShard.w - .5);
    vec3 q = turned(vec3(off * (1. - .012 * uBreak.w), 0.), axis, a), n = turned(vec3(0., 0., 1.), axis, a);
    vec3 m = vec3(mid + out2 * (uBreak.w * .006 * aShard.z + t * (.3 + 1.5 / (1. + 3. * far))), 0.);
    m.y += 2.7 * t * t - t * .5 * aShard.w;
    m.z = t * (.35 + 2. * aShard.z);
    q += m;
    at = vec4(q.x / uShape, -q.y, 0., max(.14, 1. - q.z * .34));
    vGlass = vec3(aRim, pow(abs(dot(n, normalize(vec3(.45, -.6, .66)))), 9.) * min(1., t * 7.), t);
  }
  gl_Position = at;
}`;

const NOISE = /* glsl */ `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}`;

/** `defines` picks what the picture has: EYES n, SAWS n, MORE for a room that grows. */
export const paneFs = (defines: string): string => /* glsl */ `#version 300 es
precision highp float;
precision highp int;
${defines}
in vec2 vP;
in vec3 vGlass;
out vec4 o;
uniform sampler2D uBase, uLife;
uniform vec4 uFit;
uniform vec2 uPan;
uniform float uTime, uAspect;
/** How much the jelly moves by itself, how hard it was just shaken, how fast liquids rise, how wet the floor is. */
uniform vec4 uSoft;
uniform vec4 uBreak;
uniform vec4 uFog;
/** Blur (as a mip level), brightness, glow, flicker. */
uniform vec4 uTone;
uniform vec4 uLamp[2];
uniform vec3 uLampTint[2];
${NOISE}
#ifdef EYES
uniform vec4 uEye[EYES];
/** How far shut, and where it looks. */
uniform vec3 uLid[EYES];
uniform vec3 uSkin[EYES];
#endif
#ifdef SAWS
/** Middle, radius, and which way it spins. */
uniform vec4 uSaw[SAWS];
#endif
#ifdef MORE
uniform sampler2D uMore;
uniform float uOn[7];
/** What is being put in: which one, how far it is from its place, how much of it is built. */
uniform vec4 uCome[3];
uniform vec4 uBox[7];
#endif

vec3 left(vec2 u) { return texture(uLife, vec2(clamp(u.x, .002, .998) * .5, u.y)).rgb; }
vec3 right(vec2 u) { return texture(uLife, vec2(.5 + clamp(u.x, .002, .998) * .5, u.y)).rgb; }

float depth(vec2 u) {
  float d = left(u).r;
#ifdef MORE
  vec3 r = right(u);
  d = mix(d, r.r, uOn[int(r.b * 7. + .5)]);
#endif
  return d;
}

vec3 paint(vec2 u) {
  if (uTone.x < .1) return texture(uBase, u).rgb;
  // A few soft taps, so the small picture inside the big one does not show its squares.
  vec2 s = vec2(1. / uAspect, 1.) * exp2(uTone.x) / 1100.;
  vec3 c = textureLod(uBase, u, uTone.x).rgb * .28;
  c += textureLod(uBase, u + s * vec2(.9, .4), uTone.x).rgb * .18;
  c += textureLod(uBase, u + s * vec2(-.4, .9), uTone.x).rgb * .18;
  c += textureLod(uBase, u + s * vec2(-.9, -.4), uTone.x).rgb * .18;
  return c + textureLod(uBase, u + s * vec2(.4, -.9), uTone.x).rgb * .18;
}

vec3 look(vec2 u) {
  vec3 c = paint(u);
#ifdef MORE
  vec4 m = uTone.x < .1 ? texture(uMore, u) : textureLod(uMore, u, uTone.x);
  float there = uOn[int(right(u).b * 7. + .5)];
  c = c * (1. - m.a * there) + m.rgb * there;
  for (int i = 0; i < 3; i++) {
    int k = int(uCome[i].x + .5);
    if (k == 0) continue;
    vec2 q = u - uCome[i].yz;
    if (int(right(q).b * 7. + .5) != k) continue;
    vec4 n = texture(uMore, q);
    float up = (uBox[k].w - q.y) / (uBox[k].w - uBox[k].y), edge = uCome[i].w * 1.08 - up;
    float on = smoothstep(0., .015, edge), weld = on * smoothstep(.07, 0., edge) * step(uCome[i].w, .995);
    // First a drawing of light, then the real thing from the floor up, with the seam still white hot.
    float grey = dot(n.rgb, vec3(.3, .6, .1)), lines = .55 + .45 * sin(q.y * 700. - uTime * 9.);
    c += vec3(.25, .85, 1.) * (1. - on) * (.1 * n.a + grey) * lines * .75 * smoothstep(0., .08, uCome[i].w);
    c = c * (1. - n.a * on) + (n.rgb + vec3(2.4, 1.25, .45) * n.a * weld * (.6 + noise(q * 90. + uTime * 14.))) * on;
  }
#endif
  return c;
}

void main() {
  float t = uTime;
  vec2 u0 = vP * uFit.xy + uFit.zw, u = u0, pan = uPan * vec2(.014, .014 * uAspect);
  for (int i = 0; i < 3; i++) u = u0 + pan * (depth(u) - .32);
  vec3 A = left(u), B = right(u);
  float goo = smoothstep(.06, .44, A.g) * (1. - smoothstep(.52, .62, A.g)), fire = smoothstep(.54, .95, A.g);
  vec2 q = vec2(u.x * uAspect, u.y), tall = vec2(1. / uAspect, 1.);

  vec2 jelly = vec2(sin(q.y * 13. + t * 2.1) + .5 * sin(q.y * 23. - t * 3.3 + q.x * 7.), sin(q.x * 11. + t * 1.7) + .5 * cos(q.x * 21. + t * 2.9)) * .0019 * uSoft.x;
  jelly += vec2(sin(q.y * 16. + t * 19.), cos(q.x * 14. + t * 17.)) * .012 * uSoft.y;
  u += goo * jelly * tall;
  float wet = B.g * uSoft.w;
  u += wet * vec2((noise(vec2(q.x * 7., q.y * 70. - t * .8)) - .5) * .011, (noise(vec2(q.x * 10. + t * .3, q.y * 36.)) - .5) * .007) * tall;

#ifdef EYES
  int eye = 0;
  vec2 e = vec2(9.);
  for (int i = 0; i < EYES; i++) {
    vec2 f = (u - uEye[i].xy) / uEye[i].zw;
    if (dot(f, f) < dot(e, e)) { e = f; eye = i; }
  }
  float inEye = B.b * step(dot(e, e), 2.2);
  u -= uLid[eye].yz * uEye[eye].zw * .24 * inEye * (1. - smoothstep(.35, .95, length(e)));
#endif

  // Things that keep moving are drawn twice, half a step apart, and one takes over while the other jumps back.
  vec2 flow = vec2(0.);
  float pace = .7;
  flow += fire * vec2((noise(vec2(q.x * 15., q.y * 9. + t * 2.6)) - .5) * .05, .055 + .03 * noise(vec2(q.x * 21., t * 1.3)));
  if (fire > .02) pace = 1.7;
#ifdef MORE
  flow += goo * uSoft.z * vec2((noise(vec2(q.x * 12., q.y * 12. + t * .4)) - .5) * .02, .02);
#endif
  float k = fract(t * pace + noise(q * 3.) * .6 * step(.02, fire));
  vec2 one = u + flow * tall * (k - .5), two = u + flow * tall * (fract(k + .5) - .5);
#ifdef SAWS
  float blade = smoothstep(.4, .75, B.g);
  if (blade > 0.) {
    k = fract(t * 2.3);
    for (int i = 0; i < SAWS; i++) {
      vec2 r = (u - uSaw[i].xy) * vec2(uAspect, 1.);
      if (length(r) > uSaw[i].z * 1.16) continue;
      float a = .42 * uSaw[i].w * (k - .5), b = .42 * uSaw[i].w * (fract(k + .5) - .5);
      one = uSaw[i].xy + vec2(r.x * cos(a) - r.y * sin(a), r.x * sin(a) + r.y * cos(a)) * tall;
      two = uSaw[i].xy + vec2(r.x * cos(b) - r.y * sin(b), r.x * sin(b) + r.y * cos(b)) * tall;
    }
    one = mix(u, one, step(.5, blade));
    two = mix(u, two, step(.5, blade));
  }
  bool moves = blade > .5 || dot(flow, flow) > 1e-7;
#else
  bool moves = dot(flow, flow) > 1e-7;
#endif
  vec3 c = moves ? mix(look(one), look(two), abs(1. - 2. * k)) : look(u);

#ifdef EYES
  float shut = uLid[eye].x;
  if (shut > .01 && inEye > .02) {
    float lid = mix(-1.25, 1.12, shut) + .2 * e.x * e.x * (1. - 2. * shut);
    vec3 skin = uSkin[eye] * (1.08 - .22 * smoothstep(-1., lid + .02, e.y));
    c = mix(c, skin, inEye * smoothstep(.03, -.03, e.y - lid));
    c = mix(c, vec3(.01, .035, .03), inEye * smoothstep(.13, .06, abs(e.y - lid)));
  }
#endif

  // Lamps never burn quite evenly.
  float n = noise(vec2(q.x * 3.1 + q.y * 2.3, t * 2.4)) + .5 * noise(vec2(q.x * 9. - q.y * 6. + 7., t * 7.3)) - .75;
  c *= 1. + A.b * n * uTone.w;
  vec2 s = tall * .021;
  vec3 glow = (textureLod(uBase, u + s, 5.).rgb + textureLod(uBase, u - s, 5.).rgb + textureLod(uBase, u + vec2(s.x, -s.y), 5.).rgb + textureLod(uBase, u + vec2(-s.x, s.y), 5.).rgb) * .25;
  c += max(vec3(0.), glow - .2) * uTone.z * (.8 + .5 * n);

  float far = smoothstep(.42, .02, depth(u));
  float mist = noise(vec2(q.x * 2.6 + t * .05, q.y * 3.1 + t * .11)) * .65 + noise(vec2(q.x * 6.3 - t * .08, q.y * 6.8 + t * .19)) * .35;
  c += uFog.rgb * uFog.a * far * smoothstep(.34, .85, mist) * (1. - c);

  for (int i = 0; i < 2; i++) {
    if (uLamp[i].w <= 0.) continue;
    float d = length((u - uLamp[i].xy) * vec2(uAspect, 1.)) / uLamp[i].z;
    float near = exp(-d * d * 2.2) * uLamp[i].w;
    c = c * (1. + uLampTint[i] * near * 1.6) + uLampTint[i] * near * .1;
  }

  vec2 v = vP - .5;
  c *= uTone.y * (1. - dot(v, v) * .55);

  if (uBreak.w > 0.) {
    float line = smoothstep(.95, 1., vGlass.x) * min(1., uBreak.w);
    c = c * (1. - .4 * line) + vec3(.75, 1., .92) * (line * .75 + vGlass.y * .8);
    c *= 1. - smoothstep(.75, 1.25, vGlass.z);
  }
  // Half a step of noise, so dark gradients never show their bands.
  c += (hash(gl_FragCoord.xy + fract(t) * 61.) - .5) / 255.;
  o = vec4(max(c, 0.), 1.);
}`;

/** Sparks, drips, bubbles, steam and dust. Where each one is follows from the time alone, so nothing is ever stored. */
export const BIT_VS = /* glsl */ `#version 300 es
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 aFrom;
layout(location=2) in vec4 aWay;
layout(location=3) in vec4 aKind;
layout(location=4) in vec4 aTint;
layout(location=5) in vec4 aSeed;
uniform vec4 uFit;
uniform vec2 uPan;
uniform float uTime, uAspect, uShow;
uniform float uOn[7];
out vec2 vC;
out vec4 vTint;
flat out float vKind;
void main() {
  float life = aKind.x * (.65 + .7 * aSeed.z), clock = uTime / life + aSeed.x, n = floor(clock), age = fract(clock), s = age * life;
  vec2 r = fract(aSeed.yw + n * vec2(.6180339, .7548776)), r2 = fract(r.yx * 7.31 + aSeed.x);
  bool streak = aKind.z == 1.;
  // Sparks have a wind of their own, everything lighter sways instead.
  vec2 v = vec2(aWay.x * (r2.x * 2. - 1.) + (streak ? aWay.w : 0.), aWay.y * (.55 + .9 * r2.y));
  vec2 tall = vec2(1. / uAspect, 1.);
  vec2 way = v * s + vec2(streak ? 0. : sin(s * (1.6 + 2.6 * r.x) + aSeed.y * 6.283) * aWay.w * (.25 + .75 * age), .5 * aWay.z * s * s);
  vec2 speed = v + vec2(0., aWay.z * s);
  vec2 p = aFrom.xy + (r - .5) * aFrom.zw + way * tall;
  p -= uPan * vec2(.014, .014 * uAspect) * .25;
  float size = aKind.y * (.55 + .9 * r2.x), kind = aKind.z;
  vec2 c = aCorner * size;
  if (streak) {
    vec2 d = normalize(speed + vec2(1e-4)), l = aCorner * size * vec2(1. + length(speed) * 9., .8);
    c = d * l.x + vec2(-d.y, d.x) * l.y;
  } else if (kind == 3.) c *= .5 + 1.3 * age;
  else if (kind == 4.) {
    vec2 d = normalize(speed + vec2(0., 1e-3)), l = aCorner * size * vec2(1. + min(1.7, length(speed) * 1.3), .68);
    c = d * l.x + vec2(-d.y, d.x) * l.y;
  }
  vec2 at = ((p + c * tall - uFit.zw) / uFit.xy) * 2. - 1.;
  gl_Position = vec4(at.x, -at.y, 0., 1.);
  float fade = smoothstep(0., kind == 4. ? .02 : .14, age) * smoothstep(1., kind == 1. ? .35 : .62, age);
  if (kind == 0.) fade *= .55 + .45 * sin(uTime * (3. + 6. * r.x) + aSeed.w * 40.);
  vTint = vec4(aTint.rgb, aTint.a * fade * uShow * uOn[int(aKind.w + .5)]);
  vC = aCorner;
  vKind = kind;
}`;

export const BIT_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vC;
in vec4 vTint;
flat in float vKind;
out vec4 o;
void main() {
  float r = length(vC), a, solid = 0.;
  if (vKind == 2.) a = smoothstep(1., .9, r) * (.16 + .84 * smoothstep(.6, .95, r)) + smoothstep(.3, .1, length(vC - vec2(-.35, -.35)));
  else if (vKind == 3.) a = pow(max(0., 1. - r), 1.6) * .5;
  else if (vKind == 4.) { a = smoothstep(1., .82, r); solid = .85; }
  else if (vKind == 1.) a = exp(-(vC.x * vC.x * 3. + vC.y * vC.y * 5.));
  else a = exp(-r * r * 5.) + .5 * exp(-r * r * 26.);
  vec3 c = vTint.rgb;
  if (vKind == 4.) c = mix(c * .55, c * 1.25, smoothstep(.7, -.5, vC.x + vC.y)) + smoothstep(.34, .1, length(vC - vec2(-.3, -.25)));
  a *= vTint.a;
  o = vec4(c * a, a * solid);
}`;
