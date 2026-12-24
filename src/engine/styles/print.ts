import type { Style } from './index';

/** Three inks printed one after another as dots, never quite in the same place. */
export const print: Style = {
  name: { en: 'Screen print', es: 'Serigrafía' },
  paper: '#fff3d6',
  ink: '#1c2a6b',
  accent: '#e83a5e',
  font: 'Bangers, sans-serif',
  glsl: /* glsl */ `
float dots(vec2 q, float angle, float amount) {
  q = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * q / 6.6;
  float d = length(fract(q) - .5), r = sqrt(clamp(amount, 0., 1.)) * .74;
  return amount < .03 ? 0. : 1. - smoothstep(r - .09, r + .09, d);
}
vec3 look(vec2 shift, Px o) { return o.sky ? o.col : seen(vUv + shift * px / res); }
vec3 draw(Px o) {
  float grit = noise(o.q * .7) * .5 + noise(o.q * 1.9) * .5;
  vec3 paper = vec3(1., .953, .84) - .03 * grit;
  float worn = mix(.8, 1., smoothstep(.12, .42, grit));
  float y = 1. - look(vec2(1.2, -.8), o).b, p = 1. - look(vec2(-2.2, 1.3), o).g, t = 1. - look(vec2(1.6, 1.8), o).r;
  float key = min(y, min(p, t)) * .55;
  vec3 r = paper;
  r *= mix(vec3(1), vec3(1., .84, .12), dots(o.q, 0.1, pow(max(y - key, 0.), 1.05) * 1.25) * worn);
  r *= mix(vec3(1), vec3(1., .27, .42), dots(o.q, 1.3, pow(max(p - key, 0.), 1.1) * 1.2) * worn);
  r *= mix(vec3(1), vec3(.05, .62, .72), dots(o.q, .55, pow(max(t - key, 0.), 1.1) * 1.2) * worn);
  float shade = dots(o.q, .78, key * 1.15);
  float line = edge(vUv + vec2(-1.4, 1.) * px / res, 1.7, .5) * mix(.35, 1., o.fade);
  vec3 full = mix(r, r * vec3(.16, .18, .45), max(shade * .8, line) * worn);
  float gray = 1. - o.light;
  vec3 one = paper * mix(vec3(1), vec3(.16, .22, .52), max(dots(o.q, .78, gray * .75), line) * worn);
  return mix(one, full, o.m);
}`,
};
