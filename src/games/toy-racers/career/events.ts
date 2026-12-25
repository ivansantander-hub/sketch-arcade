import type { Text } from '../../../engine/i18n';

export type Mode = 'race' | 'knockout' | 'clock' | 'drift' | 'chase' | 'duel';

export interface CareerEvent {
  /** Which circuit; each one is used once, in order. */
  circuit: number;
  chapter: number;
  mode: Mode;
}

/** Five chapters of five circuits; the last of each is the duel with its boss. */
const MODES: readonly (readonly Mode[])[] = [
  ['race', 'clock', 'race', 'chase', 'duel'],
  ['race', 'drift', 'knockout', 'race', 'duel'],
  ['clock', 'race', 'chase', 'knockout', 'duel'],
  ['drift', 'race', 'knockout', 'chase', 'duel'],
  ['knockout', 'clock', 'race', 'chase', 'duel'],
];
export const EVENTS: readonly CareerEvent[] = MODES.flatMap((modes, chapter) =>
  modes.map((mode, i) => ({ mode, chapter, circuit: chapter * 5 + i })),
);
/** Stars that a boss asks for before accepting a duel; its chapter has twelve. */
export const BOSS_STARS = 8;
export const EVENT_COINS = 130;

export const modeNames: Record<Mode, Text> = {
  race: { en: 'Race', es: 'Carrera' },
  knockout: { en: 'Knockout', es: 'Eliminación' },
  clock: { en: 'Against the clock', es: 'Contrarreloj' },
  drift: { en: 'Drift show', es: 'Derrapes' },
  chase: { en: 'Vacuum chase', es: 'Huye de la aspiradora' },
  duel: { en: 'Duel', es: 'Duelo' },
};
export const modeRules: Record<Mode, Text> = {
  race: {
    en: 'Three laps against five rivals. First place gives three stars, second two, third one.',
    es: 'Tres vueltas contra cinco rivales. El primer puesto da tres estrellas, el segundo dos y el tercero una.',
  },
  knockout: {
    en: 'The last two are out at the end of each lap. Only one car sees the third flag.',
    es: 'Los dos últimos salen al final de cada vuelta. Solo un carro ve la tercera bandera.',
  },
  clock: {
    en: 'Alone on the track. Three laps, three times to beat.',
    es: 'Tú y la pista. Tres vueltas y tres tiempos por vencer.',
  },
  drift: {
    en: 'Only drifting gives points. Hold on through the whole bend and chain one with the next.',
    es: 'Solo derrapar da puntos. Aguanta toda la curva y encadena una con otra.',
  },
  chase: {
    en: 'The robot vacuum has seen you. Finish two laps before it catches you three times.',
    es: 'La aspiradora robot te vio. Termina dos vueltas antes de que te alcance tres veces.',
  },
  duel: {
    en: 'Just you and the boss, three laps. The winner takes the car.',
    es: 'Tú contra el jefe, tres vueltas. Quien gana se queda con el carro.',
  },
};
