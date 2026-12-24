import type { Style } from './index';

/** Rows of overlapping discs that catch the light one after another. */
export const sequins: Style = {
  name: { en: 'Sequins', es: 'Lentejuelas' },
  paper: '#2a1146',
  ink: '#ffe9ff',
  accent: '#ff3fa4',
  font: 'Bungee, sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  float size = 12.;
  vec3 r = vec3(.05, .02, .1);
  // from the row above to the row below, so that lower discs cover the upper ones
  for (int j = 1; j >= -1; j--) for (int i = -1; i <= 1; i++) {
    vec2 id = floor(o.q / size) + vec2(i, j);
    vec2 at = (id + vec2(.5 + .5 * mod(id.y, 2.), .5)) * size, d = (o.q - at) / size;
    float l = length(d);
    if (l > .78) continue;
    vec3 c = vivid(won(world(at * px / res), o.m), 1.3);
    float flash = pow(.5 + .5 * sin(time * 2.2 + hash(id) * 40.), 14.);
    float sheen = .72 + .5 * smoothstep(.5, -.6, d.y - d.x * .5) + .16 * hash(id + 3.);
    r = c * sheen * smoothstep(.78, .66, l) + flash * .75 * smoothstep(.7, .1, l) * (.3 + c);
    r *= .5 + .5 * smoothstep(.78, .7, l);
    r *= mix(.55, 1., smoothstep(.06, .11, length(d - vec2(0., .42))));
  }
  return r;
}`,
};
