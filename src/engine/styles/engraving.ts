import type { Style } from './index';

/** Copper plate lines that swell in the dark, tinted by hand like an old storybook. */
export const engraving: Style = {
  name: { en: 'Engraving', es: 'Grabado' },
  paper: '#f4ead4',
  ink: '#2b211a',
  accent: '#9c3b2e',
  font: '"IM Fell English", serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  vec3 paper = vec3(.957, .918, .83) - .06 * fbm(o.q * .01) - .03 * noise(o.q);
  vec3 n = texture2D(tNormal, vUv).rgb * 2. - 1.;
  float bend = o.sky ? fbm(o.q * .005) * 60. : n.x * n.y * 34. + n.y * 16.;
  float dark = 1. - o.light;
  float a = abs(fract((o.q.y + bend + noise(o.q * .02) * 5.) / 5.6) - .5) * 2.;
  float b = abs(fract((o.q.x * .8 + o.q.y * .6 - bend) / 6.2) - .5) * 2.;
  float ink = smoothstep(1. - dark * .95 - .1, 1. - dark * .95 + .18, a) * smoothstep(.12, .3, dark);
  ink = max(ink, smoothstep(1.35 - dark, 1.55 - dark, b) * smoothstep(.5, .66, dark));
  ink = max(ink, edge(vUv, 1.2, .6) * mix(.4, 1., o.fade));
  vec3 tint = mix(vec3(1), pure(o.col) * .55 + .5, (o.loud ? .85 : .42) * o.m);
  return mix(paper * tint, vec3(.15, .11, .1), clamp(ink, 0., 1.) * mix(.55, .92, o.fade));
}`,
};
