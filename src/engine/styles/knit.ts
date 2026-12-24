import type { Style } from './index';

/** A winter jumper: every stitch is a small V of wool. */
export const knit: Style = {
  name: { en: 'Knitting', es: 'Tejido' },
  paper: '#f7f3ea',
  ink: '#7a1f2b',
  accent: '#2f7d5b',
  font: 'Chewy, sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  vec2 size = vec2(12., 9.5), g = o.q / size;
  float side = fract(g.x) - .5;
  g.y -= abs(side) * 1.25;
  vec2 id = floor(g), f = fract(g) - .5;
  vec3 c = vivid(won(world((id + vec2(.5, .8)) * size * px / res), o.m), 1.15);
  float strand = smoothstep(.5, .3, abs(f.y)) * smoothstep(.0, .09, abs(side)) * smoothstep(.5, .42, abs(side));
  float twist = .5 + .5 * sin((f.y * 9. + abs(side) * 15.));
  float fluff = noise(o.q * 1.6) * .5 + noise(o.q * .7) * .5;
  c *= .78 + .2 * hash(id) * .5 + .18 * twist + .2 * (fluff - .5) + .12 * f.y;
  return mix(c * .42, c * 1.1, strand);
}`,
};
