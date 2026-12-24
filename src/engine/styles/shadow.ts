import type { Style } from './index';

/** Dark figures against a lamp; the important ones are cut from coloured film. */
export const shadow: Style = {
  name: { en: 'Shadow theatre', es: 'Teatro de sombras' },
  paper: '#3b1509',
  ink: '#ffdf9e',
  accent: '#ff8a1f',
  font: 'Creepster, sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  float flicker = .95 + .05 * sin(time * 9. + 2. * sin(time * 5.3));
  float cloth = .95 + .05 * sin(o.q.x * 1.3) * sin(o.q.y * 1.3) + .04 * noise(o.q * .06);
  float lamp = 1.12 - .95 * length((vUv - vec2(.5, .52)) * vec2(1.05, 1.));
  vec3 glow = mix(vec3(.75, .2, .04), vec3(1., .86, .5), clamp(lamp, 0., 1.)) * cloth * flicker;
  glow = mix(glow, glow * (skyAt(o.dir) + .35), .3);
  if (o.sky) return glow;
  // far figures stand away from the cloth and let more light through
  float deep = smoothstep(14., 90., o.dist);
  vec3 r = mix(vec3(.07, .025, .04), glow * vec3(.72, .5, .42), deep * .78);
  float cut = edge(vUv, 1.6, .75);
  r = mix(r, glow * .8, cut * .3 * (1. - deep));
  r += o.col * .1 * o.m;
  if (o.loud) r = mix(vivid(o.col, 1.5) * (.55 + .6 * clamp(lamp, 0., 1.)) * flicker, vec3(.05, .02, .03), edge(vUv, 2., .4));
  return r;
}`,
};
