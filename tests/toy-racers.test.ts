import { describe, expect, it } from 'vitest';
import { CAR_COUNT } from '../src/games/toy-racers/cars';
import { CIRCUITS } from '../src/games/toy-racers/circuits';
import { autopilot, drive, LAPS, newRacer } from '../src/games/toy-racers/driving';
import { cars, circuits } from '../src/games/toy-racers/names';
import { HALF, Track } from '../src/games/toy-racers/track';

describe('toy racers', () => {
  it('has 25 different circuits and 25 cars, all with a name', () => {
    expect(CIRCUITS).toHaveLength(25);
    expect(circuits).toHaveLength(25);
    expect(CAR_COUNT).toBe(25);
    expect(cars).toHaveLength(25);
    expect(new Set(CIRCUITS.map((c) => JSON.stringify(c.points))).size).toBe(25);
    for (const names of [circuits, cars]) expect(new Set(names.map((n) => n.en)).size).toBe(25);
  });

  describe.each(CIRCUITS.map((circuit, i) => ({ circuit, name: circuits[i].en })))('$name', ({ circuit }) => {
    const track = new Track(circuit);

    it('stays inside the room and above the floor', () => {
      for (const { p, r } of track.samples) {
        expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeLessThan(160);
        expect(p.y - Math.abs(r.y) * HALF).toBeGreaterThan(0);
      }
    });

    it('never runs through itself', () => {
      const n = track.samples.length;
      const near = Math.ceil(50 / track.step);
      const loopNear = Math.ceil(95 / track.step);
      const clashes = new Set<string>();
      for (let i = 0; i < n; i += 2) {
        for (let j = i + near; j < n; j += 2) {
          const a = track.samples[i];
          const b = track.samples[j];
          const apart = Math.min(j - i, n - (j - i));
          if (apart < near || (apart < loopNear && (a.loop || b.loop))) continue;
          const flat = Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z);
          if (flat < HALF * 2 + 1.2 && Math.abs(a.p.y - b.p.y) < 6)
            clashes.add([a.p.x, a.p.z, b.p.y - a.p.y].map((v) => Math.round(v / 12) * 12).join(' '));
        }
      }
      expect([...clashes]).toEqual([]);
    });

    it('has no bend that is too sharp', () => {
      expect(Math.max(...track.samples.map((s) => Math.abs(s.k)))).toBeLessThan(0.085);
    });

    it('can be finished by the autopilot in a sensible time', () => {
      const car = newRacer(0, 0);
      let time = 0;
      while (car.distance < track.length * LAPS && time < 200) {
        drive(car, track, autopilot(car, track), 1 / 60);
        time += 1 / 60;
      }
      expect(time).toBeGreaterThan(45);
      expect(time).toBeLessThan(140);
    });
  });
});
