import type { Text } from '../i18n';
import { beads } from './beads';
import { blueprint } from './blueprint';
import { cave } from './cave';
import { chalk } from './chalk';
import { collage } from './collage';
import { comic } from './comic';
import { crayon } from './crayon';
import { engraving } from './engraving';
import { felt } from './felt';
import { finger } from './finger';
import { glass } from './glass';
import { ink } from './ink';
import { knit } from './knit';
import { light } from './light';
import { map } from './map';
import { marker } from './marker';
import { mosaic } from './mosaic';
import { oil } from './oil';
import { pastel } from './pastel';
import { pencil } from './pencil';
import { points } from './points';
import { print } from './print';
import { scratch } from './scratch';
import { sequins } from './sequins';
import { shadow } from './shadow';
import { spray } from './spray';
import { watercolor } from './watercolor';
import { woodblock } from './woodblock';

/** A way of drawing. `glsl` defines `vec3 draw(Px o)`; the colours dress the menus to match. */
export interface Style {
  name: Text;
  glsl: string;
  paper: string;
  ink: string;
  accent: string;
  font: string;
}

export const styles = {
  pencil,
  watercolor,
  ink,
  oil,
  chalk,
  blueprint,
  print,
  scratch,
  crayon,
  sequins,
  pastel,
  mosaic,
  light,
  collage,
  glass,
  felt,
  comic,
  beads,
  engraving,
  marker,
  cave,
  spray,
  woodblock,
  map,
  knit,
  points,
  finger,
  shadow,
} satisfies Record<string, Style>;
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
  'crayon',
  'sequins',
  'pastel',
  'mosaic',
  'light',
  'collage',
  'glass',
  'felt',
  'comic',
  'beads',
  'engraving',
  'marker',
  'cave',
  'spray',
  'woodblock',
  'map',
  'knit',
  'points',
  'finger',
  'shadow',
];
