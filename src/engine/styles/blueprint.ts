import type { Style } from './index';

/** White lines on blue paper with a measured grid, as if the world were still being designed. */
export const blueprint: Style = {
  name: { en: 'Blueprint', es: 'Plano técnico' },
  paper: '#123a78',
  ink: '#e9f3ff',
  accent: '#e8842c',
  font: '"Share Tech Mono", sans-serif',
  glsl: /* glsl */ `
float rule(vec2 q, float gap, float w) { vec2 d = abs(fract(q / gap + .5) - .5) * gap; return 1. - smoothstep(w * .5, w, min(d.x, d.y)); }
vec3 draw(Px o) {
  float fibre = fbm(o.q * vec2(.01, .03));
  vec3 paper = vec3(.058, .2, .445) + .05 * (fibre - .5) - .012 * noise(o.q * 1.4);
  paper += vec3(.05, .09, .13) * (rule(o.q, 30., 1.1) * .5 + rule(o.q, 150., 1.6) * .8);
  float e = edge(vUv + wobble(.9), .85, .8);
  // strokes of the ruler run a little past the corners
  float past = max(edge(vUv + vec2(9., 0.) * px / res, .6, 0.), edge(vUv - vec2(0., 9.) * px / res, .6, 0.));
  float line = max(e * .95, past * .16) * mix(.35, 1., o.fade);
  vec3 white = vec3(.93, .97, 1.);
  vec3 r = paper;
  if (!o.sky) {
    float hatch = strokes(o.p, o.dist, 1., 7.) * smoothstep(.55, .2, o.light) * .3;
    vec3 tint = mix(vec3(.25, .55, .85), pure(o.col), .35);
    r = mix(r, tint, (.1 + .2 * o.light) * o.m * o.fade);
    line = max(line, hatch * mix(.3, 1., o.fade));
  } else line = max(line, smoothstep(.08, 0., abs(o.clouds - .5)) * .22 * step(.5, fract((o.q.x + o.q.y) * .05)));
  if (o.loud) r = mix(paper, o.col, .8);
  r = mix(r, white, line);
  vec2 g = vUv - .5;
  return r * (1. - .3 * dot(g, g));
}`,
};
