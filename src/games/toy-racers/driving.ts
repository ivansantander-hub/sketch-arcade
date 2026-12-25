import { clamp } from '../../engine/math';
import { type Damage, hitRail, impaired, noDamage, pull, settle } from './crash';
import { HALF, type Track } from './track';

export const LAPS = 3;
const GRAVITY = 72;
const EDGE = HALF - 1.15; // the middle of a car cannot go closer to the rail

/** A car in the coordinates of the track: how far, how much to the side and how high above it. */
export interface Racer {
  distance: number;
  side: number;
  height: number;
  /** Direction compared with the track; positive looks to the right. */
  angle: number;
  speed: number;
  /** Speed up or down in the world, kept to know when the car takes off. */
  fall: number;
  steer: number;
  boost: number;
  drift: number; // -1 left, 0 none, 1 right
  charge: number;
  slide: number;
  airborne: boolean;
  /** Time at the finish, or 0. */
  finished: number;
  lane: number;
  pace: number;
  /** How well a rival holds a bend. */
  hold: number;
  /** Heavy cars win the collisions. 1 is a normal car. */
  mass: number;
  damage: Damage;
  /** Speed to the side left by a blow. */
  shove: number;
  /** What is left of a spin after a hard blow, in radians. */
  whirl: number;
}

/** What makes one car different from another. */
export interface Tune {
  top: number;
  push: number;
  grip: number;
  /** Seconds of nitro in a full tank. */
  tank: number;
}
export const STOCK: Tune = { top: 49, push: 34, grip: 1, tank: 0 };

export const newRacer = (distance: number, side: number, lane = 0, pace = 0, hold = 116, mass = 1): Racer => ({
  distance,
  side,
  lane,
  pace,
  hold,
  mass,
  damage: noDamage(),
  shove: 0,
  whirl: 0,
  height: 0,
  angle: 0,
  speed: 0,
  fall: 0,
  steer: 0,
  boost: 0,
  drift: 0,
  charge: 0,
  slide: 0,
  airborne: false,
  finished: 0,
});

export interface Pedals {
  steer: number;
  gas: number;
  brake: number;
  drift: boolean;
}
export interface Events {
  scrape: boolean;
  /** Speed of a blow against the rail, or 0. */
  crash: number;
  landed: boolean;
  turbo: number;
}

/** Moves along the track and flies over whatever drops away faster than gravity. */
function advance(car: Racer, track: Track, dt: number) {
  const before = track.at(car.distance);
  const y = before.p.y + car.side * before.r.y + car.height;
  car.distance += car.speed * Math.cos(car.angle) * dt;
  const after = track.at(car.distance);
  // between samples the surface goes on along its slope
  const f = car.distance / track.step - Math.floor(car.distance / track.step);
  const surface = after.p.y + after.t.y * f * track.step + car.side * after.r.y;
  const slope = after.t.y * car.speed;
  if (after.loop || after.u.y < 0.7) {
    car.height = 0;
    car.fall = slope;
    car.airborne = false;
    return false;
  }
  const flying = car.fall - GRAVITY * dt;
  const next = y + flying * dt;
  const wasFlying = car.airborne;
  car.airborne = next > surface + (wasFlying ? 0 : 0.12);
  if (car.airborne) {
    car.height = next - surface;
    car.fall = flying;
    return false;
  }
  const hard = wasFlying && car.fall < -13;
  car.height = 0;
  car.fall = slope;
  return hard;
}

export function drive(car: Racer, track: Track, pedals: Pedals, dt: number, healthy = STOCK): Events {
  const tune = impaired(healthy, car.damage);
  const dizzy = car.whirl !== 0;
  const events: Events = { scrape: false, crash: 0, landed: false, turbo: 0 };
  const here = track.at(car.distance);
  const wanted = clamp(pedals.steer + pull(car.damage) * clamp(car.speed / 40, 0, 1), -1, 1) * (dizzy ? 0.25 : 1);
  car.steer += (wanted - car.steer) * Math.min(1, dt * 10);
  car.boost = Math.max(0, car.boost - dt);

  if (!car.drift && !dizzy && pedals.drift && Math.abs(pedals.steer) > 0.25 && car.speed > 22 && !car.airborne) {
    car.drift = Math.sign(pedals.steer);
    car.charge = 0;
  } else if (car.drift && (!pedals.drift || car.speed < 16)) {
    if (car.charge > 0.6) {
      events.turbo = Math.min(1.5, 0.35 + car.charge * 0.6);
      car.boost = Math.max(car.boost, events.turbo);
    }
    car.drift = 0;
  }

  const top = tune.top + (car.boost > 0 ? 17 : 0);
  if (!car.airborne) {
    if (pedals.gas && !dizzy && car.speed < top)
      car.speed += (car.boost > 0 ? 70 : tune.push) * pedals.gas * (1 - (Math.max(0, car.speed) / top) * 0.72) * dt;
    if (pedals.brake) car.speed -= (car.speed > 0 ? 62 : 20) * pedals.brake * dt;
    if (!pedals.gas && !pedals.brake) car.speed -= car.speed * 0.8 * dt;
    if (car.speed > top) car.speed -= (car.speed - top) * 2.4 * dt;
    car.speed -= here.t.y * 9 * dt;
    if (here.loop) car.speed = Math.max(car.speed, 30); // nobody falls off a loop
    car.speed = Math.max(car.speed, -10);

    const grip = clamp(car.speed / 16, -1, 1);
    let turn = car.steer * 1.55 * tune.grip;
    if (car.drift) {
      // the drift goes on by itself; the stick opens or closes it
      turn = car.drift * 1.15 + car.steer * 1.25;
      car.charge += dt * (0.55 + Math.max(0, car.steer * car.drift) * 0.75);
    } else car.angle -= car.angle * (1 - Math.min(1, Math.abs(car.steer) * 1.4)) * 3.2 * dt;
    car.angle += turn * grip * dt;
    // the rails guide the car through part of each bend; the rest is up to the driver
    car.angle -= car.speed * here.k * (car.drift ? 0.62 : 1 - 0.6 * tune.grip) * dt;
    if (here.loop) car.angle -= car.angle * 5 * dt;
  }
  car.angle = clamp(car.angle, -0.8, 0.8);
  car.slide += ((car.drift ? -car.drift * 5 : 0) - car.slide) * Math.min(1, dt * 5);
  car.side += (car.speed * Math.sin(car.angle) + car.slide) * dt;
  if (Math.abs(car.side) > EDGE) {
    const s = Math.sign(car.side);
    events.crash = here.loop ? 0 : hitRail(car, s);
    if (car.angle * s > 0.06 || Math.abs(car.slide) > 3) {
      events.scrape = true;
      car.speed -= car.speed * Math.min(0.5, Math.abs(car.angle) * 5 * dt + 0.35 * dt);
      car.angle -= car.angle * Math.min(1, dt * 14);
    }
    car.side = s * EDGE;
  }
  settle(car, dt);
  events.landed = advance(car, track, dt);
  return events;
}

/** Rivals choose a lane, brake for bends and stay within reach of the player. */
export function driveRival(
  car: Racer,
  track: Track,
  others: readonly Racer[],
  leader: Racer,
  clock: number,
  dt: number,
) {
  const bend = track.sharpest(car.distance + 4, car.distance + 26);
  const gap = leader.distance - car.distance;
  const { front, left, right } = car.damage;
  const cruise =
    car.pace *
    (1 - front * 0.17 - Math.max(left, right) * 0.07) *
    (car.whirl ? 0.6 : 1) *
    (1 + clamp(gap / 220, -0.13, 0.17));
  const goal = Math.min(cruise, Math.sqrt(car.hold / (bend + 0.001)));
  car.speed += clamp(goal - car.speed, -44 * dt, 25 * dt);
  if (track.at(car.distance).loop) car.speed = Math.max(car.speed, 30);
  let lane = car.lane + Math.sin(clock * 0.6 + car.lane * 3) * 1.1;
  for (const other of others) {
    const ahead = other.distance - car.distance;
    if (other !== car && ahead > -3 && ahead < 10 && Math.abs(other.side - car.side) < 2.4)
      lane = other.side + (car.side >= other.side ? 3 : -3);
  }
  const before = car.side;
  car.side += clamp(clamp(lane, -EDGE + 0.3, EDGE - 0.3) - car.side, -5 * dt, 5 * dt);
  car.angle += ((car.side - before) / Math.max(dt, 0.001) / 30 - car.angle) * Math.min(1, dt * 8);
  car.steer = clamp(track.at(car.distance + 5).k * 16, -1, 1);
  settle(car, dt);
  advance(car, track, dt);
}

/** Good enough to win now and then: follows the middle of the road ahead. */
export function autopilot(car: Racer, track: Track): Pedals {
  const ahead = track.at(car.distance + 7 + car.speed * 0.12);
  const target = clamp(-ahead.k * 40, -2.4, 2.4) * -1;
  const steer = clamp((target - car.side) * 0.16 - car.angle * 1.9 + car.speed * ahead.k * 0.27, -1, 1);
  return { steer, gas: 1, brake: 0, drift: false };
}
