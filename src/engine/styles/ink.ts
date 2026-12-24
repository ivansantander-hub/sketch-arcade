import type { Style } from './index';

/** Brush and black ink on rice paper. Distance is mist. Only vermilion and gold break the grey. */
export const ink: Style = {
  name: { en: 'Brush and ink', es: 'Tinta china' },
  paper: '#efe8d8',
  ink: '#1b1a1d',
  accent: '#c8321f',
  font: '"IM Fell English", sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  float fibre = fbm(o.q * vec2(.006, .11)) * .6 + fbm(o.q * vec2(.13, .009)) * .4, grit = noise(o.q * 1.3);
  vec3 paper = vec3(.937, .907, .842) - .07 * (fibre - .5) - .02 * grit;
  vec2 run = (vec2(fbm(o.q * .02), fbm(o.q * .02 + 11.)) - .5) * 12. * px / res;
  float press = .5 + 1.1 * noise(o.q * .008 + 4.);
  float line = edge(vUv + wobble(3.) + run * .25, 2.7 * press, .55);
  float dry = smoothstep(.22, .55, noise(o.q * vec2(.05, .6)) * .5 + noise(o.q * vec2(.6, .05)) * .5 + press * .12);
  line *= mix(.5, 1., dry);
  float tone = o.sky ? .97 - .1 * o.clouds : luma(mix(o.col, seen(vUv + run), .6));
  float pool = fbm(o.q * .011) * .5 + fbm(o.q * .03) * .2;
  float wash = smoothstep(.85, .12, tone + (pool - .35) * .38);
  wash = floor(wash * 4. + .5 + pool * .4) / 4. * .74 * (.78 + .3 * fibre);
  float mist = o.sky ? .3 : mix(.16, 1., o.fade);
  float black = clamp(max(wash * mist, line * mix(.3, .95, o.fade)), 0., 1.);
  vec3 r = mix(paper, vec3(.09, .085, .1), black);
  // colour is a thin glaze, except on the few things that must shine
  if (o.loud) {
    r = paper * mix(vec3(1), o.col, .93 - .18 * pool);
    r = mix(r, vec3(.09, .085, .1), line * .8);
  } else if (!o.sky) r = mix(r, r * (.55 + pure(o.col) * .55), .2 * o.m * o.fade);
  vec2 g = vUv - .5;
  return r * (1. - .22 * dot(g, g));
}`,
};
