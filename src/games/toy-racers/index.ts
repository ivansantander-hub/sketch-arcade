import type { GameModule } from '../../engine/game';
import { random } from '../../engine/math';
import { CAR_COUNT } from './cars';
import { Career } from './career/career';
import { CIRCUITS } from './circuits';
import { STOCK } from './driving';
import { drawOutline, Race } from './race';
import { Track } from './track';

const outlines = new Map<number, [number, number][]>();

/** A single race without the career: five rivals, different ones on each circuit. */
export const create: GameModule['create'] = (context, { level, choice }) => {
  const rnd = random(level * 31 + 5);
  const cars: number[] = [];
  while (cars.length < 5) {
    const car = Math.floor(rnd() * CAR_COUNT);
    if (car !== choice && !cars.includes(car)) cars.push(car);
  }
  const rivals = cars.map((car, i) => ({ car, pace: 48.1 - i * 0.7, hold: 116 }));
  return new Race(context, {
    circuit: level,
    car: choice,
    tune: { ...STOCK, tank: 2 },
    mode: 'race',
    rivals,
    intro: false,
    music: false,
  });
};

export function drawLevel(c: CanvasRenderingContext2D, level: number) {
  let line = outlines.get(level);
  if (!line) {
    line = new Track(CIRCUITS[level]).samples.filter((_, i) => i % 5 === 0).map((s) => [s.p.x, s.p.z]);
    outlines.set(level, line);
  }
  drawOutline(c, line, 120, 90, 5, 1);
}

export const story: GameModule['story'] = (context, host) => new Career(context, host, drawLevel);
