import type { Style } from './index';

/** Coloured card cut with scissors: flat tones, a pale cut border and a small shadow. */
export const collage: Style = {
  name: { en: 'Cut paper', es: 'Papel recortado' },
  paper: '#fff7e6',
  ink: '#12402f',
  accent: '#ef7b1a',
  font: 'Fredoka, sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  float fibre = noise(o.q * vec2(.9, .25)) * .5 + noise(o.q * vec2(.2, 1.1)) * .5;
  float tone = floor(o.light * 5. + .5) / 5.;
  vec3 c = vivid(won(o.col, o.m), 1.25);
  c *= mix(1., (tone + .1) / (o.light + .1), .85);
  c = clamp(c, 0., 1.) * (.93 + .14 * fibre);
  c = mix(c, c * .86, step(.72, noise(o.q * .3 + 9.)) * .4);
  float shade = max(lifted(vUv, vec2(-6., 7.)), .6 * lifted(vUv, vec2(-11., 12.)));
  c *= 1. - .46 * shade * mix(.3, 1., o.fade);
  float cut = edge(vUv + (noise(o.q * .06) - .5) * 2. * px / res, 1.3, .1);
  return mix(c, vec3(1., .98, .93), cut * .8 * mix(.3, 1., o.fade));
}`,
};
