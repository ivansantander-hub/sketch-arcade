import type { Style } from './index';

/** Wet washes with dark rims, blooms and grains of pigment, over a faint pencil sketch. */
export const watercolor: Style = {
  name: { en: 'Watercolour', es: 'Acuarela' },
  paper: '#fbf7ee',
  ink: '#33506b',
  accent: '#e0705a',
  font: '"Caveat Brush", sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  // pigment runs a little over the lines
  vec2 run = (vec2(fbm(o.q * .017), fbm(o.q * .017 + 31.)) - .5) * 15. * px / res;
  vec2 u = vUv + run, a = vec2(4.5 * px, 0) / res, b = vec2(0, 4.5 * px) / res;
  bool wetSky = texture2D(tDepth, u).r > .99999;
  vec3 c = o.sky ? o.col : wetSky ? mix(o.col, vec3(1), .55) : (seen(u) * 2. + seen(u + a) + seen(u - a) + seen(u + b) + seen(u - b)) / 6.;
  if (!o.sky && !o.loud) c = mix(c, o.col, .35);
  float grit = noise(o.q * .75) * .5 + noise(o.q * 1.7) * .5;
  float tooth = smoothstep(.35, .8, noise(o.q * .33) * .4 + grit * .6);
  vec3 paper = vec3(.988, .972, .938) - .035 * (grit - .5);
  // light washes on top of each other instead of smooth shading
  float tone = luma(c), steps = floor(tone * 5. + fbm(o.q * .012) * .9) / 5.;
  c *= mix(1., (steps + .17) / max(tone, .08), .55);
  c = mix(vec3(luma(c)), c, 1.32);
  float bloom = smoothstep(.52, .6, fbm(o.q * .0065 + seed)) * smoothstep(.75, .6, fbm(o.q * .0065 + seed));
  float strength = .84 - .22 * fbm(o.q * .009 + 3.) - .16 * tooth - .12 * bloom;
  if (o.sky) strength *= mix(.72, .1, o.clouds);
  float rim = edge(u, 3.6, .8), gap = edge(vUv + run * .35, 1.5, 0.);
  strength += rim * .3 * mix(.3, 1., o.fade);
  strength *= mix(.55, 1., o.fade);
  vec3 wash = paper * mix(vec3(1), clamp(c, 0., 1.), clamp(strength, 0., 1.));
  wash = mix(wash, paper, gap * .42 * (1. - rim * .5) * step(.45, noise(o.q * .02 + 5.)));
  float sketch = edge(vUv + wobble(2.6), .8, .5) * (.25 + .4 * grit) * mix(.25, 1., o.fade);
  // before the colours come back there is a first, very wet layer of a single blue-grey pigment
  float first = clamp((1. - steps) * (.62 - .2 * tooth) + rim * .16 * o.fade, 0., 1.) * (o.sky ? .45 : mix(.45, 1., o.fade));
  vec3 bare = paper * mix(vec3(1), vec3(.42, .55, .7), first);
  return mix(mix(bare, wash, o.m), vec3(.3, .32, .42), sketch * mix(.85, .42, o.m));
}`,
};
