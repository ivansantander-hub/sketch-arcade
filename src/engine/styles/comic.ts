import type { Style } from './index';

/** Flat inks, black shadows and thick brush lines. */
export const comic: Style = {
  name: { en: 'Comic ink', es: 'Cómic' },
  paper: '#fff4b8',
  ink: '#17152b',
  accent: '#e6232e',
  font: '"Luckiest Guy", sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  vec3 c = vivid(won(o.col, o.m), 1.5);
  float tone = o.light > .5 ? 1. : o.light > .26 ? .74 : .5;
  c = c / max(luma(c), .18) * mix(luma(c), tone * .8, .5);
  c = clamp(c, 0., 1.);
  if (o.sky) {
    vec2 g = fract(mat2(.7, -.7, .7, .7) * o.q / 11.) - .5;
    c = mix(c, vec3(1), smoothstep(.06, -.04, length(g) - .42 * (1. - vUv.y)) * .55);
  }
  float hatch = o.sky ? 0. : strokes(o.p, o.dist, 1., 8.) * smoothstep(.36, .24, o.light);
  float black = max(hatch * .85, o.sky ? 0. : smoothstep(.15, .1, o.light));
  float thick = 1.4 + 1.8 * noise(o.q * .02);
  float line = edge(vUv, thick, .5) * mix(.45, 1., o.fade);
  return mix(c, vec3(.06, .05, .11), clamp(max(line * 1.4, black), 0., 1.));
}`,
};
