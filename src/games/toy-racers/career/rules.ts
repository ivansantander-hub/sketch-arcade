import { clamp } from '../../../engine/math';
import { autopilot, drive, LAPS, newRacer, type Pedals, type Racer, type Tune } from '../driving';
import { HALF, type Track } from '../track';
import { CARS, tuneOf } from './garage';
import { EVENTS, type Mode } from './events';

export interface Rival {
  car: number;
  pace: number;
  hold: number;
}

/** Times or points for one, two and three stars. */
export type Targets = readonly [number, number, number];

export const CHASE_LAPS = 2;
export const lapsOf = (mode: Mode) => (mode === 'chase' ? CHASE_LAPS : LAPS);

/** The car and parts that a driver is expected to have in each chapter; the clock is set with it. */
const EXPECTED = [
  { car: 0, parts: 0 },
  { car: 4, parts: 1 },
  { car: 9, parts: 2 },
  { car: 24, parts: 3 },
  { car: 15, parts: 3 },
] as const;
export function expectedTune(chapter: number): Tune {
  const { car, parts } = EXPECTED[chapter];
  return tuneOf(CARS[car].stats, { speed: parts, push: parts, grip: parts, nitro: parts });
}

export function rivalsOf(event: number, player: number, pick: (count: number) => number): Rival[] {
  const { mode, chapter } = EVENTS[event];
  const hold = 114 + chapter * 5;
  if (mode === 'duel') {
    const car = CARS.findIndex(({ origin }) => origin.kind === 'boss' && origin.chapter === chapter);
    return [{ car, pace: 47.2 + chapter * 1.4, hold: hold + 5 }];
  }
  if (mode === 'clock' || mode === 'drift' || mode === 'chase') return [];
  const cars: number[] = [];
  while (cars.length < 5) {
    const car = pick(CARS.length);
    if (car !== player && CARS[car].origin.kind !== 'boss' && !cars.includes(car)) cars.push(car);
  }
  return cars.map((car, i) => ({ car, pace: 47 + chapter * 1.28 - i * 1.2, hold }));
}

/** The vacuum is a little slower than a good lap and never far away. */
export const vacuumOf = (event: number): Rival => ({
  car: 0,
  pace: 42.5 + EVENTS[event].chapter * 1.3,
  hold: 112 + EVENTS[event].chapter * 5,
});

/** Seconds that a car of this kind takes when it is driven without mistakes nor nitro. */
export function parTime(track: Track, tune: Tune, laps = LAPS) {
  const car = newRacer(-5, 0);
  let time = 0;
  while (car.distance < laps * track.length && time < 240) {
    drive(car, track, autopilot(car, track), 1 / 60, tune);
    time += 1 / 60;
  }
  return time;
}
export function clockTargets(track: Track, event: number): Targets {
  const par = parTime(track, expectedTune(EVENTS[event].chapter));
  return [par * 1.15, par * 1.07, par * 1.01];
}

/** Holds a drift in every bend that deserves one. */
export function drifter(car: Racer, track: Track): Pedals {
  const pedals = autopilot(car, track);
  const bend = track.at(car.distance + 6).k;
  const wanted = Math.abs(bend) > 0.012 && !track.at(car.distance).loop;
  if (car.drift) {
    const going = wanted && Math.sign(bend) === car.drift && Math.abs(car.side) < HALF - 1.5;
    return { ...pedals, steer: clamp(pedals.steer - car.drift * 0.55, -1, 1), drift: going };
  }
  if (wanted) return { ...pedals, steer: Math.sign(bend) * Math.max(0.4, Math.abs(pedals.steer)), drift: true };
  return pedals;
}

/** Seconds without drifting that break a chain. */
const CHAIN_TIME = 2.2;

/** Counts the points of a drift show; each drift in the same chain is worth more. */
export class Chain {
  points = 0;
  links = 0;
  private calm = 0;
  private was = 0;

  get factor() {
    return clamp(1 + (this.links - 1) * 0.25, 1, 3);
  }

  update(car: Racer, dt: number) {
    if (car.drift) {
      if (!this.was) this.links++;
      this.calm = 0;
      if (!car.airborne) this.points += Math.max(0, car.speed) * 3 * this.factor * dt;
    } else {
      this.calm += dt;
      if (this.calm > CHAIN_TIME) this.links = 0;
    }
    this.was = car.drift;
  }
}

/** Points for one, two and three stars: a share of what a driver that drifts in every bend gets. */
export function driftTargets(track: Track, event: number): Targets {
  const tune = expectedTune(EVENTS[event].chapter);
  const car = newRacer(-5, 0);
  const chain = new Chain();
  for (let time = 0; car.distance < LAPS * track.length && time < 240; time += 1 / 60) {
    drive(car, track, drifter(car, track), 1 / 60, tune);
    chain.update(car, 1 / 60);
  }
  const share = (n: number) => Math.round((chain.points * n) / 100) * 100;
  return [share(0.2), share(0.36), share(0.55)];
}
