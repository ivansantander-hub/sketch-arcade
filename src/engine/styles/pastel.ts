import type { Style } from './index';

/** Powder rubbed with a finger on tinted paper: soft borders and no lines. */
export const pastel: Style = {
  name: { en: 'Soft pastel', es: 'Pastel' },
  paper: '#ffe3d8',
  ink: '#5a3150',
  accent: '#e2577d',
  font: '"Caveat Brush", sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  float tooth = noise(o.q * .8) * .5 + noise(o.q * 2.) * .5;
  vec3 paper = vec3(.96, .84, .78) + .06 * (tooth - .5);
  vec3 c = vec3(0);
  for (int i = 0; i < 6; i++) {
    float a = float(i) * 1.05 + hash(o.q) * 1.;
    c += world(vUv + vec2(cos(a), sin(a)) * (2. + 5. * noise(o.q * .03 + float(i))) * px / res);
  }
  c = vivid(won(c / 6., o.m), 1.12);
  c = mix(c, vec3(1., .95, .93), .2);
  float drag = o.sky ? rows(o.q * vec2(.3, 1.), .03) : strokes(o.p, o.dist, 1., 24.);
  float cover = smoothstep(.12, .6, tooth * .6 + .38 + drag * .16);
  vec3 r = mix(paper, c, cover * .95);
  r = mix(r, r * r * .85, edge(vUv + wobble(5.), 3., .3) * .42 * o.fade * smoothstep(.3, .6, tooth));
  return r + .07 * drag * smoothstep(.5, .9, luma(c));
}`,
};
