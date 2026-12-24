import type { Style } from './index';

/** Ochre, chalk and charcoal blown and rubbed on a rock wall. */
export const cave: Style = {
  name: { en: 'Cave painting', es: 'Pintura rupestre' },
  paper: '#d9a56c',
  ink: '#3a1a10',
  accent: '#8f2a14',
  font: '"Caveat Brush", sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  float rock = fbm(o.q * .006 + 4.) * .6 + fbm(o.q * .03) * .4, grit = noise(o.q * .8) * .5 + noise(o.q * 2.) * .5;
  float crack = smoothstep(.035, .0, abs(fbm(o.q * .0045 + 20.) - .5)) * .5;
  vec3 wall = mix(vec3(.63, .43, .27), vec3(.9, .71, .48), rock) - crack * .25 + (grit - .5) * .1;
  float warm = o.col.r - o.col.b;
  vec3 earth = mix(vec3(.2, .13, .11), vec3(.95, .88, .73), smoothstep(.12, .9, o.light));
  earth = mix(earth, vec3(.66, .19, .08), smoothstep(.32, .54, warm) * o.m * .95);
  earth = mix(earth, vec3(.93, .6, .16), smoothstep(.25, .6, min(o.col.r, o.col.g) - o.col.b) * o.m);
  float blown = smoothstep(.3, .62, grit + (o.loud ? .32 : -.02) + (1. - o.light) * .18);
  vec3 r = mix(wall, earth, blown * (o.sky ? .12 : o.loud ? .95 : .55 * mix(.4, 1., o.fade)));
  float line = max(edge(vUv + wobble(7.), 2.6, .4), .6 * edge(vUv - wobble(10.), 2., .3));
  r = mix(r, vec3(.13, .08, .07), line * smoothstep(.75, .3, grit) * mix(.3, .95, o.fade));
  vec2 g = vUv - .5;
  return r * (1.08 - 1.1 * dot(g, g)) * (.97 + .03 * sin(time * 7. + sin(time * 3.) * 2.));
}`,
};
