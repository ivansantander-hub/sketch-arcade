import type { Style } from './index';

/** Sticks of chalk on a green board that was wiped many times. Light is drawn, shadow is left empty. */
export const chalk: Style = {
  name: { en: 'Chalk', es: 'Tiza' },
  paper: '#22362f',
  ink: '#f1efe4',
  accent: '#e8a13c',
  font: '"Cabin Sketch", sans-serif',
  glsl: /* glsl */ `
vec3 draw(Px o) {
  float dust = fbm(o.q * vec2(.004, .012) + 3.) * .6 + fbm(o.q * vec2(.03, .008)) * .4;
  vec3 board = vec3(.115, .195, .168) + .075 * (dust - .35) + .02 * noise(o.q * .8);
  float grain = smoothstep(.34, .7, noise(o.q * .85) * .55 + noise(o.q * 2.1) * .45);
  vec2 wob = wobble(4.);
  float e = max(edge(vUv + wob, 1.7, .6), .55 * edge(vUv - wob * 1.4, 1.2, .5));
  vec3 stick = mix(vec3(.95, .94, .89), mix(vec3(1), pure(o.col), .62), o.m);
  float fill = 0.;
  if (o.sky) fill = rows(o.q * vec2(.5, 1.), .085) * smoothstep(.2, .7, o.clouds) * .4;
  else fill = strokes(o.p, o.dist, 1., 13.) * smoothstep(.22, .8, o.light) * .62 * mix(.5, 1., o.m)
            + smoothstep(.3, 1., o.light) * .13 * mix(.3, 1., o.m)
            + smoothstep(.66, .8, o.light) * step(.8, o.n.y) * .6;
  if (o.loud) fill = .62 + .3 * strokes(o.p, o.dist, -1., 9.);
  float mark = max(e * (.45 + .75 * grain), fill * (.25 + .9 * grain)) * mix(.35, 1., o.fade);
  vec3 r = mix(board, stick, clamp(mark, 0., 1.));
  return r + stick * .035 * smoothstep(.4, 1., o.light) * (o.sky ? 0. : 1.);
}`,
};
