/**
 * Shared by every drawing style. The world is rendered twice without showing it (colour + depth, then normals);
 * this shader reads those pictures and hands each style a `Px`: everything known about one dot of the paper.
 */
export const COMMON = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor, tDepth, tNormal, tPaint;
uniform vec2 res;
uniform mat4 inverseViewProjection, view;
uniform vec3 eye, skyTop, skyLow, cloud;
uniform float time, all, skyPaint, wide, reveal, near, far, haze, seed;

struct Px {
  vec2 q;       // place on the paper, in dots of a 900 dots high sheet
  vec3 wp;      // place in the world
  vec3 dir;     // direction of the view
  vec3 n;       // which way the surface looks
  vec3 col;     // colour of the lit scene
  vec2 p;       // place on the surface, to lay strokes along it
  float light;  // 0 dark, 1 bright
  float dist;
  float fade;   // 1 near, 0 far away
  float m;      // how much of the colour has been won back, 0 to 1
  float clouds;
  bool sky, loud; // loud: always in colour (players, prizes)
};

float px;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 17.7)); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
float luma(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
vec3 seen(vec2 u) { return pow(max(texture2D(tColor, u).rgb, 0.), vec3(1. / 2.2)); }
float depthAt(vec2 u) { float z = texture2D(tDepth, u).r * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }

/** Outlines: where depth, direction or tone change. w is the thickness in dots. */
float edge(vec2 u, float w, float tone) {
  vec2 a = vec2(w * px, 0) / res, b = vec2(0, w * px) / res;
  float d = depthAt(u);
  float dd = abs(depthAt(u + a) + depthAt(u - a) - 2. * d) + abs(depthAt(u + b) + depthAt(u - b) - 2. * d);
  float nn = length(texture2D(tNormal, u + a).rgb - texture2D(tNormal, u - a).rgb)
           + length(texture2D(tNormal, u + b).rgb - texture2D(tNormal, u - b).rgb);
  float cc = abs(luma(seen(u + a)) - luma(seen(u - a))) + abs(luma(seen(u + b)) - luma(seen(u - b)));
  return max(max(smoothstep(.02, .07, dd / d), smoothstep(.25, .7, nn)), smoothstep(.12, .45, cc) * tone * exp(-d / 170.));
}
/** The hand is never quite still: an offset that changes a few times per second. */
vec2 wobble(float size) {
  float beat = floor(time * 5.);
  vec2 q = vUv * res / px;
  return (vec2(noise(q * .022 + beat * 9.1), noise(q * .022 + 40. + beat * 5.7)) - .5) * size * px / res;
}
float rows(vec2 p, float f) { return 1. - smoothstep(.16, .42, abs(fract((p.x + p.y) * f + noise(p * f * .35) * .7) - .5) * 2.); }
/** Parallel strokes that lie on the surface and keep their spacing on the paper at any distance. */
float strokes(vec2 p, float dist, float slant, float gap) {
  float o = log2(res.y / px / (gap * 1.2 * max(dist, .5))), f = exp2(floor(o));
  vec2 q = vec2(p.x * slant, p.y);
  return mix(rows(q, f), rows(q, f * 2.), smoothstep(.55, 1., fract(o)));
}
vec3 hue(float h) { return clamp(abs(fract(h + vec3(0., 2. / 3., 1. / 3.)) * 6. - 3.) - 1., 0., 1.); }
/** The same hue, as clean and bright as a stick of colour. */
vec3 pure(vec3 c) { float hi = max(max(c.r, c.g), c.b), lo = min(min(c.r, c.g), c.b); return hi - lo < .06 ? vec3(1) : (c - lo * .8) / (hi - lo * .8); }
/** The painted sky in a direction. */
vec3 skyAt(vec3 dir) {
  vec2 s = dir.xz * 2.6 / (max(dir.y, -.35) + .6);
  return mix(mix(skyLow, skyTop, smoothstep(-.02, .42, dir.y)), cloud, smoothstep(.5, .68, fbm(s + time * .01)));
}
vec3 dirAt(vec2 u) { vec4 w = inverseViewProjection * vec4(u * 2. - 1., 1., 1.); return normalize(w.xyz / w.w - eye); }
/** Colour of the scene or the sky anywhere on the paper, for styles made of pieces that take one colour each. */
vec3 world(vec2 u) {
  u = clamp(u, vec2(.001), vec2(.999));
  if (texture2D(tDepth, u).r > .99999) return skyAt(dirAt(u));
  vec4 c = texture2D(tColor, u);
  vec3 r = pow(max(c.rgb, 0.), vec3(1. / 2.2));
  return c.a < .75 ? r : mix(r, mix(skyLow, skyTop, .45), (1. - exp(-depthAt(u) / haze)) * .75);
}
/** Gray until the colour of the place has been won back. */
vec3 won(vec3 c, float m) { return mix(vec3(luma(c)) * .8 + .14, c, m); }
vec3 vivid(vec3 c, float k) { return clamp(mix(vec3(luma(c)), c, k), 0., 1.); }
/** Darkness that an object throws on what lies behind it, as if it were a piece of paper. */
float lifted(vec2 u, vec2 shift) { float d = depthAt(u); return smoothstep(.02, .06, (d - depthAt(u + shift * px / res)) / d); }
`;

export const MAIN = /* glsl */ `
void main() {
  px = res.y / 900.;
  Px o;
  vec4 c = texture2D(tColor, vUv);
  float z = texture2D(tDepth, vUv).r;
  vec4 wp = inverseViewProjection * vec4(vUv * 2. - 1., z * 2. - 1., 1.);
  o.wp = wp.xyz / wp.w;
  o.q = vUv * res / px;
  o.dir = normalize(o.wp - eye);
  o.dist = length(o.wp - eye);
  o.sky = z > .99999;
  o.loud = !o.sky && c.a < .75;
  o.n = transpose(mat3(view)) * (texture2D(tNormal, vUv).rgb * 2. - 1.);
  vec3 a = abs(o.n);
  o.p = a.y > .6 ? o.wp.xz : a.x > a.z ? o.wp.zy : o.wp.xy;
  o.col = pow(max(c.rgb, 0.), vec3(1. / 2.2));
  o.clouds = 0.;
  o.fade = o.sky ? 1. : exp(-o.dist / (haze * .8));
  if (o.sky) {
    vec2 s = o.dir.xz * 2.6 / (max(o.dir.y, -.35) + .6);
    o.clouds = smoothstep(.5, .68, fbm(s + time * .01));
    o.m = max(all, smoothstep(0., .12, skyPaint * 1.35 - fbm(s * .8 + 9.)));
    o.col = mix(mix(skyLow, skyTop, smoothstep(-.02, .42, o.dir.y)), cloud, o.clouds);
  } else {
    float k = texture2D(tPaint, o.wp.xz / wide + .5).r;
    o.m = max(all, smoothstep(.36, .44, k + (fbm(o.wp.xz * .13 + o.wp.y * .05) - .5) * .42) * step(.004, k));
    if (!o.loud) o.col = mix(o.col, mix(skyLow, skyTop, .45), (1. - exp(-o.dist / haze)) * .75);
  }
  if (o.loud || reveal < .5) o.m = 1.;
  o.light = luma(o.col);
  gl_FragColor = vec4(draw(o), 1.);
}
`;
