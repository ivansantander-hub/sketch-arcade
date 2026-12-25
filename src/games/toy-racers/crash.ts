import { clamp, mod } from '../../engine/math';
import type { Racer, Tune } from './driving';
import { HALF } from './track';

/** How broken each side of a car is, from 0 to 1. */
export interface Damage {
  /** The engine: less speed and less push. */
  front: number;
  /** The tank: less nitro. */
  rear: number;
  /** Wheels and steering: less grip, and the car pulls to that side. */
  left: number;
  right: number;
}
export const noDamage = (): Damage => ({ front: 0, rear: 0, left: 0, right: 0 });
export const ZONES = ['front', 'rear', 'left', 'right'] as const;
export type Zone = (typeof ZONES)[number];
/** The whole car, 0 to 1. */
export const wear = (d: Damage) => (d.front + d.rear + d.left + d.right) / 4;

/** A broken car never stops: it always gets to the finish, only worse. */
export function impaired(tune: Tune, d: Damage): Tune {
  const sides = Math.max(d.left, d.right);
  return {
    top: tune.top * (1 - d.front * 0.17 - sides * 0.05),
    push: tune.push * (1 - d.front * 0.4 - d.rear * 0.08),
    grip: tune.grip * (1 - sides * 0.13),
    tank: tune.tank * (1 - d.rear * 0.65),
  };
}
/** How much the bent wheels steer on their own; positive to the right. */
export const pull = (d: Damage) => (d.right - d.left) * 0.2;

export interface Hit {
  /** Speed of the impact. */
  power: number;
  a: Racer;
  b: Racer;
}

const LONG = 4.4;
const WIDE = 2.1;
/** Slower touches than this only push. */
const SOFT = 4;
const SPIN_OUT = 15;
const EDGE = HALF - 1.15;

export const hurt = (car: Racer, zone: Zone, amount: number) => {
  car.damage[zone] = clamp(car.damage[zone] + amount, 0, 1);
};
/** Speed across the track. */
export const across = (car: Racer) => car.speed * Math.sin(car.angle) + car.slide + car.shove;

/** A blow that is hard enough turns the car around and leaves its driver dizzy for a moment. */
function daze(car: Racer, power: number, side: number) {
  if (power < SPIN_OUT || car.whirl) return;
  car.whirl = Math.PI * 2 * (Math.sign(side) || 1);
  car.speed *= 0.72;
  car.drift = 0;
}

/**
 * Two cars that touch. They exchange speed according to their mass, like the metal toys they are:
 * a light car flies off a heavy one, which hardly notices.
 */
export function collide(a: Racer, b: Racer, length: number): Hit | undefined {
  const along = mod(a.distance - b.distance + length / 2, length) - length / 2;
  const aside = a.side - b.side;
  const deep = LONG - Math.abs(along);
  const wide = WIDE - Math.abs(aside);
  if (deep <= 0 || wide <= 0 || Math.abs(a.height - b.height) > 1.6) return undefined;
  const total = a.mass + b.mass;
  const shareA = b.mass / total;
  const shareB = a.mass / total;
  if (deep < wide * 1.4) {
    // one runs into the back of the other
    const [rear, front] = along > 0 ? [b, a] : [a, b];
    const [rearShare, frontShare] = along > 0 ? [shareB, shareA] : [shareA, shareB];
    rear.distance -= deep * rearShare;
    front.distance += deep * frontShare;
    const power = rear.speed - front.speed;
    if (power <= 0) return undefined;
    rear.speed -= power * 1.35 * rearShare;
    front.speed += power * 1.35 * frontShare;
    const lever = clamp((rear.side - front.side) / WIDE, -1, 1);
    front.shove -= lever * power * 0.3 * frontShare;
    rear.shove += lever * power * 0.2 * rearShare;
    const force = Math.max(0, power - SOFT) * 0.026;
    hurt(rear, 'front', force * rearShare * 1.5);
    hurt(front, 'rear', force * frontShare * 1.9);
    daze(front, power * frontShare * 1.7 * (0.5 + Math.abs(lever)), lever);
    return { power, a: rear, b: front };
  }
  const s = Math.sign(aside) || 1;
  a.side = clamp(a.side + s * wide * shareA, -EDGE, EDGE);
  b.side = clamp(b.side - s * wide * shareB, -EDGE, EDGE);
  const power = (across(b) - across(a)) * s;
  if (power <= 0) return undefined;
  a.shove += s * power * 1.3 * shareA;
  b.shove -= s * power * 1.3 * shareB;
  a.angle *= 0.6;
  b.angle *= 0.6;
  const force = Math.max(0, power - SOFT) * 0.03;
  hurt(a, s > 0 ? 'left' : 'right', force * shareA * 2);
  hurt(b, s > 0 ? 'right' : 'left', force * shareB * 2);
  // a push on the back wheels turns the car around
  const lever = along / LONG;
  daze(a, power * shareA * 2 * (0.7 + Math.max(0, -lever)), s);
  daze(b, power * shareB * 2 * (0.7 + Math.max(0, lever)), -s);
  return { power, a, b };
}

/** Against the rail. Returns the speed of the blow; sliding along it does no harm. */
export function hitRail(car: Racer, side: number) {
  const power = across(car) * side;
  if (power < 6) return 0;
  car.shove = -side * power * 0.55;
  car.slide = 0;
  car.speed -= power * 0.55;
  const force = ((power - 6) * 0.017) / car.mass;
  hurt(car, side > 0 ? 'right' : 'left', force);
  hurt(car, 'front', force * Math.min(1, Math.abs(car.angle) * 1.6));
  car.angle *= -0.3;
  daze(car, power * 0.8, side);
  return power;
}

/** What is left of the blows: they fade in less than a second. */
export function settle(car: Racer, dt: number) {
  car.side = clamp(car.side + car.shove * dt, -EDGE, EDGE);
  car.shove -= car.shove * Math.min(1, dt * 4.5);
  if (!car.whirl) return;
  const left = Math.abs(car.whirl) - dt * 7.5;
  car.whirl = left > 0 ? Math.sign(car.whirl) * left : 0;
}

export function repair(car: Racer, amount: number) {
  for (const zone of ZONES) hurt(car, zone, -amount);
}
