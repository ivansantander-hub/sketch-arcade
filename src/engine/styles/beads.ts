import type { Style } from './index';

/** Little plastic beads on a pegboard, one colour each. */
export const beads: Style = {
  name: { en: 'Fuse beads', es: 'Cuentas' },
  paper: '#101426',
  ink: '#f4f7ff',
  accent: '#36d15f',
  font: '"Pixelify Sans", sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  float size = o.loud ? 7.5 : 7.5;
  vec2 id = floor(o.q / size), d = (fract(o.q / size) - .5) * 2.;
  vec3 c = won(world((id + .5) * size * px / res), o.m);
  c = vivid(c, 1.35);
  c = floor(c * 6. + .5) / 6.;
  float l = length(d);
  float ring = smoothstep(1.06, .9, l) * smoothstep(.24, .38, l);
  float shine = smoothstep(.35, .0, length(d - vec2(-.42, .46)));
  vec3 bead = c * (.82 + .28 * smoothstep(-.8, .8, d.y - d.x)) + shine * .35;
  return mix(c * .3 + .02, bead, ring);
}`,
};
