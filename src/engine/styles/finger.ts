import type { Style } from './index';

/** Wide smears with the ridges of a finger, over paper that shows through. */
export const finger: Style = {
  name: { en: 'Finger paint', es: 'Pintura de dedos' },
  paper: '#fffaf0',
  ink: '#1f4f3a',
  accent: '#f2542d',
  font: 'Gaegu, sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  vec3 paper = vec3(.995, .98, .94) - .03 * noise(o.q * .8);
  vec3 r = paper;
  for (int k = 0; k < 2; k++) {
    float size = k == 0 ? 40. : 23.;
    vec2 cell = floor(o.q / size); float top = -1.;
    vec3 best = r;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 id = cell + vec2(i, j), at = (id + .2 + .6 * hash2(id + float(k) * 9.)) * size;
      vec3 n = texture2D(tNormal, at * px / res).rgb * 2. - 1.;
      float a = abs(n.z) > .97 ? fbm(at * .003) * 9. : atan(n.y, n.x) + 1.57;
      vec2 d = o.q - at; d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d / size;
      d.y += .12 * sin(d.x * 3. + hash(id) * 6.);
      float body = length(vec2(max(abs(d.x) - .5, 0.), d.y)) - .36, order = hash(id + 2.);
      if (body > 0. || order < top) continue;
      top = order;
      vec3 c = vivid(won(world(at * px / res), o.m), 1.4);
      float ridge = sin(d.y * 42. + noise(d * 6.) * 2.);
      best = c * (.96 + .09 * ridge) + .16 * smoothstep(-.09, -.01, body) * vec3(1);
      best = mix(best, paper, smoothstep(.55, .95, noise(vec2(d.x * 2.5, d.y * 22.) + id)) * smoothstep(.0, .8, d.x) * .8);
    }
    r = best;
  }
  if (o.loud) r = mix(r, vivid(o.col, 1.3), .55);
  float line = edge(vUv + wobble(8.), 3.2, .3);
  return mix(r, vivid(o.col, 1.4) * .3, line * (o.loud ? .9 : .5) * o.fade);
}`,
};
