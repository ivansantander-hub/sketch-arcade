import type { Style } from './index';

/** Wax that skips over the bumps of the paper, pressed harder in the shadows. */
export const crayon: Style = {
  name: { en: 'Wax crayon', es: 'Crayola' },
  paper: '#fffdf5',
  ink: '#4a2a1a',
  accent: '#e4572e',
  font: '"Gaegu", sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  float bump = noise(o.q * .62) * .55 + noise(o.q * 1.5) * .45;
  vec3 paper = vec3(1., .99, .955) - .04 * bump;
  vec3 c = vivid(won(o.col, o.m), 1.45);
  float scribble = o.sky ? rows(o.q * vec2(.35, 1.), .05) : strokes(o.p, o.dist, 1., 15.);
  float press = .5 + .3 * scribble + .55 * (1. - o.light) + (o.loud ? .3 : 0.) - (o.sky ? .16 : 0.);
  float wax = smoothstep(.62, .3, bump - (press - .55) * .75);
  vec3 r = mix(paper, mix(c, c * c, scribble * .35), wax * .94);
  float e = max(edge(vUv + wobble(6.), 2.1, .5), .6 * edge(vUv - wobble(9.), 1.5, .4));
  return mix(r, c * .28, e * smoothstep(.75, .35, bump) * mix(.4, 1., o.fade));
}`,
};
