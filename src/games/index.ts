import type { GameInfo } from '../engine/game';
import { party } from './party';
import { cars, circuits } from './toy-racers/names';

const steer = { en: 'Steer', es: 'Girar' };
const move = { en: 'Move', es: 'Moverse' };
const one = [{ en: 'Play', es: 'Jugar' }];

/** The first eight. */
export const originals: readonly GameInfo[] = [
  {
    id: 'toy-racers',
    style: 'pencil',
    title: { en: 'Toy Racers', es: 'Carritos' },
    tagline: {
      en: 'They took your car. Climb the List, race by race, through a giant house.',
      es: 'Te quitaron tu carro. Sube por la Lista, carrera a carrera, en una casa gigante.',
    },
    goal: {
      en: 'Three laps against five rivals. Hold a drift and let go for a turbo; paint puddles give one too.',
      es: 'Tres vueltas contra cinco rivales. Derrapa y suelta para soltar un turbo; los charcos de pintura también dan uno.',
    },
    touch: {
      en: 'Drag to steer. The car accelerates by itself; tap for nitro.',
      es: 'Arrastra para girar. El carro acelera solo; toca para usar el nitro.',
    },
    controls: [
      { action: steer, keys: '← →', pad: 'L' },
      { action: { en: 'Accelerate', es: 'Acelerar' }, keys: '↑', pad: '{RT} / {A}' },
      { action: { en: 'Brake', es: 'Frenar' }, keys: '↓', pad: '{LT} / {B}' },
      { action: { en: 'Drift', es: 'Derrapar' }, keys: 'Space', pad: '{X} / {RB}' },
      { action: { en: 'Nitro', es: 'Nitro' }, keys: 'Shift / N', pad: '{Y} / {LB}' },
    ],
    score: 'time',
    levels: circuits,
    choices: { label: { en: 'Car', es: 'Carro' }, names: cars },
    load: () => import('./toy-racers'),
  },
  {
    id: 'paper-plane',
    style: 'watercolor',
    title: { en: 'Paper Plane', es: 'Avión de papel' },
    tagline: {
      en: 'Glide over an island town and give it back its colours.',
      es: 'Planea sobre un pueblo en una isla y devuélvele los colores.',
    },
    goal: {
      en: 'Fly through the twelve rings. Each one spills paint over the town.',
      es: 'Cruza los doce aros. Cada uno derrama pintura sobre el pueblo.',
    },
    touch: { en: 'Drag to fly.', es: 'Arrastra para volar.' },
    controls: [
      { action: steer, keys: '← →', pad: 'L' },
      { action: { en: 'Up and down', es: 'Subir y bajar' }, keys: '↑ ↓', pad: 'L' },
      { action: { en: 'Faster', es: 'Más rápido' }, keys: 'Space', pad: '{RT} / {A}' },
    ],
    score: 'time',
    levels: one,
    load: () => import('./paper-plane'),
  },
  {
    id: 'ink-koi',
    style: 'ink',
    title: { en: 'Ink Koi', es: 'Koi de tinta' },
    tagline: {
      en: 'Swim up a misty river to become a dragon.',
      es: 'Nada río arriba entre la niebla hasta volverte dragón.',
    },
    goal: {
      en: 'Dodge the rocks, leap over the logs and collect lanterns. Three hits and the river wins.',
      es: 'Esquiva las rocas, salta los troncos y recoge faroles. Con tres golpes gana el río.',
    },
    touch: { en: 'Drag to swim, tap to leap.', es: 'Arrastra para nadar, toca para saltar.' },
    controls: [
      { action: { en: 'Swim', es: 'Nadar' }, keys: '← →', pad: 'L' },
      { action: { en: 'Leap', es: 'Saltar' }, keys: 'Space / ↑', pad: '{A}' },
    ],
    score: 'points',
    levels: one,
    load: () => import('./ink-koi'),
  },
  {
    id: 'starry-flock',
    style: 'oil',
    title: { en: 'Starry Flock', es: 'Rebaño estrellado' },
    tagline: {
      en: 'A sheepdog, a swirling night and sheep that will not listen.',
      es: 'Un perro pastor, una noche en remolinos y ovejas que no hacen caso.',
    },
    goal: {
      en: 'Sheep run away from you: get behind them and drive all of them into the pen.',
      es: 'Las ovejas huyen de ti: ponte detrás y llévalas a todas al corral.',
    },
    touch: { en: 'Drag to run, tap to bark.', es: 'Arrastra para correr, toca para ladrar.' },
    controls: [
      { action: move, keys: '← ↑ ↓ →', pad: 'L' },
      { action: { en: 'Bark', es: 'Ladrar' }, keys: 'Space', pad: '{A}' },
    ],
    score: 'time',
    levels: [
      { en: '6 sheep', es: '6 ovejas' },
      { en: '10 sheep', es: '10 ovejas' },
      { en: '16 sheep', es: '16 ovejas' },
    ],
    load: () => import('./starry-flock'),
  },
  {
    id: 'chalk-golf',
    style: 'chalk',
    title: { en: 'Blackboard Golf', es: 'Golf de tablero' },
    tagline: {
      en: 'Mini golf over a lesson that nobody wiped off.',
      es: 'Minigolf sobre una clase que nadie borró.',
    },
    goal: {
      en: 'Nine holes. Aim, hold to load the shot and let go. Fewest strokes wins.',
      es: 'Nueve hoyos. Apunta, mantén para cargar y suelta. Gana quien haga menos golpes.',
    },
    touch: { en: 'Pull back like a slingshot and let go.', es: 'Tira hacia atrás como una cauchera y suelta.' },
    controls: [
      { action: { en: 'Aim', es: 'Apuntar' }, keys: '← →', pad: 'L' },
      { action: { en: 'Hold and let go', es: 'Mantener y soltar' }, keys: 'Space', pad: '{A} / {RT}' },
    ],
    score: 'strokes',
    levels: one,
    load: () => import('./chalk-golf'),
  },
  {
    id: 'blueprint-tower',
    style: 'blueprint',
    title: { en: 'Blueprint Tower', es: 'Torre en plano' },
    tagline: {
      en: 'One crane, one button and a tower that wants to touch space.',
      es: 'Una grúa, un botón y una torre que quiere tocar el espacio.',
    },
    goal: {
      en: 'Drop each floor right on top of the last one. Whatever sticks out is cut off.',
      es: 'Suelta cada piso justo encima del anterior. Lo que sobre se corta.',
    },
    touch: { en: 'Tap to drop.', es: 'Toca para soltar.' },
    controls: [{ action: { en: 'Drop the floor', es: 'Soltar el piso' }, keys: 'Space', pad: '{A}' }],
    score: 'points',
    levels: one,
    load: () => import('./blueprint-tower'),
  },
  {
    id: 'pop-monster',
    style: 'print',
    title: { en: 'Pop Monster', es: 'Monstruo pop' },
    tagline: {
      en: 'You are the monster. The city is made of cardboard.',
      es: 'Tú eres el monstruo. La ciudad es de cartón.',
    },
    goal: {
      en: 'Ninety seconds to flatten as much as you can. Chain hits to multiply; dodge the helicopters’ balloons.',
      es: 'Noventa segundos para aplastar todo lo que puedas. Encadena golpes para multiplicar y esquiva los globos de los helicópteros.',
    },
    touch: { en: 'Drag to walk, tap to roar.', es: 'Arrastra para caminar, toca para rugir.' },
    controls: [
      { action: move, keys: '← ↑ ↓ →', pad: 'L' },
      { action: { en: 'Roar (when charged)', es: 'Rugir (con carga)' }, keys: 'Space', pad: '{A}' },
    ],
    score: 'points',
    levels: one,
    load: () => import('./pop-monster'),
  },
  {
    id: 'rainbow-dragon',
    style: 'scratch',
    title: { en: 'Rainbow Dragon', es: 'Alebrije' },
    tagline: {
      en: 'A dragon of light that grows with every star it eats.',
      es: 'Un dragón de luz que crece con cada estrella que se come.',
    },
    goal: {
      en: 'Eat stars and scratch the night open. Do not touch your own tail or the thorns.',
      es: 'Come estrellas y raspa la noche. No toques tu propia cola ni las espinas.',
    },
    touch: { en: 'Drag to turn, tap to dash.', es: 'Arrastra para girar, toca para acelerar.' },
    controls: [
      { action: steer, keys: '← →', pad: 'L' },
      { action: { en: 'Dash', es: 'Impulso' }, keys: 'Space', pad: '{A} / {RT}' },
    ],
    score: 'points',
    levels: one,
    load: () => import('./rainbow-dragon'),
  },
];

export { party };
/** The catalogue, in the order in which it is shown. */
export const games: readonly GameInfo[] = [...party, ...originals];
