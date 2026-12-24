import type { Style } from './index';

/** A long exposure in the dark: only borders and lamps leave a trace. */
export const light: Style = {
  name: { en: 'Light painting', es: 'Pintura de luz' },
  paper: '#0a0b1e',
  ink: '#e8f6ff',
  accent: '#23d5c5',
  font: '"Share Tech Mono", monospace',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  vec3 tone = mix(vec3(.55, .6, .75), pure(vivid(o.col, 1.4)), o.m);
  vec2 w = wobble(2.);
  float core = edge(vUv + w, 1.2, .25), halo = edge(vUv + w, 4.5, .15), far_ = edge(vUv, 11., .1);
  float power = mix(.2, 1., o.fade) * (o.loud ? 1. : .62);
  vec3 r = mix(skyLow, skyTop, vUv.y) * .16 + vec3(.012, .014, .04);
  if (o.sky) r += step(.9965, hash(floor(o.q / 2.5))) * (.35 + .5 * sin(time * 2. + hash(floor(o.q / 2.5)) * 90.)) + skyAt(o.dir) * .05;
  else r += o.col * o.col * (o.loud ? .75 : .1);
  r += tone * (halo * .34 + far_ * .13) * power + mix(tone, vec3(1), .55) * core * power;
  if (o.loud) r += tone * pow(o.light, 1.5) * .6;
  return r;
}`,
};
