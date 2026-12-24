import type { Style } from './index';

/** Thick paint: every dot belongs to a stroke that took its colour from one spot and follows the form. */
export const oil: Style = {
  name: { en: 'Oil paint', es: 'Óleo' },
  paper: '#f2d98f',
  ink: '#1f2f5c',
  accent: '#c4541a',
  font: 'Federo, sans-serif',
  glsl: /* glsl */ `
vec4 stroke(vec2 q, float size, float layer) {
  vec2 cell = floor(q / size), best = vec2(-1.); vec4 r = vec4(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 id = cell + vec2(x, y), at = (id + .15 + .7 * hash2(id + layer * 7.)) * size, u = at * px / res;
    bool sky = texture2D(tDepth, u).r > .99999;
    vec3 n = texture2D(tNormal, u).rgb * 2. - 1.;
    float swirl = fbm(at * .0042 + seed) * 12.;
    float angle = sky ? swirl : abs(n.z) > .985 ? noise(at * .006) * 5. : atan(n.y, n.x) + 1.57 + (hash(id) - .5) * .7;
    vec2 d = q - at; d = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * d;
    float bristle = noise(vec2(d.x * .05, d.y * .8) + id * 9.);
    float inside = 1. - max(abs(d.x) / (size * 1.05), abs(d.y) / (size * .4)) - (bristle - .5) * .32;
    float order = hash(id + layer * 3.);
    if (inside > 0. && order > best.x) {
      best.x = order;
      vec3 dir = normalize((inverseViewProjection * vec4(u * 2. - 1., 1., 1.)).xyz - eye);
      vec2 s = dir.xz * 2.6 / (max(dir.y, -.35) + .6);
      vec3 heaven = mix(mix(skyLow, skyTop, smoothstep(-.02, .42, dir.y)), cloud, smoothstep(.45, .7, fbm(s + time * .01)));
      vec3 c = sky ? heaven : seen(u);
      c *= .86 + .28 * hash(id + 5.);
      c += (hash2(id + 8.).xyx - .5) * .09;
      // ridges of paint catch the light from the upper left
      float ridge = (bristle - .5) * .3 + smoothstep(.0, .16, inside) * .1 - .1 + d.y / size * -.12;
      r = vec4(c * (1. + ridge), 1.);
    }
  }
  return r;
}
vec3 draw(Px o) {
  vec3 ground = mix(vec3(.52, .36, .2), o.col, .55);
  vec4 a = stroke(o.q, 30., 1.), b = stroke(o.q + 9., 17., 2.), c = stroke(o.q + 4., 9., 3.);
  vec3 r = mix(ground, a.rgb, a.a);
  r = mix(r, b.rgb, b.a);
  float detail = o.sky ? 0. : max(edge(vUv, 5., .8), o.loud ? 1. : 0.);
  r = mix(r, c.rgb, c.a * smoothstep(.2, .6, detail));
  r = mix(vec3(luma(r)), r, 1.28);
  float line = edge(vUv + wobble(3.) + (noise(o.q * .05) - .5) * 4. * px / res, 1.5, .25) * (o.sky ? 0. : 1.);
  r = mix(r, vec3(.09, .1, .26), line * .55 * o.fade * smoothstep(.2, .6, noise(o.q * .06)));
  r *= .97 + .06 * noise(o.q * vec2(.5, .5));
  vec3 under = mix(vec3(.62, .47, .3), vec3(.8, .68, .5), luma(r)) * (.9 + .2 * noise(o.q * .4));
  return mix(under, r, o.m);
}`,
};
