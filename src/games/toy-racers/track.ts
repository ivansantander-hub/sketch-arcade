import { Vector3 } from 'three';
import { CatmullRomCurve3 } from 'three';
import { clamp, mod, TAU } from '../../engine/math';
import type { Circuit } from './circuits';

export const HALF = 6.2; // half the width of the track
export const LOOP_RADIUS = 11.5;
const LOOP_SHIFT = HALF * 2 + 2.4; // a loop comes down beside the place where it went up
const STEP = 1.5;
const SHARPEST = 0.058; // bends of about 17 units of radius
const RAMP = { run: 17, height: 4.4, drop: 3 };

export interface Sample {
  p: Vector3;
  /** Forward, right and up. */
  t: Vector3;
  r: Vector3;
  u: Vector3;
  /** Curvature to the right (positive) or left, in 1/units. */
  k: number;
  loop: boolean;
}

/**
 * The line of a circuit, cut in equal steps. Every sample carries its own axes, so a car can be
 * placed upright, banked or upside down with the same few numbers: distance, side and height.
 */
export class Track {
  readonly samples: Sample[];
  readonly length: number;
  readonly step: number;

  constructor(readonly circuit: Circuit) {
    const raw = Track.outline(circuit);
    const { points, ups, loops } = Track.resample(raw);
    const n = points.length;
    this.samples = points.map((p, i) => {
      const t = points[(i + 1) % n]
        .clone()
        .sub(points[mod(i - 1, n)])
        .normalize();
      const r = t.clone().cross(ups[i]).normalize();
      return { p, t, r, u: r.clone().cross(t), k: 0, loop: loops[i] };
    });
    this.step = points[0].distanceTo(points[1]);
    this.length = n * this.step;
    this.samples.forEach((s, i) => {
      const turn = this.samples[(i + 2) % n].t.clone().sub(this.samples[mod(i - 2, n)].t);
      s.k = s.loop ? 0 : turn.dot(s.r) / (4 * this.step);
    });
    this.bank();
  }

  /** Leans the track into its bends and lifts it so that the inner edge stays above the floor. */
  private bank() {
    const n = this.samples.length;
    const lean = this.samples.map((_, i) => {
      let sum = 0;
      let calm = 1;
      for (let j = -9; j <= 9; j++) {
        const s = this.samples[mod(i + j, n)];
        sum += s.k;
        if (s.loop) calm = Math.min(calm, Math.abs(j) / 9);
      }
      return clamp((sum / 19) * 13, -0.42, 0.42) * calm;
    });
    this.samples.forEach((s, i) => {
      if (s.loop) return;
      s.r.applyAxisAngle(s.t, lean[i]);
      s.u.applyAxisAngle(s.t, lean[i]);
      s.p.y += Math.abs(Math.sin(lean[i])) * HALF;
    });
  }

  private static outline(circuit: Circuit) {
    const curve = new CatmullRomCurve3(
      circuit.points.map(([x, z, y = 0]) => new Vector3(x, y, z)),
      true,
      'centripetal',
    );
    curve.arcLengthDivisions = 3000;
    const count = Math.round(curve.getLength() / STEP);
    const base = curve.getSpacedPoints(count).slice(0, count);
    Track.relax(base);
    const forward = base.map((_, i) =>
      base[(i + 1) % count]
        .clone()
        .sub(base[mod(i - 1, count)])
        .setY(0)
        .normalize(),
    );
    const rise = base.map((p) => Math.max(0, p.y - 0.4) + 0.35);
    for (const at of circuit.ramps ?? []) {
      const lip = Math.round(at * count);
      const run = Math.round(RAMP.run / STEP);
      for (let j = 0; j <= run; j++) rise[mod(lip - j, count)] += RAMP.height * (1 - j / run) ** 1.3;
      for (let j = 1; j < RAMP.drop; j++) rise[mod(lip + j, count)] += RAMP.height * (1 - j / RAMP.drop) * 0.5;
    }
    // each loop pushes the line half to one side before it and half to the other after it
    const shift = new Array<number>(count).fill(0);
    const reach = Math.round(42 / STEP);
    const entries = (circuit.loops ?? []).map((at) => Math.round(at * count));
    for (const entry of entries) {
      for (let j = 0; j < reach; j++) {
        const amount = (LOOP_SHIFT / 2) * (0.5 + 0.5 * Math.cos((j / reach) * Math.PI));
        shift[mod(entry - j, count)] -= amount;
        shift[mod(entry + 1 + j, count)] += amount;
      }
    }
    const up = new Vector3(0, 1, 0);
    const points: Vector3[] = [];
    const ups: Vector3[] = [];
    const loops: boolean[] = [];
    base.forEach((p, i) => {
      const right = forward[i].clone().cross(up);
      const here = p.clone().setY(rise[i]).addScaledVector(right, shift[i]);
      points.push(here);
      ups.push(up.clone());
      loops.push(false);
      if (!entries.includes(i)) return;
      const pieces = Math.round((TAU * LOOP_RADIUS) / STEP);
      for (let j = 1; j <= pieces; j++) {
        const a = (j / pieces) * TAU;
        const side = LOOP_SHIFT * (j / pieces);
        points.push(
          here
            .clone()
            .addScaledVector(forward[i], Math.sin(a) * LOOP_RADIUS)
            .addScaledVector(up, (1 - Math.cos(a)) * LOOP_RADIUS)
            .addScaledVector(right, side),
        );
        ups.push(forward[i].clone().multiplyScalar(-Math.sin(a)).addScaledVector(up, Math.cos(a)));
        loops.push(true);
      }
    });
    return { points, ups, loops };
  }

  /** Opens the bends that are too sharp to drive, and leaves the rest as it was drawn. */
  private static relax(points: Vector3[]) {
    const n = points.length;
    const reach = 4;
    for (let round = 0; round < 500; round++) {
      const sharp = new Array<number>(n).fill(0);
      let any = false;
      for (let i = 0; i < n; i++) {
        const a = points[mod(i - reach, n)];
        const b = points[i];
        const c = points[(i + reach) % n];
        const one = Math.atan2(b.z - a.z, b.x - a.x);
        const two = Math.atan2(c.z - b.z, c.x - b.x);
        const span = (Math.hypot(b.x - a.x, b.z - a.z) + Math.hypot(c.x - b.x, c.z - b.z)) / 2;
        const bend = Math.abs(Math.atan2(Math.sin(two - one), Math.cos(two - one))) / span;
        if (bend < SHARPEST) continue;
        any = true;
        for (let j = -8; j <= 8; j++) sharp[mod(i + j, n)] = Math.max(sharp[mod(i + j, n)], 1 - Math.abs(j) / 9);
      }
      if (!any) return;
      const old = points.map((p) => p.clone());
      points.forEach((p, i) => {
        if (!sharp[i]) return;
        const a = old[mod(i - 3, n)];
        const b = old[(i + 3) % n];
        p.x += ((a.x + b.x) / 2 - p.x) * 0.5 * sharp[i];
        p.z += ((a.z + b.z) / 2 - p.z) * 0.5 * sharp[i];
      });
    }
  }

  private static resample({ points, ups, loops }: { points: Vector3[]; ups: Vector3[]; loops: boolean[] }) {
    const n = points.length;
    const lengths = points.map((p, i) => p.distanceTo(points[(i + 1) % n]));
    const total = lengths.reduce((a, b) => a + b, 0);
    const count = Math.round(total / STEP);
    const result = { points: new Array<Vector3>(), ups: new Array<Vector3>(), loops: new Array<boolean>() };
    let i = 0;
    let passed = 0;
    for (let j = 0; j < count; j++) {
      const goal = (j / count) * total;
      while (passed + lengths[i] < goal) passed += lengths[i++];
      const f = (goal - passed) / lengths[i];
      const next = (i + 1) % n;
      result.points.push(points[i].clone().lerp(points[next], f));
      result.ups.push(ups[i].clone().lerp(ups[next], f).normalize());
      result.loops.push(loops[i]);
    }
    return result;
  }

  at(distance: number) {
    return this.samples[mod(Math.floor(distance / this.step), this.samples.length)];
  }

  /** Writes the place `side` units to the right of the middle and `height` above the surface. */
  locate(distance: number, side: number, height: number, out: Vector3) {
    const f = distance / this.step;
    const i = Math.floor(f);
    const a = this.samples[mod(i, this.samples.length)];
    const b = this.samples[mod(i + 1, this.samples.length)];
    out.copy(a.p).lerp(b.p, f - i);
    return out.addScaledVector(a.r, side).addScaledVector(a.u, height);
  }

  /** Smooth axes between two samples. */
  axes(distance: number, forward: Vector3, up: Vector3) {
    const f = distance / this.step;
    const i = Math.floor(f);
    const a = this.samples[mod(i, this.samples.length)];
    const b = this.samples[mod(i + 1, this.samples.length)];
    forward
      .copy(a.t)
      .lerp(b.t, f - i)
      .normalize();
    up.copy(a.u)
      .lerp(b.u, f - i)
      .normalize();
  }

  /** The sharpest bend between two distances. */
  sharpest(from: number, to: number) {
    let k = 0;
    for (let d = from; d < to; d += this.step * 2) k = Math.max(k, Math.abs(this.at(d).k));
    return k;
  }

  /** Free space between a spot on the floor and the edge of the nearest piece of track. */
  room(x: number, z: number) {
    let best = Infinity;
    for (const s of this.samples) best = Math.min(best, Math.hypot(s.p.x - x, s.p.z - z));
    return best - HALF - 1;
  }
}
