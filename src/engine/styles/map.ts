import type { Style } from './index';

/** Brown ink and thin washes on a parchment that has been folded and stained. */
export const map: Style = {
  name: { en: 'Old map', es: 'Mapa antiguo' },
  paper: '#ecd9ae',
  ink: '#4a2d16',
  accent: '#a8321e',
  font: '"Pirata One", serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  float age = fbm(o.q * .005 + 2.);
  vec3 hide = mix(vec3(.93, .84, .65), vec3(.79, .64, .41), smoothstep(.35, .8, age)) - .04 * noise(o.q * .9);
  float ring = smoothstep(5., 0., abs(length(o.q - vec2(1130., 640.)) - 88. - 3. * noise(o.q * .05)));
  hide = mix(hide, vec3(.6, .42, .24), ring * .3);
  vec2 fold = abs(fract(vUv * vec2(3., 2.)) - .5);
  hide *= 1. - .13 * smoothstep(.494, .5, fold.x) - .13 * smoothstep(.492, .5, fold.y);
  vec3 c = vivid(won(o.col, o.m), o.loud ? 1.3 : .75);
  float pool = .75 + .4 * fbm(o.q * .015);
  vec3 r = hide * mix(vec3(1), c * 1.15, (o.loud ? .95 : .62) * pool * (o.sky ? .5 : 1.));
  float ink = strokes(o.p, o.dist, 1., 9.) * smoothstep(.45, .2, o.light) * .6;
  if (o.sky) ink = smoothstep(.12, 0., abs(o.clouds - .5)) * .5;
  ink = max(ink, edge(vUv + wobble(2.), 1.4, .5) * mix(.35, 1., o.fade));
  r = mix(r, vec3(.25, .14, .07), ink * (.65 + .35 * noise(o.q * .2)));
  float rim = min(min(vUv.x, 1. - vUv.x) * res.x / res.y, min(vUv.y, 1. - vUv.y)) + .03 * fbm(o.q * .02);
  return mix(vec3(.3, .17, .08), r, smoothstep(.008, .06, rim));
}`,
};
