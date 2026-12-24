import type { Style } from './index';

/** Graphite on warm paper; what is won back turns into a coloured wash. */
export const pencil: Style = {
  name: { en: 'Pencil', es: 'Lápiz' },
  paper: '#f3eee2',
  ink: '#2b2a2c',
  accent: '#d2431f',
  font: '"Patrick Hand", sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  vec2 wob = wobble(3.4);
  float grain = noise(o.q * .9) * .6 + noise(o.q * 2.3) * .4, fibre = fbm(o.q * vec2(.012, .05));
  vec3 paper = vec3(.957, .937, .886) - .05 * (grain - .5) - .045 * (fibre - .5);
  float e = max(edge(vUv + wob, 1.1, .75), .6 * edge(vUv - wob * 1.5 + 1.3 * px / res, .8, .75));
  float mark = e * (.62 + .5 * grain) * mix(.35, 1., o.fade);
  if (o.sky) {
    mark = max(mark * .8, rows(o.q * vec2(.7, 1.), .1) * smoothstep(.12, 0., abs(o.clouds - .4)) * .32);
  } else {
    float a = strokes(o.p, o.dist, 1., 9.) * smoothstep(.72, .5, o.light)
            + strokes(o.p * vec2(1., 1.13), o.dist, -1., 9.) * smoothstep(.5, .3, o.light)
            + strokes(o.p.yx * vec2(.4, 1.), o.dist, 1., 9.) * smoothstep(.32, .15, o.light);
    mark = max(mark, min(a, 1.) * (.3 + .42 * grain) * mix(.3, 1., o.fade) + smoothstep(.75, .2, o.light) * .13 * o.fade);
  }
  vec3 drawn = mix(paper, vec3(.17, .17, .2), clamp(mark, 0., .92));
  vec3 wash = mix(o.col * (1.06 - .16 * fbm(o.q * .02)), vec3(1), .05) * (paper / .93);
  wash = mix(wash, vec3(.13, .12, .18), e * .72 * mix(.4, 1., o.fade));
  vec2 g = vUv - .5;
  return mix(drawn, wash, o.m) * (1. - .28 * dot(g, g));
}`,
};
