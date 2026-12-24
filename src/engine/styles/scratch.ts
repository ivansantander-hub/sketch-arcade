import type { Style } from './index';

/** Scratch art: a sheet of black wax over a rainbow. Light is scratched out of the dark. */
export const scratch: Style = {
  name: { en: 'Scratch art', es: 'Raspado arcoíris' },
  paper: '#121116',
  ink: '#f6f0ff',
  accent: '#c0378f',
  font: 'Chewy, sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  float grit = noise(o.q * .9) * .6 + noise(o.q * 2.6) * .4;
  vec3 wax = vec3(.055, .05, .07) + .03 * noise(o.q * .5) + .02 * smoothstep(.6, .9, noise(o.q * vec2(.02, .3)));
  vec3 rainbow = hue(o.q.x * .00062 + o.q.y * .00085 + fbm(o.q * .0016) * .7 + seed);
  rainbow = mix(rainbow, vec3(1), .2) * (.88 + .24 * noise(o.q * .05));
  vec3 foil = mix(vec3(.72, .74, .8), rainbow, o.m);
  float e = max(edge(vUv + wobble(3.2), 1.05, .7), .5 * edge(vUv - wobble(4.6), .8, .6));
  float a = 0.;
  if (o.sky) a = step(.9975, hash(floor(o.q / 5.))) * .9 + rows(o.q * vec2(.25, 1.), .07) * smoothstep(.35, .75, o.clouds) * .35;
  else a = strokes(o.p, o.dist, 1., 8.) * smoothstep(.3, .62, o.light)
         + strokes(o.p * vec2(1., 1.2), o.dist, -1., 8.) * smoothstep(.55, .85, o.light);
  if (o.loud) a = .8 + .2 * strokes(o.p, o.dist, 1., 6.);
  float cut = smoothstep(.25, .5, max(e, min(a, 1.) * .85) * (.6 + .65 * grit)) * mix(.3, 1., o.fade);
  if (o.loud) foil = mix(foil, max(o.col * 1.25, vec3(.08)), .8);
  return mix(wax, foil, cut);
}`,
};
