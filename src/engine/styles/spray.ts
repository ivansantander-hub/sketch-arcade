import type { Style } from './index';

/** Cans and stencils on a brick wall: soft borders, dust and drips. */
export const spray: Style = {
  name: { en: 'Spray paint', es: 'Aerosol' },
  paper: '#20222b',
  ink: '#f3f3f3',
  accent: '#ff4fd8',
  font: '"Rubik Spray Paint", sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  vec2 b = o.q / vec2(46., 20.); b.x += .5 * mod(floor(b.y), 2.);
  vec2 f = abs(fract(b) - .5);
  float joint = max(smoothstep(.47, .495, f.x), smoothstep(.42, .48, f.y));
  float grit = noise(o.q * 1.1) * .5 + noise(o.q * 2.6) * .5;
  // paint runs down a little in some columns
  float col = floor(o.q.x / 5.), run = pow(hash(vec2(col, 3.)), 9.) * 46.;
  vec2 dust = (hash2(floor(o.q * .9)) - .5) * (5. + 9. * step(.86, hash(floor(o.q * .5))));
  vec3 c = world(vUv + (dust + vec2(0., run * step(.9, hash(vec2(col, 8.))))) * px / res);
  c = vivid(won(c, o.m), 1.6);
  c = mix(c, floor(c * 5. + .5) / 5., .6);
  vec3 r = c * (.88 + .2 * grit) * (1. - .22 * joint - .1 * noise(o.q * .05));
  float glow = edge(vUv + dust * .3 * px / res, 3.4, .3), line = edge(vUv, 1.5, .4);
  r = mix(r, vec3(1), glow * .5 * smoothstep(.25, .6, grit) * o.fade * (o.loud ? 1.4 : .6));
  return mix(r, vec3(.06, .05, .1), line * .85 * mix(.3, 1., o.fade));
}`,
};
