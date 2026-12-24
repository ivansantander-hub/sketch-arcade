import type { Style } from './index';

/** Thousands of dots of clean colour that the eye mixes from afar. */
export const points: Style = {
  name: { en: 'Pointillism', es: 'Puntillismo' },
  paper: '#fdf6e3',
  ink: '#3b2f6b',
  accent: '#e0702a',
  font: 'Federo, sans-serif',
  glsl: /* glsl */ `
vec3 layer(vec3 r, Px o, float size, float k) {
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 id = floor(o.q / size) + vec2(i, j), at = (id + hash2(id + k)) * size;
    float l = length(o.q - at) / size;
    if (l > .62) continue;
    vec3 c = won(world(at * px / res), o.m);
    float h = hash(id + k * 3.);
    // neighbours lean to opposite hues and add up to the true colour
    c = vivid(c, 1.5) + (hue(h) - .5) * .3;
    r = mix(r, c * (.94 + .16 * hash(id + k + 7.)), smoothstep(.6, .48, l) * .95);
  }
  return r;
}
vec3 draw(Px o) {
  vec3 r = vec3(.985, .955, .87) - .04 * noise(o.q * .7);
  r = layer(r, o, 11., 1.);
  r = layer(r, o, 8., 5.);
  return layer(r, o, 5.6, 9.);
}`,
};
