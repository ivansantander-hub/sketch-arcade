import type { Style } from './index';

/** Small cut tiles, each with one colour, pressed into pale mortar. */
export const mosaic: Style = {
  name: { en: 'Mosaic', es: 'Mosaico' },
  paper: '#e9f4ef',
  ink: '#0f3d54',
  accent: '#e8683a',
  font: 'Federo, sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  float size = o.loud || edge(vUv, 9., .3) > .3 ? 9.5 : 15.;
  vec2 g = o.q / size, cell = floor(g), id = cell, away = vec2(0);
  float best = 9.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = cell + vec2(i, j), d = c + .5 + (hash2(c) - .5) * .5 - g;
    if (dot(d, d) < best) { best = dot(d, d); id = c; away = d; }
  }
  float border = 9.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = id + vec2(i, j), d = c + .5 + (hash2(c) - .5) * .5 - g;
    if (i != 0 || j != 0) border = min(border, dot((away + d) * .5, normalize(d - away)));
  }
  vec2 at = (id + .5 + (hash2(id) - .5) * .5) * size;
  vec3 c = vivid(won(world(at * px / res), o.m), 1.25) * (.84 + .3 * hash(id + 2.));
  c += .16 * smoothstep(.1, .5, dot(away, vec2(.5, -.6)) + .1) + .3 * pow(hash(id + floor(time * 1.5) * .1), 40.);
  vec3 mortar = vec3(.86, .87, .82) - .1 * noise(o.q * .7);
  return mix(mortar * .82, c, smoothstep(.05, .11, border));
}`,
};
