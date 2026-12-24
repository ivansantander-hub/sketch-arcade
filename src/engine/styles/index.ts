import type { Text } from '../i18n';
import { blueprint } from './blueprint';
import { chalk } from './chalk';
import { ink } from './ink';
import { oil } from './oil';
import { pencil } from './pencil';
import { print } from './print';
import { scratch } from './scratch';
import { watercolor } from './watercolor';

/** A way of drawing. `glsl` defines `vec3 draw(Px o)`; the colours dress the menus to match. */
export interface Style {
  name: Text;
  glsl: string;
  paper: string;
  ink: string;
  accent: string;
  font: string;
}

export const styles = { pencil, watercolor, ink, oil, chalk, blueprint, print, scratch } satisfies Record<
  string,
  Style
>;
export type StyleId = keyof typeof styles;
export const styleIds: readonly StyleId[] = [
  'pencil',
  'watercolor',
  'ink',
  'oil',
  'chalk',
  'blueprint',
  'print',
  'scratch',
];
