import {
  CanvasTexture,
  ConeGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Scene,
  Shape,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three';
import type { Context, GameModule, Result, Session } from '../engine/game';
import { seconds } from '../engine/i18n';
import { PAD } from '../engine/input';
import { Kit, LOUD, light, loud } from '../engine/kit';
import { clamp, ease, random, smooth, TAU, wrapAngle } from '../engine/math';

const WORLD = 520;
const RINGS = 12;
const WALLS = [0xf7c9a0, 0xf2a07b, 0xf6e2b3, 0xe9857b, 0x9fd0c9, 0xf4b9c4, 0xfaf0dc, 0xa9c4e4];
const ROOFS = [0xc65a3c, 0xb84a35, 0xd57848];

/** Height of the island; below zero is the sea. */
function land(x: number, z: number) {
  const r = Math.hypot(x * 0.92, z * 1.08);
  const shore = 1 - smooth(120, 172, r + 13 * Math.sin(Math.atan2(z, x) * 3 + 1) + 7 * Math.sin(Math.atan2(z, x) * 7));
  const hill =
    40 * Math.exp(-((x + 26) ** 2 + (z + 22) ** 2) / 3400) + 17 * Math.exp(-((x - 62) ** 2 + (z - 30) ** 2) / 1500);
  const bay = Math.exp(-((x - 18) ** 2 + (z - 118) ** 2) / 1300);
  return -9 + shore * (13 + hill) * (1 - bay) - bay * 6;
}

class Flight implements Session {
  readonly scene = new Scene();
  autopilot = false;
  demo = false;
  result: Result | undefined;
  private readonly plane = new Group();
  private readonly arrow: Mesh;
  private readonly rings: { mesh: Mesh; taken: number }[] = [];
  private readonly boxes: { x: number; z: number; r: number; top: number }[] = [];
  private readonly boats: { mesh: Mesh; a: number; r: number }[] = [];
  private readonly position = new Vector3();
  private readonly goal = new Vector3();
  private yaw = 0;
  private pitch = 0;
  private roll = 0;
  private speed = 0;
  private clock = 0;
  private hurt = 0;
  private ending = 0;
  private leaving = false;
  private snap = true;

  constructor(private readonly context: Context) {
    const rnd = random(21);
    this.island();
    this.town(rnd);
    const kit = new Kit();
    for (const s of [-1, 1]) {
      kit.place(0, 0, 0, 0, 1, (k) =>
        k.add(
          new ExtrudeGeometry(
            new Shape()
              .moveTo(0, 3.4)
              .lineTo(s * 2.9, -2)
              .lineTo(s * 0.5, -2.4)
              .lineTo(0, -2.2),
            { depth: 0.08, bevelEnabled: false },
          )
            .rotateX(-Math.PI / 2)
            .rotateZ(s * 0.2),
          s < 0 ? 0xffffff : 0xffe3d2,
        ),
      );
    }
    kit.add(
      new ExtrudeGeometry(new Shape().moveTo(0, 3.4).lineTo(0, -2.2).lineTo(-1, -2), {
        depth: 0.12,
        bevelEnabled: false,
      })
        .rotateY(-Math.PI / 2)
        .rotateX(-Math.PI / 2)
        .translate(0.06, 0, 0),
      0xe0523c,
    );
    const body = kit.build(LOUD);
    this.plane.add(body);
    this.plane.rotation.order = 'YXZ';
    this.arrow = new Mesh(new ConeGeometry(0.4, 1.7, 8).rotateX(Math.PI / 2), loud(0xe0523c));
    this.scene.add(this.plane, this.arrow);
    const colors = [0xe0523c, 0xf2a73a, 0x3f8fc9, 0x8a63b8, 0x3fa58a, 0xe5719a];
    for (let i = 0; i < RINGS; i++) {
      const a = (i / RINGS) * TAU * 2 + 0.6;
      const r = i % 2 ? 128 - i * 3 : 52 + i * 5;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      let y = Math.max(land(x, z), 0) + 17 + rnd() * 13;
      for (const b of this.boxes) if (Math.hypot(b.x - x, b.z - z) < b.r + 9) y = Math.max(y, b.top + 9);
      const mesh = new Mesh(new TorusGeometry(6.4, 0.75, 10, 36), loud(colors[i % colors.length]));
      mesh.position.set(x, y, z);
      mesh.rotation.y = -a + rnd.between(-0.5, 0.5);
      this.scene.add(mesh);
      this.rings.push({ mesh, taken: 0 });
    }
    light(this.scene, 230, { sun: 0xffe7c0, fill: 2 });
    context.stage.begin({
      width: WORLD,
      sky: { top: 0x4fa3d9, low: 0xfbe3c8, cloud: 0xffffff, haze: 460 },
      reveal: true,
      seed: 3,
    });
    this.reset();
  }

  private island() {
    const ground = new PlaneGeometry(WORLD, WORLD, 150, 150).rotateX(-Math.PI / 2);
    const position = ground.getAttribute('position');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    const c = canvas.getContext('2d');
    if (!c) throw new Error('This browser has no 2D canvas');
    const k = WORLD / 1024;
    for (let i = 0; i < 256; i++) {
      for (let j = 0; j < 256; j++) {
        const h = land((i + 0.5) * 4 * k - WORLD / 2, (j + 0.5) * 4 * k - WORLD / 2);
        c.fillStyle = h < 1.4 ? '#f3dca6' : h > 34 ? '#b9b48f' : (i * 7 + j * 13) % 11 < 5 ? '#9cc56c' : '#86b65e';
        c.fillRect(i * 4, j * 4, 5, 5);
      }
    }
    for (let i = 0; i < position.count; i++) position.setY(i, land(position.getX(i), position.getZ(i)));
    ground.computeVertexNormals();
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    const mesh = new Mesh(ground, new MeshLambertMaterial({ map }));
    mesh.castShadow = mesh.receiveShadow = true;
    const sea = document.createElement('canvas');
    sea.width = sea.height = 1024;
    const s = sea.getContext('2d');
    if (!s) throw new Error('This browser has no 2D canvas');
    const rnd = random(4);
    s.fillStyle = '#3fa3bf';
    s.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 1500; i++) {
      s.fillStyle = rnd.pick(['#4fb4cb', '#3594b3', '#66c4d3']);
      s.beginPath();
      s.ellipse(rnd() * 1024, rnd() * 1024, rnd.between(8, 40), rnd.between(1.5, 5), 0, 0, TAU);
      s.fill();
    }
    const waves = new CanvasTexture(sea);
    waves.colorSpace = SRGBColorSpace;
    const water = new Mesh(
      new PlaneGeometry(WORLD * 3, WORLD * 3).rotateX(-Math.PI / 2),
      new MeshLambertMaterial({ map: waves }),
    );
    water.receiveShadow = true;
    this.scene.add(mesh, water);
  }

  private town(rnd: ReturnType<typeof random>) {
    const kit = new Kit();
    const house = (x: number, z: number, y: number) => {
      const w = rnd.between(5, 8.5);
      const h = rnd.between(6, 13);
      const turn = Math.atan2(x + 26, z + 22) + rnd.between(-0.25, 0.25);
      const wall = rnd.pick(WALLS);
      kit.place(x, y - 3, z, turn, 1, (k) => {
        k.box(0, 0, 0, w, h + 3, w * 0.9, wall);
        k.add(
          new ConeGeometry(w * 0.82, 3.6, 4)
            .rotateY(Math.PI / 4)
            .scale(1, 1, 0.92)
            .translate(0, h + 4.8, 0),
          rnd.pick(ROOFS),
        );
        for (let row = 0; row < Math.floor(h / 4); row++)
          for (const s of [-1, 1])
            k.box(s * w * 0.24, 5 + row * 3.8, w * 0.45, 1.2, 1.9, 0.3, row + s > 0 ? 0x4a6f8c : 0x3f8f7d);
        k.box(0, 3, w * 0.46, 1.4, 2.8, 0.3, 0x7a4a34);
      });
      this.boxes.push({ x, z, r: w * 0.62, top: y + h + 3.4 });
    };
    // streets are rings around the hill
    for (const [r, n] of [
      [26, 9],
      [42, 15],
      [60, 21],
      [79, 26],
      [98, 26],
    ] as const) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + r;
        const x = -26 + Math.cos(a) * r * 1.1;
        const z = -22 + Math.sin(a) * r;
        const y = land(x, z);
        if (y > 2.2 && rnd() > 0.13) house(x, z, y);
      }
    }
    const tower = (x: number, z: number, make: (k: Kit) => void, r: number, top: number) => {
      kit.place(x, land(x, z) - 2, z, 0, 1, make);
      this.boxes.push({ x, z, r, top: land(x, z) + top });
    };
    tower(
      -26,
      -22,
      (k) => {
        k.box(0, 0, 4, 13, 16, 20, 0xfaf0dc).add(
          new ConeGeometry(10, 7, 4)
            .rotateY(Math.PI / 4)
            .scale(1, 1, 1.4)
            .translate(0, 19, 4),
          ROOFS[0],
        );
        k.box(0, 0, -9, 7, 34, 7, 0xf6e2b3).ball(0, 36, -9, 4.4, 0x3f8f9d).cone(0, 39, -9, 0.8, 7, 0xd9a23a, 8);
        for (const s of [0, 1, 2, 3])
          k.place(0, 0, -9, (s * Math.PI) / 2, 1, (q) => q.box(0, 24, 3.4, 2.4, 6, 0.5, 0x4a6f8c));
      },
      11,
      42,
    );
    tower(
      118,
      -52,
      (k) => {
        for (let i = 0; i < 6; i++)
          k.tube(0, i * 6, 0, 4.8 - i * 0.35, 5.15 - i * 0.35, 6, i % 2 ? 0xffffff : 0xd9483a);
        k.tube(0, 36, 0, 4.4, 4.4, 1, 0x35506b).tube(0, 37, 0, 2.4, 2.4, 5, 0xffe08a).cone(0, 42, 0, 3.4, 4, 0xd9483a);
      },
      6,
      45,
    );
    tower(
      74,
      34,
      (k) => {
        k.tube(0, 0, 0, 4, 6, 18, 0xfaf0dc).cone(0, 18, 0, 5, 6, 0x8a5a3c);
        for (let i = 0; i < 4; i++)
          k.add(
            new PlaneGeometry(2.4, 13)
              .translate(0, 8, 0)
              .rotateZ((i * Math.PI) / 2 + 0.4)
              .translate(0, 17, 6),
            0xf7efe0,
          );
      },
      7,
      26,
    );
    // cypresses, pines and round bushes
    for (let i = 0; i < 420; i++) {
      const x = rnd.between(-170, 170);
      const z = rnd.between(-160, 160);
      const y = land(x, z);
      if (y < 2 || this.boxes.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 3)) continue;
      if (rnd() > 0.45)
        kit.cone(x, y - 1, z, rnd.between(1.2, 2), rnd.between(8, 15), rnd.pick([0x3f7d55, 0x4f8f5a, 0x35694c]), 9);
      else kit.ball(x, y + 1, z, rnd.between(1.8, 3.4), rnd.pick([0x7fb35c, 0xe5a0b8, 0x94bd5f]), 0.8);
    }
    // jetties in the bay, rocks and stacks out at sea
    for (const x of [2, 20, 38]) {
      kit.box(x, 1.6, 112, 3, 0.7, 34, 0xa87850);
      for (let z = 98; z <= 128; z += 6)
        for (const s of [-1, 1]) kit.tube(x + s * 1.4, -3, z, 0.35, 0.35, 6, 0x7a5238, 6);
    }
    for (let i = 0; i < 18; i++) {
      const a = rnd() * TAU;
      const r = rnd.between(185, 240);
      kit.add(
        new ConeGeometry(rnd.between(5, 13), rnd.between(10, 34), 7)
          .rotateY(rnd() * 3)
          .translate(Math.cos(a) * r, 3, Math.sin(a) * r),
        rnd.pick([0xb59a86, 0xa08a80, 0xc4ab92]),
      );
    }
    this.scene.add(kit.build());
    for (let i = 0; i < 12; i++) {
      const boat = new Kit();
      boat
        .add(
          new ConeGeometry(1.7, 8, 4)
            .rotateX(Math.PI / 2)
            .scale(1, 0.55, 1)
            .translate(0, 0.6, 0),
          rnd.pick(WALLS),
        )
        .tube(0, 0.8, 0, 0.14, 0.14, 9, 0x7a5238, 6);
      boat.add(new ConeGeometry(3.2, 7.4, 3).scale(0.08, 1, 1).translate(0, 5.4, -1.4), i % 3 ? 0xffffff : 0xe0523c);
      const mesh = boat.build();
      this.boats.push({ mesh, a: rnd() * TAU, r: rnd.between(176, 215) });
      this.scene.add(mesh);
    }
  }

  reset() {
    this.position.set(150, 40, 150);
    this.yaw = Math.PI / 4;
    this.pitch = this.roll = this.clock = this.ending = this.hurt = 0;
    this.speed = 26;
    this.result = undefined;
    this.snap = true;
    for (const ring of this.rings) {
      ring.taken = 0;
      ring.mesh.visible = true;
      ring.mesh.scale.setScalar(1);
    }
    this.context.stage.paint.clear();
    this.context.stage.paint.burst(this.position.x, this.position.z, 60);
    this.context.stage.setColor(0, 0);
  }

  private get left() {
    return this.rings.filter((ring) => !ring.taken).length;
  }
  hud() {
    return [`◯ ${RINGS - this.left}/${RINGS}`, seconds(this.clock)];
  }

  private nearest() {
    let best: Mesh | undefined;
    let distance = Infinity;
    for (const ring of this.rings) {
      const d = ring.mesh.position.distanceTo(this.position);
      if (!ring.taken && d < distance) [best, distance] = [ring.mesh, d];
    }
    return best;
  }

  update(dt: number) {
    const { input, stage, sound } = this.context;
    const target = this.nearest();
    let x = input.x;
    let y = input.y;
    let fast = Math.max(input.key('Space') ? 1 : 0, input.button(PAD.RT), input.button(PAD.A));
    if (this.autopilot || !target) {
      this.goal.copy(target?.position ?? new Vector3(0, 60, 0)).sub(this.position);
      const flat = Math.hypot(this.goal.x, this.goal.z);
      const off = wrapAngle(Math.atan2(-this.goal.x, -this.goal.z) - this.yaw);
      // too close to turn: fly on and come back
      if (flat > 62 || Math.abs(off) < 0.5) this.leaving = false;
      else if (flat < 46 && Math.abs(off) > 0.8) this.leaving = true;
      x = this.leaving ? 0 : clamp(-off * 2, -1, 1);
      const ahead = Math.max(
        ...[12, 26, 40].map((d) =>
          this.ground(this.position.x - Math.sin(this.yaw) * d, this.position.z - Math.cos(this.yaw) * d),
        ),
      );
      y = clamp((Math.atan2(this.goal.y, flat) - this.pitch) * 3, -1, 1);
      if (this.position.y < ahead + 5) y = 1;
      fast = 0;
    }
    if (target) this.clock += dt;
    this.roll += (-x * 0.85 - this.roll) * ease(4, dt);
    this.yaw -= x * 1.25 * dt;
    this.pitch += (y * 0.7 - this.pitch) * ease(2.6, dt);
    this.speed += (28 + fast * 20 - Math.sin(this.pitch) * 14 - this.speed) * ease(1.5, dt);
    const flat = Math.cos(this.pitch) * this.speed * dt;
    this.position.x -= Math.sin(this.yaw) * flat;
    this.position.z -= Math.cos(this.yaw) * flat;
    this.position.y = Math.min(110, this.position.y + Math.sin(this.pitch) * this.speed * dt);
    const far = Math.hypot(this.position.x, this.position.z);
    if (far > 225) this.yaw += wrapAngle(Math.atan2(this.position.x, this.position.z) - this.yaw) * ease(1.6, dt); // the wind brings it home
    this.hurt -= dt;
    const floor = this.ground(this.position.x, this.position.z) + 1.2;
    if (this.position.y < floor) {
      this.position.y += Math.min(floor - this.position.y, 34 * dt);
      this.pitch = Math.max(this.pitch, 0.6);
      if (this.hurt < 0 && !this.demo) {
        this.hurt = 0.5;
        this.speed *= 0.6;
        sound.noise(0.2, 0.14, 700);
        input.rumble(160, 0.6);
      }
    }
    for (const ring of this.rings) {
      if (ring.taken) {
        ring.taken += dt;
        ring.mesh.scale.setScalar(1 + ring.taken * 3);
        ring.mesh.visible = ring.taken < 0.45;
      } else {
        ring.mesh.rotation.z += dt;
        if (ring.mesh.position.distanceTo(this.position) < 7.6) this.take(ring);
      }
    }
    stage.paint.stamp(this.position.x, this.position.z, 13, 0.07);
    for (const boat of this.boats) {
      boat.a += dt * 0.012;
      boat.mesh.position.set(
        Math.cos(boat.a) * boat.r,
        Math.sin(this.clock * 1.4 + boat.r) * 0.3,
        Math.sin(boat.a) * boat.r,
      );
      boat.mesh.rotation.set(0, -boat.a, Math.sin(this.clock + boat.r) * 0.06);
    }
    this.finish(dt);
    this.film(dt, target);
  }

  private ground(x: number, z: number) {
    let y = Math.max(0.4, land(x, z));
    for (const b of this.boxes) if (Math.abs(b.x - x) < b.r && Math.abs(b.z - z) < b.r) y = Math.max(y, b.top);
    return y;
  }

  private take(ring: { mesh: Mesh; taken: number }) {
    const { stage, sound, input } = this.context;
    ring.taken = 0.001;
    stage.paint.burst(ring.mesh.position.x, ring.mesh.position.z, 92);
    if (this.demo) {
      if (!this.left) this.reset();
      return;
    }
    const step = [0, 2, 4, 7, 9][(RINGS - this.left) % 5];
    sound.chord(
      [0, 4, 7].map((n) => 392 * 2 ** ((n + step) / 12)),
      0.07,
    );
    input.rumble(220, 0.6);
  }

  private finish(dt: number) {
    const done = 1 - this.left / RINGS;
    if (this.left) {
      this.context.stage.setColor(0, done * 0.7);
      return;
    }
    this.ending += dt;
    this.context.stage.setColor(smooth(0.2, 2.4, this.ending), 1);
    if (this.ending > 3.4)
      this.result = {
        won: true,
        title: { en: 'The island is painted!', es: '¡La isla quedó pintada!' },
        score: this.clock,
      };
  }

  private film(dt: number, target: Mesh | undefined) {
    const { camera } = this.context.stage;
    this.plane.position.copy(this.position);
    this.plane.rotation.set(this.pitch, this.yaw, this.roll);
    const lag = this.snap ? 1 : ease(5, dt);
    this.goal.set(
      this.position.x + Math.sin(this.yaw) * 15,
      this.position.y + 4.6 - this.pitch * 5,
      this.position.z + Math.cos(this.yaw) * 15,
    );
    this.goal.y = Math.max(this.goal.y, this.ground(this.goal.x, this.goal.z) + 2);
    camera.position.lerp(this.goal, lag);
    this.goal.set(
      this.position.x - Math.sin(this.yaw) * 10,
      this.position.y + this.pitch * 8 + 1,
      this.position.z - Math.cos(this.yaw) * 10,
    );
    camera.lookAt(this.goal);
    camera.rotateZ(this.roll * 0.18);
    this.snap = false;
    this.arrow.visible = !!target && !this.demo;
    if (target) {
      this.arrow.position.copy(this.position).add(new Vector3(0, 3, 0));
      this.arrow.lookAt(target.position);
    }
  }
}

const game: GameModule = { create: (context) => new Flight(context) };
export const create = game.create;
