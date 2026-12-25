import {
  BoxGeometry,
  Color,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  type Scene,
  Vector3,
} from 'three';
import { LOUD } from '../../engine/kit';
import type { Car } from './cars';
import type { Damage } from './crash';

/** Repeatable noise of a place of the body, so that faces that share a corner stay together. */
const crease = (x: number, y: number, z: number, n: number) => {
  const v =
    Math.sin(Math.round(x * 9) * 12.9 + Math.round(y * 9) * 78.2 + Math.round(z * 9) * 37.7 + n * 19.1) * 43758.5;
  return v - Math.floor(v) - 0.5;
};

/** The metal of a car, which folds where it was hit and can be straightened again. */
export class Bodywork {
  private readonly body: Mesh | undefined;
  private readonly places: Float32Array;
  private readonly directions: Float32Array;
  private shown = '';

  constructor(car: Car) {
    const [body] = car.group.children;
    this.body = body instanceof Mesh ? body : undefined;
    const copy = (name: string) => Float32Array.from(this.body?.geometry.getAttribute(name).array ?? []);
    this.places = copy('position');
    this.directions = copy('normal');
  }

  show(d: Damage) {
    // folding again for every scratch would be slow and would not be seen
    const steps = [d.front, d.rear, d.left, d.right].map((v) => Math.ceil(v * 12) / 12);
    const key = steps.join();
    if (key === this.shown || !this.body) return;
    this.shown = key;
    const [front, rear, left, right] = steps;
    const place = this.body.geometry.getAttribute('position');
    const direction = this.body.geometry.getAttribute('normal');
    for (let i = 0; i < place.count; i++) {
      const [x, y, z] = this.places.subarray(i * 3, i * 3 + 3);
      const near = (v: number, from: number) => Math.min(1, Math.max(0, v - from) / 1.1);
      const f = front * near(-z, 0.7);
      const r = rear * near(z, 0.8);
      const a = left * near(-x, 0.35);
      const b = right * near(x, 0.35);
      const all = Math.min(1, f + r + a + b);
      const n = [0, 1, 2].map((k) => crease(x, y, z, k));
      place.setXYZ(
        i,
        x + (a - b) * 0.34 + n[0] * all * 0.34,
        y + n[1] * all * 0.36 - (f + r) * 0.08,
        z + (f - r) * 0.55 + n[2] * all * 0.4,
      );
      const [dx, dy, dz] = this.directions.subarray(i * 3, i * 3 + 3);
      const length = Math.hypot(dx + n[0] * all, dy + n[1] * all, dz + n[2] * all) || 1;
      direction.setXYZ(i, (dx + n[0] * all) / length, (dy + n[1] * all) / length, (dz + n[2] * all) / length);
    }
    place.needsUpdate = direction.needsUpdate = true;
  }
}

interface Bit {
  at: Vector3;
  speed: Vector3;
  size: number;
  life: number;
  whole: number;
  spin: number;
}

const COUNT = 60;

/** Sparks, pieces of metal and smoke. */
export class Bits {
  private readonly metal = Bits.pool(new BoxGeometry(1, 0.35, 0.7));
  private readonly smoke = Bits.pool(new IcosahedronGeometry(0.6, 1));
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly axis = new Vector3(0.5, 0.7, 0.3).normalize();
  private readonly scale = new Vector3();
  private readonly color = new Color();

  constructor(scene: Scene) {
    scene.add(this.metal.mesh, this.smoke.mesh);
    this.clear();
  }

  private static pool(shape: BoxGeometry | IcosahedronGeometry) {
    const mesh = new InstancedMesh(shape, new MeshLambertMaterial({ ...LOUD }), COUNT);
    mesh.frustumCulled = false;
    const bits = Array.from({ length: COUNT }, (): Bit => ({
      at: new Vector3(),
      speed: new Vector3(),
      size: 0,
      life: 0,
      whole: 1,
      spin: 0,
    }));
    for (let i = 0; i < COUNT; i++) mesh.setColorAt(i, new Color(0xffffff));
    return { mesh, bits, next: 0 };
  }

  private add(pool: Bits['metal'], at: Vector3, speed: Vector3, size: number, life: number, color: number) {
    const i = pool.next++ % COUNT;
    const bit = pool.bits[i];
    bit.at.copy(at);
    bit.speed.copy(speed);
    Object.assign(bit, { size, life, whole: life, spin: Math.random() * 9 });
    pool.mesh.setColorAt(i, this.color.set(color));
    if (pool.mesh.instanceColor) pool.mesh.instanceColor.needsUpdate = true;
  }

  /** `flow` is the speed of the cars, which the pieces keep for a while. */
  burst(at: Vector3, flow: Vector3, power: number, paint: number) {
    const count = Math.min(16, 3 + Math.round(power * 0.7));
    const speed = new Vector3();
    for (let i = 0; i < count; i++) {
      speed
        .set(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5)
        .multiplyScalar(9 + power)
        .addScaledVector(flow, 0.75);
      const spark = i % 2 === 0;
      const color = spark ? 0xf7c331 : [paint, 0xdfe6ee, 0x26262c][i % 3];
      this.add(this.metal, at, speed, spark ? 0.16 : 0.24 + Math.random() * 0.26, spark ? 0.5 : 1.3, color);
    }
  }

  puff(at: Vector3, flow: Vector3, dark: boolean) {
    const speed = flow.clone().multiplyScalar(0.94);
    speed.y += 5 + Math.random() * 2;
    speed.x += Math.random() * 2 - 1;
    this.add(this.smoke, at, speed, 0.2 + Math.random() * 0.2, 0.6, dark ? 0x4a474d : 0xc9c5bd);
  }

  clear() {
    for (const { bits } of [this.metal, this.smoke]) for (const bit of bits) bit.life = 0;
    this.update(0);
  }

  update(dt: number) {
    for (const pool of [this.metal, this.smoke]) {
      const heavy = pool === this.metal;
      pool.bits.forEach((bit, i) => {
        bit.life = Math.max(0, bit.life - dt);
        if (heavy) bit.speed.y -= 42 * dt;
        bit.speed.multiplyScalar(1 - Math.min(1, dt * (heavy ? 0.7 : 0.35)));
        bit.at.addScaledVector(bit.speed, dt);
        bit.spin += dt * 11;
        const age = 1 - bit.life / bit.whole;
        const size = bit.life <= 0 ? 0 : heavy ? bit.size : bit.size * (0.5 + age * 2) * Math.min(1, bit.life * 4);
        this.turn.setFromAxisAngle(this.axis, bit.spin);
        pool.mesh.setMatrixAt(i, this.matrix.compose(bit.at, this.turn, this.scale.setScalar(size)));
      });
      pool.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
