import { describe, expect, it } from 'vitest';
import { collide, impaired, repair, wear } from '../src/games/toy-racers/crash';
import { CIRCUITS } from '../src/games/toy-racers/circuits';
import { autopilot, drive, newRacer, STOCK } from '../src/games/toy-racers/driving';
import { Track } from '../src/games/toy-racers/track';

const LENGTH = 900;
const car = (distance: number, side: number, speed: number, mass = 1) =>
  Object.assign(newRacer(distance, side, 0, 0, 116, mass), { speed });

describe('collisions', () => {
  it('leaves cars that do not touch alone', () => {
    expect(collide(car(0, 0, 60), car(9, 0, 30), LENGTH)).toBeUndefined();
    expect(collide(car(0, -3, 60), car(1, 3, 30), LENGTH)).toBeUndefined();
  });

  it('passes speed forward, keeps the momentum and hurts the right ends', () => {
    const rear = car(0, 0, 60, 1.5);
    const front = car(4.2, 0.2, 40);
    const before = rear.speed * rear.mass + front.speed * front.mass;
    expect(collide(rear, front, LENGTH)?.power).toBe(20);
    expect(rear.speed).toBeLessThan(front.speed);
    expect(rear.damage.front).toBeGreaterThan(0.1);
    expect(front.damage.rear).toBeGreaterThan(rear.damage.front);
    expect(front.damage.front + rear.damage.rear).toBe(0);
    if (!front.whirl) expect(rear.speed * rear.mass + front.speed * front.mass).toBeCloseTo(before);
  });

  it('pushes the light car more than the heavy one', () => {
    const light = car(0, -1, 45, 0.65);
    const heavy = car(0.5, 0.9, 45, 1.7);
    light.angle = 0.25;
    collide(light, heavy, LENGTH);
    expect(Math.abs(light.shove)).toBeGreaterThan(Math.abs(heavy.shove) * 2);
    expect(light.damage.right).toBeGreaterThan(heavy.damage.left);
    expect(light.side).toBeLessThan(-1);
  });

  it('forgives a touch', () => {
    const a = car(0, 0, 47);
    const b = car(4.2, 0, 45);
    collide(a, b, LENGTH);
    expect(wear(a.damage) + wear(b.damage)).toBe(0);
  });

  it('works across the finish line', () => {
    expect(collide(car(LENGTH - 2, 0, 60), car(LENGTH + 2.1, 0, 30), LENGTH)).toBeDefined();
    expect(collide(car(LENGTH * 2 - 2, 0, 60), car(2.1, 0, 30), LENGTH)).toBeDefined();
  });
});

describe('damage', () => {
  const track = new Track(CIRCUITS[0]);
  const lap = (damage: Partial<ReturnType<typeof newRacer>['damage']>) => {
    const racer = newRacer(0, 0);
    Object.assign(racer.damage, damage);
    let time = 0;
    while (racer.distance < track.length && time < 120) {
      drive(racer, track, autopilot(racer, track), 1 / 60);
      time += 1 / 60;
    }
    return time;
  };

  it('makes the car worse, but it always finishes', () => {
    const healthy = lap({});
    expect(lap({ front: 0.5 })).toBeGreaterThan(healthy * 1.04);
    const ruin = lap({ front: 1, rear: 1, left: 1, right: 0.4 });
    expect(ruin).toBeGreaterThan(healthy * 1.12);
    expect(ruin).toBeLessThan(healthy * 1.8);
  });

  it('breaks what was hit', () => {
    const none = { front: 0, rear: 0, left: 0, right: 0 };
    const tune = { ...STOCK, tank: 2 };
    expect(impaired(tune, none)).toEqual(tune);
    expect(impaired(tune, { ...none, front: 1 }).top).toBeLessThan(tune.top * 0.9);
    expect(impaired(tune, { ...none, rear: 1 }).tank).toBeLessThan(1);
    expect(impaired(tune, { ...none, left: 1 }).grip).toBeLessThan(tune.grip * 0.9);
  });

  it('hits the rail once and slides along it without more harm', () => {
    const racer = newRacer(20, 3);
    Object.assign(racer, { speed: 48, angle: 0.5 });
    let blows = 0;
    for (let i = 0; i < 40; i++)
      if (drive(racer, track, { steer: 0, gas: 1, brake: 0, drift: false }, 1 / 60).crash) blows++;
    expect(blows).toBeGreaterThan(0);
    expect(blows).toBeLessThan(4);
    expect(racer.damage.right + racer.damage.front).toBeGreaterThan(0.05);
    expect(racer.damage.left).toBe(0);
  });

  it('is mended by a plaster', () => {
    const racer = newRacer(0, 0);
    Object.assign(racer.damage, { front: 0.9, left: 0.2 });
    repair(racer, 0.4);
    expect(racer.damage.front).toBeCloseTo(0.5);
    expect(racer.damage.left).toBe(0);
  });
});
