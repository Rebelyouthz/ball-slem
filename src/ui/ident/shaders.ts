/**
 * What the logo is lit with. The painting stays as it is: the shaders add what a painting cannot do, light that
 * moves over metal, heat that fades, and a wet floor underneath.
 */

/** The logo is a net of pieces: so many across and down, with two in every mesh. */
export const SHARDS = { across: 14, down: 9 } as const;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;

/** A photographer's studio: a soft box above, a tall lamp that wanders, and warm light from the floor. */
const STUDIO = `
uniform float uLamp;
vec3 studio(vec3 r) {
  float top = smoothstep(.18, .85, r.y);
  float lamp = exp(-pow((r.x - uLamp) * 4.2, 2.)) * smoothstep(-.75, .1, r.y);
  float edge = exp(-pow((r.x - uLamp - .34) * 13., 2.)) * .55;
  float low = smoothstep(-.05, -.8, r.y);
  return vec3(.035, .04, .05) + vec3(.62, .66, .74) * top + vec3(1.9, 1.72, 1.42) * (lamp + edge) + vec3(.6, .22, .08) * low;
}
`;

export const SCREEN_VS = `${HEAD}
out vec2 vUv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2. - 1., 0, 1); }`;

/** Smoke, the rays behind the logo, and the wet floor with the logo in it. */
export const ROOM_FS = `${HEAD}
in vec2 vUv; out vec4 o;
uniform sampler2D uLogo;
uniform vec2 uRes; uniform vec4 uBox; uniform float uFloor, uScale, uTime, uGlow, uLit, uFlash;
uniform vec4 uRings[8]; uniform float uGreen, uVolt; uniform vec2 uTurn;
${NOISE}
/** One bolt from high above down to a point. A new shape for every seed. */
float bolt(vec2 p, vec2 from, vec2 to, float seed) {
  vec2 way = to - from; float len = length(way), t = dot(p - from, way) / (len * len);
  if (t < 0. || t > 1.) return 0.;
  float side = dot(p - from, vec2(-way.y, way.x)) / len;
  float bend = (noise(vec2(t * 6., seed)) - .5) * .34 + (noise(vec2(t * 19., seed + 9.)) - .5) * .12 + (noise(vec2(t * 60., seed + 4.)) - .5) * .035;
  bend *= smoothstep(0., .12, t) * smoothstep(1., .82, t);
  float d = abs(side - bend * len * .55);
  // A branch that leaves it on the way and never arrives.
  float off = abs(side - (bend * .55 + (t - .35) * (hash(vec2(seed, 2.)) - .5) * 1.3 + (noise(vec2(t * 30., seed + 2.)) - .5) * .06) * len);
  return .0035 / (d + .0022) + step(.35, t) * .0014 / (off + .0022) * smoothstep(1., .45, t);
}
void main() {
  vec2 p = vec2(vUv.x, 1. - vUv.y) * uRes;
  vec2 c = uBox.xy + uBox.zw * .5;
  float unit = uBox.z;
  bool wet = p.y > uFloor;
  float down = wet ? p.y - uFloor : 0.;
  // The floor is seen at a flat angle, so a ring in it is an ellipse.
  vec2 bend = vec2(0); float shine = 0.;
  if (wet) {
    for (int i = 0; i < 8; i++) {
      vec4 g = uRings[i];
      if (g.w <= 0.) continue;
      vec2 q = vec2(p.x - g.x, (p.y - g.y) * 3.4);
      float r = length(q), at = g.z * unit * .42, off = (r - at) / (unit * .012);
      float w = sin(off * 1.9) * exp(-off * off * .09) * g.w * exp(-g.z * 1.7);
      bend += (q / max(r, 1.)) * w; shine += max(0., w);
    }
    bend += vec2(noise(p * .035 + uTime * .5) - .5, noise(p * vec2(.02, .09) - uTime * .4) - .5) * (.35 + down / unit * 5.);
  }
  vec2 s = wet ? vec2(p.x, uFloor - down) + bend * unit * .012 : p;
  vec2 d = (s - c) / unit;
  float r = length(d * vec2(1., 1.35));
  float smoke = fbm(d * 3.1 + vec2(uTime * .05, uTime * -.11));
  smoke *= fbm(d * 6.3 - vec2(uTime * .08, uTime * .05) + 4.7) * 1.7;
  vec3 warm = mix(vec3(1., .33, .1), vec3(.1, 1., .38), uGreen), blaze = mix(vec3(.8, .62, .45), vec3(.3, .95, .5), uGreen);
  vec3 col = vec3(.003, .0024, .0032) + warm * .022 * exp(-r * r * 4.) * (.35 + uLit);
  col += (warm * (.085 * uLit + .8 * uGlow) + blaze * uFlash) * smoke * smoke * 1.5 * exp(-r * 2.6);
  float a = atan(d.y, d.x);
  float rays = noise(vec2(a * 5.5 + uTime * .13, uTime * .2)) * noise(vec2(a * 13. - uTime * .1, 3.));
  col += mix(vec3(1., .55, .25), vec3(.25, 1., .5), uGreen) * rays * exp(-r * 1.9) * smoothstep(.08, .5, r) * (.045 * uLit + .6 * uGlow + .75 * uFlash);
  if (uVolt > .01) {
    float beat = floor(uTime * 8.), z = 0.;
    for (float i = 0.; i < 3.; i++) {
      float s1 = hash(vec2(beat, i)), s2 = hash(vec2(beat, i + 5.));
      z += bolt(d, vec2((s1 - .5) * 1.9, -c.y / unit - .1), vec2((i - 1.) * .36 + (s2 - .5) * .1, -.16), beat * 3.7 + i * 11.) * (.4 + s2);
    }
    col += vec3(.32, .62, 1.5) * z * uVolt * .9 + vec3(.1, .2, .5) * uVolt * smoke * exp(-r * 1.4);
  }
  if (wet) {
    float base = c.y + uBox.w * uScale * .5;
    vec2 uv = vec2((s.x - c.x) / (uBox.z * uScale * uTurn.x) + .5, 1. - (base - s.y) / (uBox.w * uScale * uTurn.y));
    float far = down / uBox.w;
    vec4 m = vec4(0);
    if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) m = textureLod(uLogo, uv, 1.6 + far * 9.);
    vec3 seen = m.rgb * m.rgb; seen = mix(seen, dot(seen, vec3(.5, .4, .1)) * vec3(.15, 1.5, .6), uGreen);
    vec3 mirror = seen * (.95 * uLit) + (m.a * .12 + dot(m.rgb, vec3(.5, .9, .2))) * mix(vec3(1., .3, .06), vec3(.1, 1., .4), uGreen) * uGlow * .9;
    col = col * .5 + mirror * exp(-far * 3.1) * .7;
    col += mix(vec3(1., .62, .34), vec3(.4, 1., .6), uGreen) * shine * (.1 + .3 * uGlow) * exp(-far * 1.5);
    col += warm * .05 * exp(-down / (unit * .012)) * (.3 + uLit + uGlow * 2.);
  }
  o = vec4(col, 1);
}`;

/** The corners are worked out beforehand, because the light and the floor need to know them too. */
export const LOGO_VS = `${HEAD}
uniform vec3 uAt[4]; uniform float uJoin, uTime, uAspect;
out vec2 vUv; out vec3 vRim; out float vLoose;
const vec2 GRID = vec2(${SHARDS.across}., ${SHARDS.down}.);
float rnd(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/** The corners of the net are pushed about, so that no two pieces are alike. Whoever is on the edge stays there. */
vec2 knot(vec2 g) {
  vec2 inner = step(.5, g) * step(g, GRID - .5);
  return (g + (vec2(rnd(g + 3.1), rnd(g + 8.7)) - .5) * .72 * inner) / GRID;
}
vec3 onto(vec2 q) { return uAt[0] + (uAt[1] - uAt[0]) * q.x + (uAt[2] - uAt[0]) * q.y; }
void main() {
  int tri = gl_VertexID / 3, k = gl_VertexID % 3, cell = tri / 2;
  vec2 g = vec2(cell % ${SHARDS.across}, cell / ${SHARDS.across});
  bool low = tri % 2 == 1;
  vec2 a = knot(g + (low ? vec2(1, 1) : vec2(0, 0))), b = knot(g + vec2(1, 0)), c = knot(g + vec2(0, 1));
  vec2 q = k == 0 ? a : k == 1 ? b : c, mid = (a + b + c) / 3.;
  float r1 = rnd(g + (low ? 31. : 0.)), r2 = rnd(g * 1.7 + (low ? 5. : 19.)), r3 = rnd(g * 2.3 + (low ? 11. : 7.));
  // The ones furthest out come last, and all of them are home when the blow falls.
  float far = length((mid - .5) * vec2(1., .8));
  float late = .08 + far * .42 + r1 * .3, home = clamp((uJoin - late) / (1. - late), 0., 1.);
  float away = 1. - home * home * (3. - 2. * home);
  away *= away;
  vRim = vec3(k == 0, k == 1, k == 2); vLoose = away; vUv = q * 1.16 - .08;
  if (away < .0005) { vec3 p = onto(q); gl_Position = vec4(p.xy, 0, p.z); return; }
  // Each one tumbles around its own middle on the way in, from in front of us and from far behind.
  float turn = away * (4. + r1 * 9.) * (r2 < .5 ? -1. : 1.), tip = away * (3. + r3 * 8.);
  vec3 d = vec3((q - mid) * vec2(1., uAspect), 0);
  d.xy = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * d.xy;
  d.yz = mat2(cos(tip), sin(tip), -sin(tip), cos(tip)) * d.yz;
  vec2 out_ = (mid - .5) + (vec2(r1, r2) - .5) * .5;
  float swirl = away * 1.9 * (.6 + r3);
  vec2 go = mat2(cos(swirl), sin(swirl), -sin(swirl), cos(swirl)) * out_ * away * 2.3;
  float z = d.z + away * mix(-1.15, 2.6, r2);
  vec2 at = mid + d.xy / vec2(1., uAspect) + go;
  vec3 p = onto(at), m = onto(vec2(.5));
  float near = max(.12, 1. + z / 1.9);
  gl_Position = vec4(p.xy + m.xy / m.z * (near - 1.), 0, p.z + near - 1.);
}`;

export const SPRITE_VS = `${HEAD}
uniform vec3 uAt[4];
out vec2 vUv;
void main() { vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec3 p = uAt[gl_VertexID]; gl_Position = vec4(p.xy, 0, p.z); }`;

/** Vex himself, or what the wet floor shows of him. */
export const SPRITE_FS = `${HEAD}
in vec2 vUv; out vec4 o;
uniform sampler2D uPic; uniform float uWet, uTime, uFlash;
${NOISE}
void main() {
  vec2 uv = vUv;
  if (uWet > .5) uv += (vec2(noise(uv * vec2(3., 14.) + uTime * .8), noise(uv * vec2(5., 11.) - uTime)) - .5) * .05 * (1.2 - uv.y);
  vec4 t = texture(uPic, uv);
  vec3 c = t.rgb / max(t.a, .004);
  c *= c * (1.05 + uFlash * .8);
  float a = t.a * (uWet > .5 ? .42 * smoothstep(.1, 1., uv.y) : 1.);
  o = vec4(c * a, a);
}`;

export const LOGO_FS = `${HEAD}
in vec2 vUv; in vec3 vRim; in float vLoose; out vec4 o;
uniform float uJoin, uVolt;
uniform sampler2D uLogo, uMap;
uniform vec2 uTilt; uniform float uTime, uSince, uTrace, uFill, uPulse, uLit, uRelief, uGoo, uBehind;
uniform vec4 uDrips[14]; uniform float uSag[14];
${NOISE}
${STUDIO}
vec3 ember(float t) {
  return vec3(1., .075, .008) * smoothstep(.04, .42, t) * .8 + vec3(1., .3, .035) * smoothstep(.34, .78, t) * 1.5 + vec3(1., .74, .36) * smoothstep(.74, 1.2, t) * 1.7;
}
void main() {
  vec2 uv = vUv;
  // The painted drips are real: they sag, let go and spring back.
  for (int i = 0; i < 14; i++) {
    vec4 d = uDrips[i];
    float side = abs(uv.x - d.x) / d.y;
    if (side > 1.9 || uv.y < d.z) continue;
    float len = d.w - d.z, s = uSag[i] * smoothstep(1.9, .95, side) * smoothstep(d.w + len * .9, d.w + len * .35, uv.y);
    uv.y = d.z + (uv.y - d.z) / (1. + s);
  }
  float h = texture(uMap, uv).b;
  uv += vec2(uTilt.x, -uTilt.y) * (h - .45) * .055 * uRelief;
  vec4 t = texture(uLogo, uv);
  float inside = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
  float al = t.a * inside;
  if (al < .003) { o = vec4(0); return; }
  vec3 c = t.rgb / max(t.a, .004);
  vec3 m = texture(uMap, uv).rgb;
  vec2 slope = (m.rg * 2. - 1.) * uRelief;
  vec3 n = normalize(vec3(slope.x + sin(uTilt.x), -slope.y - sin(uTilt.y), 1.06 - min(1., dot(slope, slope)) * .55));
  float top = max(c.r, max(c.g, c.b)), sat = (top - min(c.r, min(c.g, c.b))) / (top + .02), warm = c.g / (c.r + .02);
  float red = smoothstep(.5, .78, sat) * (1. - smoothstep(.27, .43, warm)) * smoothstep(.07, .2, top);
  float gold = smoothstep(.3, .55, sat) * smoothstep(.36, .5, warm);
  float steel = max(0., 1. - red - gold);
  vec3 base = c * c;
  // The enamel is poured in from below.
  float wave = .004 * sin(uv.x * 46. + uTime * 7.) + .003 * sin(uv.x * 91. - uTime * 9.);
  float level = uv.y + wave - uFill, full = smoothstep(-.004, .004, level);
  vec3 r = reflect(vec3(0, 0, -1), n);
  vec3 env = studio(r);
  float bright = dot(base, vec3(.3, .6, .1));
  float worn = mix(.3, 1., smoothstep(.01, .22, bright));
  float up = max(0., dot(n, normalize(vec3(uLamp * .8, .55, .75))));
  vec3 col = base * (.36 + .62 * up);
  col += env * (gold * vec3(1., .66, .22) * (.1 + base * .85) + steel * vec3(.62, .64, .68) * .24) * worn;
  // Red glass: colour from within and a clear coat on top.
  float coat = .05 + .8 * pow(1. - n.z, 3.);
  vec3 glass = base * (.75 + .6 * up) + env * coat + vec3(1.2, .02, .03) * base.r * uPulse * 1.6;
  glass = mix(vec3(.012, .002, .003) + env * .02, glass, full);
  glass += vec3(1.6, .22, .1) * exp(-abs(level) * 150.) * step(.02, uFill) * step(uFill, .985);
  col = mix(col, glass, red);
  col *= uLit;
  // Before the blow only the edges are there, drawn by something that burns.
  float edge = smoothstep(.12, .75, length(slope)) + (1. - smoothstep(.2, .95, al)) * .8;
  float q = abs(uv.x - .5) * 1.25 + abs(uv.y - .46) * .55;
  float lead = exp(-pow((q - uTrace) * 17., 2.)), drawn = smoothstep(uTrace, uTrace - .22, q);
  float dark = 1. - smoothstep(0., .1, uSince);
  float flick = .75 + .5 * noise(uv * 60. + uTime * 5.);
  col += (vec3(1., .32, .05) * lead * 4.4 + vec3(1., .1, .014) * drawn * (.1 + .75 * pow(noise(uv * vec2(9., 7.) + uTime * vec2(1.3, -2.1)), 2.))) * edge * flick * dark;
  // Every piece is torn off at the edges and still glows there, and the seams are the last thing to go cold.
  float rim = min(vRim.x, min(vRim.y, vRim.z)), wide_ = fwidth(rim);
  float seam = 1. - smoothstep(0., .02 + wide_ * 1.6, rim);
  float broken = uJoin < 1. ? (uSince < 0. ? 1. : min(1., (1. - uJoin) * 5.)) : 0.;
  float weld = max(broken * (.35 + .65 * vLoose), exp(-uSince * 2.4) * step(0., uSince));
  if (uJoin < 1.) {
    float glint = pow(max(0., sin(vLoose * 34. + vUv.x * 9.)), 24.);
    col += broken * base * (.35 + glint * 3.5) * smoothstep(0., .02, vLoose) + broken * ember(.55 + .5 * vLoose) * .05;
  }
  col += vec3(1., .42, .08) * seam * weld * 2.6;
  // White hot from the blow. The middle and the grooves hold the heat the longest.
  if (uSince > 0.) {
    float away = length((uv - vec2(.5, .47)) * vec2(1.7, 1.25));
    float groove = 1. - m.b;
    float heat = exp(-uSince * (1.05 + away * 1.5)) * 1.28 + (noise(uv * vec2(34., 22.) + uTime * .3) - .5) * .22 * exp(-uSince * .9);
    heat += groove * .16 * exp(-uSince * .8) - .02;
    heat *= mix(1., .62, steel) * mix(1., .35, red * full);
    col = mix(col, col * .35, clamp(heat, 0., .8)) + ember(heat) * (.16 + .95 * worn * (.35 + .65 * smoothstep(.05, .75, bright + gold * .3)));
  }
  // Whatever the lightning left behind crawls over the edges of the metal.
  if (uVolt > .01) {
    float crawl = abs(fbm(uv * vec2(7., 5.) + vec2(uTime * 1.7, -uTime * 2.3)) - .47);
    col += vec3(.35, .75, 1.5) * uVolt * (exp(-crawl * 95.) * 2.6 + edge * .12);
  }
  // Nobody was meant to see the back of it: bare iron.
  if (uBehind > .5) col = (vec3(.05, .055, .06) + env * .3) * (.25 + .75 * h) * uLit;
  // And then the slime, from where Vex hit and outwards. It hangs down where it has run the furthest.
  if (uGoo > 0.) {
    float far = length((uv - vec2(.5, .46)) * vec2(1.7, 1.15));
    float run = max(0., uv.y - .4) * pow(noise(vec2(uv.x * 31., 2.)), 2.) * 1.5;
    float edge_ = uGoo - far - (fbm(uv * vec2(8., 5.5) + 3.) - .5) * .62 + run * smoothstep(0., .6, uGoo);
    float goo = smoothstep(0., .025, edge_);
    if (goo > 0.) {
      // It fills the grooves and rounds off the edges, and it moves downwards all the time.
      vec2 q = uv * vec2(26., 9.) - vec2(0, uTime * .55);
      float e = .06, f = noise(q), fx = noise(q + vec2(e, 0)) - f, fy = noise(q + vec2(0, e)) - f;
      vec2 soft = (textureLod(uMap, uv, 2.2).rg * 2. - 1.) * uRelief * .95 - vec2(fx, -fy) / e * .16;
      soft += vec2(0, .8) * exp(-edge_ * 26.) ;
      vec3 k = normalize(vec3(soft.x + sin(uTilt.x), -soft.y - sin(uTilt.y), 1.));
      vec3 kr = reflect(vec3(0, 0, -1), k), kenv = studio(kr);
      float kup = max(0., dot(k, normalize(vec3(uLamp * .8, .55, .75))));
      vec3 paint = gold * vec3(.085, .62, .07) + red * vec3(.0, .055, .03) + steel * vec3(.0015, .022, .013);
      paint *= mix(1., .55, uBehind);
      vec3 jelly = paint * (.25 + 1.1 * kup) * (.45 + .9 * h) + vec3(.2, 1., .4) * .07 * pow(1. - k.z, 2.);
      jelly += dot(kenv, vec3(.33)) * vec3(.55, 1., .7) * (.012 + .2 * pow(1. - k.z, 2.5)) * (.35 + gold) + vec3(.9, 1., .95) * pow(max(0., dot(k, normalize(vec3(-.38, .55, .74)))), 70.) * (.5 + gold);
      jelly += vec3(.3, 1., .55) * exp(-edge_ * 34.) * .55;
      col = mix(col, jelly * uLit, goo);
    }
  }
  o = vec4(col * al, al);
}`;

export const SPECK_VS = `${HEAD}
layout(location = 0) in vec4 aPlace; layout(location = 1) in vec4 aColor; layout(location = 2) in vec2 aKind;
uniform vec2 uRes;
out vec2 vAt; out vec4 vColor; flat out vec2 vKind;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vec2 half_ = aPlace.z * (aKind.x < .5 ? vec2(1. + aKind.y, 1.) : aKind.x < 1.5 ? vec2(1.1 + aKind.y, 1.15) : vec2(1));
  float s = sin(aPlace.w), c = cos(aPlace.w);
  vec2 l = q * half_, p = aPlace.xy + vec2(l.x * c - l.y * s, l.x * s + l.y * c);
  vAt = aKind.x > .5 && aKind.x < 1.5 ? l / aPlace.z : q; vColor = aColor; vKind = aKind;
  gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0, 1);
}`;

export const SPECK_FS = `${HEAD}
in vec2 vAt; in vec4 vColor; flat in vec2 vKind; out vec4 o;
${STUDIO}
void main() {
  if (vKind.x < .5) {
    // A spark: hot at the front, thin at the back.
    float a = exp(-vAt.y * vAt.y * 7.) * smoothstep(-1., .8, vAt.x) * smoothstep(1., .72, vAt.x);
    o = vec4(vColor.rgb * a * vColor.a, 0);
  } else if (vKind.x < 1.5) {
    // A drop of thick paint, round in front and drawn out behind.
    float st = vKind.y, cx = st * .5, x = vAt.x - cx;
    float back = clamp((vAt.x + 1. + st * .5) / (1. + st), 0., 1.);
    float wide = x > 0. ? sqrt(max(0., 1. - x * x)) : mix(pow(back, 1.6), sqrt(max(0., 1. - x * x)), step(st, .01));
    float y = vAt.y / max(wide, .02), aa = fwidth(vAt.y) / max(wide, .05);
    float al = (1. - smoothstep(1. - aa * 1.5, 1., abs(y))) * smoothstep(0., .04, wide);
    if (al <= 0.) discard;
    vec2 xy = vec2(x > 0. ? x : x * .35, y * (x > 0. ? wide : 1.));
    vec3 n = normalize(vec3(xy, sqrt(max(.03, 1. - dot(xy, xy)))));
    // Falling is along x here, so the light has to be turned with it: up is backwards.
    vec3 w = vec3(-n.y, -n.x, n.z), r = reflect(vec3(0, 0, -1), w), env = studio(r);
    float metal = step(.5, vColor.g / vColor.r), rim = pow(1. - n.z, 3.);
    vec3 b = vColor.rgb;
    vec3 col = b.g > b.r * 3. ? b * (.45 + .9 * n.z) + vec3(.2, 1., .5) * .2 * rim + env * vec3(.7, 1., .8) * (.06 + .4 * rim) : metal > .5 ? b * (.3 + .5 * n.z) + env * vec3(1., .7, .28) * .85 : b * (.25 + 1.1 * n.z * n.z) + env * (.07 + .7 * rim);
    col += vec3(1., .96, .9) * pow(max(0., dot(w, normalize(vec3(-.45, .62, .7)))), 60.) * 2.4;
    o = vec4(col * vColor.a, vColor.a) * al;
  } else if (vKind.x < 2.5) {
    // A glint on a lens: a core and a long thin cross.
    float d = dot(vAt, vAt);
    float core = exp(-d * 60.) + .16 * exp(-d * 9.);
    float ray = exp(-abs(vAt.y) * 95.) * exp(-abs(vAt.x) * 3.6) + exp(-abs(vAt.x) * 120.) * exp(-abs(vAt.y) * 6.5) * .6;
    o = vec4(vColor.rgb * (core + ray) * smoothstep(1., .55, sqrt(d)) * vColor.a, 0);
  } else {
    float a = exp(-dot(vAt, vAt) * 4.5) * smoothstep(1., .6, length(vAt)) * vColor.a;
    o = vec4(vColor.rgb * a, a * .6);
  }
}`;

export const DOWN_FS = `${HEAD}
in vec2 vUv; out vec4 o;
uniform sampler2D uTex; uniform vec2 uTexel; uniform float uKnee;
void main() {
  vec3 c = (texture(uTex, vUv + uTexel * vec2(-1, -1)).rgb + texture(uTex, vUv + uTexel * vec2(1, -1)).rgb + texture(uTex, vUv + uTexel * vec2(-1, 1)).rgb + texture(uTex, vUv + uTexel * vec2(1, 1)).rgb) * .25;
  float l = max(c.r, max(c.g, c.b));
  if (uKnee > 0.) c *= smoothstep(uKnee * .5, uKnee * 1.6, l);
  o = vec4(min(c, vec3(12)), 1);
}`;

export const UP_FS = `${HEAD}
in vec2 vUv; out vec4 o;
uniform sampler2D uTex; uniform vec2 uTexel;
void main() {
  vec2 t = uTexel;
  vec3 c = texture(uTex, vUv).rgb * 4.;
  c += (texture(uTex, vUv + vec2(t.x, 0)).rgb + texture(uTex, vUv - vec2(t.x, 0)).rgb + texture(uTex, vUv + vec2(0, t.y)).rgb + texture(uTex, vUv - vec2(0, t.y)).rgb) * 2.;
  c += texture(uTex, vUv + t).rgb + texture(uTex, vUv - t).rgb + texture(uTex, vUv + vec2(t.x, -t.y)).rgb + texture(uTex, vUv + vec2(-t.x, t.y)).rgb;
  o = vec4(c / 16., 1);
}`;

/** The lens: glow, the ring of pressure from the blow, a little colour fringe, film curve, dark corners and grain. */
const LENS = `
uniform sampler2D uScene, uBloom;
uniform vec2 uRes, uHit; uniform float uRing, uFringe, uTime, uFade, uUnit, uShaft;
vec3 film(vec3 x) { x *= .92; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 lens(vec2 uv) {
  vec2 px = uv * uRes, d = px - uHit;
  float r = length(d), off = (r - uRing * uUnit * 1.25) / (uUnit * .085);
  float push = uRing > 0. ? exp(-off * off) * sin(off * 2.4) * exp(-uRing * 2.6) * .026 : 0.;
  uv += d / max(r, 1.) * push * vec2(uRes.y / uRes.x, 1);
  vec2 f = (uv - .5) * uFringe * .011;
  vec3 c = uFringe > .01 ? vec3(texture(uScene, uv + f).r, texture(uScene, uv).g, texture(uScene, uv - f).b) : texture(uScene, uv).rgb;
  c += texture(uBloom, uv).rgb * .2;
  if (uShaft > .01) {
    // Light that is dragged out from the middle through the holes in the logo, and a wide streak like in a cinema lens.
    vec2 hit = uHit / uRes, go = (hit - uv) * .115, at = uv + go * .6 * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 s = vec3(0); float w = 1.;
    for (int i = 0; i < 8; i++) { s += texture(uBloom, at).rgb * w; at += go; w *= .84; }
    vec3 k = vec3(0);
    for (float i = -4.; i <= 4.; i++) k += texture(uBloom, uv + vec2(i * .035, 0)).rgb * exp(-i * i * .09);
    c += (max(vec3(0), s * .05 - .012) + k * vec3(.35, .55, 1.) * .045 * exp(-abs(uv.y - hit.y) * 9.)) * uShaft;
  }
  vec2 v = uv - .5;
  c *= 1. - dot(v, v) * .72;
  c = pow(film(c), vec3(1. / 2.2));
  float g = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
  return (c + (g - .5) * .022) * uFade;
}
`;

export const LENS_FS = `${HEAD}
in vec2 vUv; out vec4 o;
${LENS}
void main() { o = vec4(lens(vUv), 1); }`;

/** Slime runs down over the glass. What is behind it bends and turns green, until there is nothing behind it. */
export const SLIME_FS = `${HEAD}
in vec2 vUv; out vec4 o;
${LENS}
uniform float uFront, uBack, uSurge, uCovered, uSwell, uTear; uniform vec4 uBlobs[7];
uniform sampler2D uWord, uPuff; uniform vec4 uWordBox; uniform vec2 uWordUp;
${NOISE}
float fingers(float x, float seed, float reach) {
  float n = max(6., floor(uRes.x / 92. + .5)), u = x / uRes.x * n + seed * 5., sum = 0.;
  float i = floor(u);
  // A round tip on a wide neck, one for every step along the edge.
  for (float k = -1.; k <= 1.; k++) {
    float id = i + k, long_ = .16 + .84 * pow(hash(vec2(id, seed)), 1.4), at = .5 + (hash(vec2(id, seed + 7.)) - .5) * .5;
    float d = (u - id - at) / (.3 + .2 * hash(vec2(id, seed + 3.)));
    sum = max(sum, long_ * exp(-d * d * 1.6) + 0.) ;
  }
  return sin(x / uRes.x * 4.1 + seed) * .03 * uRes.y + sum * reach;
}
/** Inside is above 0. It rises like a wave, thickest in the middle, and when it leaves it hangs in drips. */
float thick(vec2 p) {
  float d = -1e4;
  if (uFront < uRes.y * 2.) {
    float reach = .24 * uRes.y, m = (p.x / uRes.x - .5) * 2.6;
    d = min(p.y - uFront + fingers(p.x, .4, reach * .5) + uSurge * exp(-m * m), uBack + fingers(p.x, 1.3, reach * .8) - p.y);
  }
  if (uTear > 0.) {
    // A hole from the middle and outwards. Threads hang on across it until they snap.
    vec2 q = p - uRes * vec2(.5, .47); float r = length(q), full = length(uRes) * .62; vec2 a = q / max(r, 1.);
    float thread = pow(noise(a * 4.6 + 20.), 4.) * 1.7 * (1. - uTear) + noise(a * 2.3 + 9.) * .34 + .05 * noise(a * 7. + uTear * 3.);
    d = min(d, r - full * (uTear * 1.5 - thread * smoothstep(0., .25, uTear)));
  } else if (uCovered > .5) return d;
  for (int i = 0; i < 7; i++) {
    vec4 b = uBlobs[i];
    if (b.z <= 0.) continue;
    vec2 q = p - b.xy;
    // Round at the bottom, with a thinner and thinner trail where it has been.
    if (q.y < 0.) { float t = q.y / b.z; q.y /= 1. + b.w; q.x *= 1. + min(1.6, t * t * .16); }
    float a = atan(q.y, q.x), w = b.z * (1. + (.07 * sin(a * 3. + b.x) + .05 * sin(a * 2. + b.x * 2.)) * smoothstep(.2, .9, length(q) / b.z));
    // A dome, not a cone: nothing may crease in the middle.
    d = max(d, .55 * w * (1. - dot(q, q) / (w * w)));
  }
  return d;
}
/** The name of the game, as something that pushes from behind. */
vec2 spot(vec2 p) { return (p - uWordBox.xy) / uWordBox.zw; }
float word(vec2 p) {
  vec2 q = spot(p);
  if (uWordUp.x <= 0. || q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 0.;
  return texture(uPuff, q).a * 1.5 * uWordUp.x;
}
/** The paint comes from the middle and outwards, with a burning edge. It lies on top of everything, slime or not. */
vec4 painted(vec2 p, vec4 under) {
  vec2 q = spot(p);
  if (uWordUp.y <= 0. || q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return under;
  vec4 w = texture(uWord, q);
  float cut = uWordUp.y * 1.75 - length((q - .5) * vec2(1.5, .8)) - noise(q * vec2(16., 9.)) * .3;
  float on = smoothstep(0., .05, cut);
  float shade = texture(uPuff, q - vec2(0, .035)).a * .5 * on * (1. - w.a);
  under = vec4(under.rgb * (1. - shade), under.a + shade * (1. - under.a));
  vec3 lit = w.rgb * (1. + .9 * exp(-cut * 3.2)) + vec3(.45, 1., .6) * w.a * exp(-abs(cut) * 26.) * .8;
  return vec4(under.rgb * (1. - w.a * on) + lit * on, under.a + w.a * on * (1. - under.a));
}
float bulge(vec2 p) {
  float d = thick(p);
  float swell = 1. - exp(-max(0., d) / (uUnit * .03));
  float k = 900. / uUnit;
  float flow = noise(vec2(p.x * .016, (p.y - uFront * .55) * .0048) * k + 3.) * .74 + noise(vec2(p.x * .034, (p.y - uFront * .8) * .012) * k) * .26;
  vec2 q = (p - uRes * vec2(.5, .47)) / (uRes * vec2(.62, .6));
  // Something breathes in behind it, until there is no more room.
  float air = max(0., 1. - dot(q, q));
  return swell * (.72 + flow * .8 * (1. - uSwell * .7)) + word(p) + uSwell * 3.4 * air * air * (1.6 - .6 * air);
}
void main() {
  vec2 p = vec2(vUv.x, 1. - vUv.y) * uRes;
  float d = thick(p);
  vec4 behind = uCovered > .5 ? vec4(0) : vec4(lens(vUv), 1);
  float al = smoothstep(-1., 1., d);
  if (al <= 0.) { o = painted(p, behind); return; }
  float e = max(1.5, uUnit * .0035), h = bulge(p);
  vec2 g = vec2(bulge(p + vec2(e, 0)) - h, bulge(p + vec2(0, e)) - h) / e * uUnit * .062;
  // Bubbles ride along inside.
  float bub = 0.; vec2 cell = vec2(uUnit * .13); vec2 bp = p - vec2(0, uFront * .62);
  vec2 id = floor(bp / cell), fr = fract(bp / cell) - .5;
  float rnd = hash(id), br = .035 + .2 * pow(fract(rnd * 7.7), 2.5);
  vec2 bo = fr - (vec2(fract(rnd * 13.1), fract(rnd * 29.7)) - .5) * .45;
  float bd = length(bo) / br;
  if (rnd > .4 && d > uUnit * .05) { bub = smoothstep(1., .82, bd); g += bo / br * bub * smoothstep(.2, 1., bd) * 1.5; }
  vec3 n = normalize(vec3(-g.x, g.y, 1.));
  vec3 deep = vec3(.002, .06, .032), body = vec3(.009, .3, .125), lit = vec3(.32, 1., .6);
  float see = exp(-h * 1.5) * (1. - uCovered);
  vec3 col = mix(body, deep, .72 * smoothstep(.75, 1.75, h)) + lit * .16 * pow(1. - n.z, 1.4);
  col *= .82 + .36 * n.y;
  col += lit * .3 * exp(-max(0., d) / (uUnit * .018));
  col = mix(col, col * 1.3 + lit * .06, bub);
  if (see > .01) { vec3 b = lens(vUv + vec2(n.x, n.y) * -.055); col += b * b * vec3(.3, 1., .6) * see * 1.4; }
  float hi = pow(max(0., dot(n, normalize(vec3(-.42, .5, .76)))), 70.) + .6 * pow(max(0., dot(n, normalize(vec3(.5, .22, .84)))), 120.), wide = pow(max(0., dot(n, normalize(vec3(-.3, .6, .74)))), 12.);
  float box = smoothstep(.34, .42, n.y) * smoothstep(.72, .6, n.y) * smoothstep(-.5, -.1, -abs(n.x) + .1);
  col += vec3(.8, 1., .9) * (hi * 1.15 + box * .05) + lit * wide * .24;
  // Deeper towards the edges, so that what is in the middle stands out.
  vec2 rim = (vUv - .5) * vec2(1.15, 1.);
  col *= 1. - uCovered * min(.78, dot(rim, rim) * 2.1);
  col = pow(film(col), vec3(1. / 2.2));
  o = vec4(mix(behind.rgb, col, al), max(behind.a, al));
  if (uCovered > .5) o = vec4(col * al, al);
  o = painted(p, o);
}`;
