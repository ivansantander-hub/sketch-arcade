import type { Style } from './index';

/** Pieces of coloured glass held by lead, with the sun behind them. */
export const glass: Style = {
  name: { en: 'Stained glass', es: 'Vitral' },
  paper: '#1b1430',
  ink: '#ffeec2',
  accent: '#ffb52e',
  font: '"IM Fell English", serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  float size = 74.;
  vec2 g = o.q / size, cell = floor(g), id = cell, away = vec2(0);
  float best = 9., border = 9.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = cell + vec2(i, j), d = c + hash2(c) - g;
    if (dot(d, d) < best) { best = dot(d, d); id = c; away = d; }
  }
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 c = id + vec2(i, j), d = c + hash2(c) - g;
    if (i != 0 || j != 0) border = min(border, dot((away + d) * .5, normalize(d - away)));
  }
  vec3 c = vivid(won(o.col, o.m), 1.7);
  float ripple = fbm(o.q * vec2(.03, .012) + hash(id) * 30.);
  float sun = 1.15 - .55 * length((vUv - vec2(.5, .62)) * vec2(1.2, 1.));
  c = pow(c, vec3(1.15)) * (.7 + .75 * ripple) * (.82 + .4 * hash(id + 4.)) * sun * 1.25;
  c += .1 * smoothstep(.62, .8, noise(o.q * .09)) * c;
  float lead = max(edge(vUv, 2.6, .3) * mix(.55, 1., o.fade), o.loud ? 0. : smoothstep(.034, .018, border));
  float bump = noise(o.q * .3) * .1;
  return mix(c, vec3(.07, .065, .085) + bump, clamp(lead * 1.3, 0., 1.));
}`,
};
