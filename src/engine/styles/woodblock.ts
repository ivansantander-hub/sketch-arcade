import type { Style } from './index';

/** Carved blocks: flat faded inks, a sky wiped by hand and the grain of the wood. */
export const woodblock: Style = {
  name: { en: 'Woodblock print', es: 'Xilografía' },
  paper: '#f3e7cf',
  ink: '#1f2c4d',
  accent: '#c8372d',
  font: 'Kalam, sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  float fibre = noise(o.q * vec2(.05, 1.)) * .5 + noise(o.q * vec2(.9, .1)) * .5;
  vec3 paper = vec3(.955, .91, .81) - .05 * (fibre - .5);
  float rings = sin(o.q.y * .55 + fbm(o.q * vec2(.004, .02)) * 26.);
  vec3 c = won(o.col, o.m);
  float tone = o.light > .56 ? .82 : o.light > .3 ? .56 : .32;
  c = c / max(luma(c), .12) * mix(luma(c), tone, .75);
  c = mix(clamp(c, 0., 1.), vec3(luma(c)) * vec3(1.02, .98, .88), .22);
  if (o.sky) c = mix(vec3(.96, .9, .78), mix(skyTop, skyLow, smoothstep(.95, .35, vUv.y)), max(smoothstep(.62, 1., vUv.y), .42 * (1. - o.clouds)));
  vec3 r = paper * mix(vec3(1), c * 1.08, .93);
  r += .035 * rings * (o.sky || o.n.y > .6 ? 1. : .4);
  r = mix(r, paper, smoothstep(.76, .86, noise(o.q * .5)) * .35);
  float line = edge(vUv + (noise(o.q * .03) - .5) * 3. * px / res, 1. + 1.5 * noise(o.q * .03 + 5.), .45);
  return mix(r, vec3(.11, .15, .29), line * mix(.35, .95, o.fade));
}`,
};
