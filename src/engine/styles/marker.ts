import type { Style } from './index';

/** Bright ink that gets darker where two strokes meet, and white gaps left in a hurry. */
export const marker: Style = {
  name: { en: 'Felt-tip pens', es: 'Marcadores' },
  paper: '#ffffff',
  ink: '#1d2a7a',
  accent: '#ff5a36',
  font: '"Patrick Hand", sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  vec3 paper = vec3(.995, .99, .975) - .02 * noise(o.q * .9);
  vec2 q = o.sky ? o.q : o.q + vec2(noise(floor(o.p * .6)) * 40.);
  float slant = (q.x * .45 + q.y) / 13. + noise(q * .012) * 1.3, at = fract(slant);
  float overlap = smoothstep(.2, .1, at) + smoothstep(.93, 1., at);
  float gap = smoothstep(.62, .7, noise(vec2(floor(slant) * 7.3, (q.x - q.y * .4) * .011))) * smoothstep(.3, .5, at) * smoothstep(.95, .75, at);
  vec3 c = pure(vivid(won(o.col, o.m), 1.6));
  c = mix(vec3(1), c, .5 + .5 * smoothstep(.03, .3, distance(o.col, vec3(luma(o.col)))));
  c = mix(c, vec3(.45, .47, .55), smoothstep(.45, .1, o.light) * .55);
  vec3 r = paper * mix(vec3(1), c, .86);
  r *= mix(vec3(1), c, overlap * .55 + smoothstep(.42, .25, o.light) * .8);
  r = mix(r, paper, gap * (o.loud ? .25 : .8));
  float line = max(edge(vUv + wobble(3.5), 1.9, .5), .5 * edge(vUv - wobble(5.), 1.3, .3));
  return mix(r, vec3(.1, .13, .4), line * mix(.4, .95, o.fade));
}`,
};
