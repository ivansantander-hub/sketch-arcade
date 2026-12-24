import type { Style } from './index';

/** Pieces of felt sewn with big white stitches. */
export const felt: Style = {
  name: { en: 'Felt and thread', es: 'Fieltro' },
  paper: '#fbe9d0',
  ink: '#4b2c3f',
  accent: '#d8433b',
  font: 'Chewy, sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  vec3 c = won(o.col, o.m);
  float tone = floor(o.light * 4. + .5) / 4.;
  c = vivid(c * mix(1., (tone + .15) / (o.light + .15), .7), 1.1);
  float fuzz = noise(o.q * 1.1) * .5 + noise(o.q * vec2(.3, 1.7) + 4.) * .25 + noise(o.q * vec2(1.7, .3)) * .25;
  c *= .8 + .4 * fuzz;
  float near_ = edge(vUv + (fuzz - .5) * 3. * px / res, 1.8, .15);
  float band = edge(vUv, 10., .12) * (1. - smoothstep(.1, .5, edge(vUv, 6., .12)));
  vec3 n = texture2D(tNormal, vUv).rgb;
  float dash = step(.42, fract((o.q.x - o.q.y * .8) * .052)) * step(.3, fract((o.q.x + o.q.y * .8) * .052 + .2));
  c *= 1. - .5 * near_ * mix(.3, 1., o.fade) - .35 * lifted(vUv, vec2(-5., 6.));
  if (!o.sky) c = mix(c, vec3(1., .97, .9), step(.45, band) * dash * smoothstep(.25, .7, o.fade));
  return c;
}`,
};
