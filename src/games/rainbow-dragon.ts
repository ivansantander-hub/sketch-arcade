import {
  CanvasTexture,
  ConeGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three';
import type { Context, GameModule, Result, Session } from '../engine/game';
import { currentLanguage, integer } from '../engine/i18n';
import { PAD } from '../engine/input';
import { Kit, LOUD, light } from '../engine/kit';
import { clamp, ease, random, smooth, TAU, wrapAngle } from '../engine/math';

const ARENA = 76;
const GAP = 1.9; // distance between two links of the body
const START = 9;
const MOST = 130;
const RAINBOW = [0xff4d6d, 0xff8a3c, 0xffd23f, 0x6ee05a, 0x35d0c4, 0x4f9bff, 0xa86bff, 0xff6bd0];

class Night implements Session {
  readonly scene = new Scene();
  autopilot = false;
  demo = false;
  result: Result | undefined;
  private readonly head = new Group();
  private readonly links: Mesh[] = [];
  private readonly wings: Mesh[] = [];
  private readonly stars: { mesh: Mesh; x: number; z: number; age: number }[] = [];
  private readonly thorns: { mesh: Mesh; x: number; z: number; age: number }[] = [];
  private path: { x: number; z: number }[] = [];
  x = 0;
  z = 0;
  private yaw = 0;
  private speed = 0;
  private length = START;
  private eaten = 0;
  private energy = 1;
  private dashing = false;
  private dead = 0;
  private clock = 0;
  private spare = 0;
  private snap = true;
  private readonly goal = new Vector3();
  private readonly look = new Vector3();

  constructor(private readonly context: Context) {
    this.valley();
    this.buildDragon();
    for (let i = 0; i < 4; i++) {
      const kit = new Kit()
        .add(new OctahedronGeometry(1.35), 0xffe45c)
        .add(new OctahedronGeometry(1.35).scale(0.5, 1.9, 0.5), 0xffffff)
        .add(new OctahedronGeometry(1.35).scale(1.9, 0.5, 0.5), 0xffffff);
      const mesh = kit.build(LOUD);
      this.scene.add(mesh);
      this.stars.push({ mesh, x: 0, z: 0, age: 0 });
    }
    for (let i = 0; i < 26; i++) {
      const kit = new Kit().ball(0, 1.7, 0, 1.7, 0xff3b5c);
      for (let p = 0; p < 11; p++)
        kit.add(
          new ConeGeometry(0.4, 2.2, 5)
            .translate(0, 2.4, 0)
            .rotateX(p * 0.9)
            .rotateY(p * 2.4)
            .translate(0, 1.7, 0),
          0xffffff,
        );
      const mesh = kit.build(LOUD);
      this.scene.add(mesh);
      this.thorns.push({ mesh, x: 0, z: 0, age: -1 });
    }
    light(this.scene, 120, { sun: 0xffffff, power: 2, sky: 0xffffff, ground: 0x8080a0, fill: 1.3, detail: 2048 });
    context.stage.begin({
      width: 240,
      sky: { top: 0x101020, low: 0x2a2440, cloud: 0xffffff, haze: 420 },
      reveal: true,
      seed: 0.2,
    });
    this.reset();
  }

  /** Mountains, agaves, giant flowers and a pyramid around a round plain. */
  private valley() {
    const rnd = random(55);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 2048;
    const c = canvas.getContext('2d');
    if (!c) throw new Error('This browser has no 2D canvas');
    c.fillStyle = '#202028';
    c.fillRect(0, 0, 2048, 2048);
    c.translate(1024, 1024);
    c.scale(2048 / 240, 2048 / 240);
    c.lineWidth = 0.55;
    c.strokeStyle = '#ffffff';
    // a carpet like those of sawdust: rings of petals, waves and steps
    for (const [r, n, size] of [
      [13, 10, 6],
      [30, 18, 6],
      [50, 28, 7],
      [68, 40, 5.4],
    ] as const) {
      for (let i = 0; i < n; i++) {
        c.save();
        c.rotate((i / n) * TAU);
        c.translate(r, 0);
        c.beginPath();
        c.ellipse(0, 0, size, size * 0.42, 0, 0, TAU);
        c.stroke();
        c.beginPath();
        c.ellipse(0, 0, size * 0.5, size * 0.2, 0, 0, TAU);
        c.stroke();
        c.restore();
      }
    }
    for (const r of [5, 21, 22.4, 40, 41.4, 60, 61.4, ARENA, ARENA + 1.6]) {
      c.beginPath();
      for (let a = 0; a <= 360; a++) {
        const wave = r > 20 && r < 62 ? Math.sin((a * TAU * 30) / 360) * 0.7 : 0;
        c.lineTo(Math.cos((a * TAU) / 360) * (r + wave), Math.sin((a * TAU) / 360) * (r + wave));
      }
      c.stroke();
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 16;
    const ground = new Mesh(new PlaneGeometry(240, 240).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map }));
    ground.receiveShadow = true;
    const plain = new Mesh(
      new PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2).translate(0, -0.4, 0),
      new MeshLambertMaterial({ color: 0x202028 }),
    );
    this.scene.add(ground, plain);
    const kit = new Kit();
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * TAU;
      const r = rnd.between(140, 175);
      kit.add(
        new ConeGeometry(rnd.between(20, 34), rnd.between(24, 70), 6)
          .rotateY(rnd() * 3)
          .translate(Math.cos(a) * r, 8, Math.sin(a) * r),
        rnd.pick([0x9a9ab0, 0x77778c, 0xb4b4c8]),
      );
    }
    for (let i = 0; i < 6; i++) kit.box(0, i * 6, -118, 58 - i * 9, 6, 40 - i * 6, 0xc8c8d8);
    kit.box(0, 0, -96, 9, 36, 8, 0x8a8aa0, 0, 0).box(0, 36, -118, 9, 7, 7, 0xe0e0f0);
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * TAU + rnd.between(-0.05, 0.05);
      const r = rnd.between(ARENA + 7, ARENA + 26);
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      if (Math.abs(x) < 34 && z < -80) continue;
      if (i % 3 === 0) {
        for (let p = 0; p < 9; p++)
          kit.add(
            new ConeGeometry(0.9, 9, 4)
              .translate(0, 4.5, 0)
              .rotateX(0.35 + (p % 3) * 0.3)
              .rotateY(p * 0.75)
              .translate(x, 0, z),
            0xb0c8b0,
          );
      } else if (i % 3 === 1) {
        kit.tube(x, 0, z, 1.5, 1.7, 13, 0xb0c8b0, 10);
        for (const s of [-1, 1])
          kit.tube(x + s * 3.4, 5, z, 1, 1, 6, 0xb0c8b0, 8).box(x + s * 2, 5, z, 3, 1.8, 1.8, 0xb0c8b0);
      } else {
        const h = rnd.between(8, 17);
        kit.tube(x, 0, z, 0.35, 0.5, h, 0xb0c8b0, 6).ball(x, h, z, 1.5, 0xffffff);
        for (let p = 0; p < 9; p++)
          kit.add(
            new SphereGeometry(1.5, 8, 6)
              .scale(1.6, 0.4, 0.7)
              .translate(3, 0, 0)
              .rotateZ(0.3)
              .rotateY((p * TAU) / 9)
              .translate(x, h, z),
            0xe8c8d8,
          );
      }
    }
    kit.ball(-70, 104, -210, 17, 0xffffff);
    this.scene.add(kit.build());
  }

  private buildDragon() {
    const face = new Kit();
    face
      .add(new SphereGeometry(1.7, 16, 12).scale(1, 0.85, 1.2), 0x35d0c4)
      .add(new SphereGeometry(1.1, 14, 10).scale(1, 0.62, 1.5).translate(0, -0.3, -1.7), 0xff8a3c);
    for (const s of [-1, 1]) {
      face
        .ball(s * 0.95, 0.75, -0.95, 0.56, 0xffffff)
        .ball(s * 1.05, 0.8, -1.35, 0.3, 0x14101c)
        .ball(s * 0.45, 0.02, -3.1, 0.2, 0x14101c);
      face
        .add(new ConeGeometry(0.42, 2.8, 7).rotateX(0.9).translate(s * 0.85, 1.7, 0.8), 0xffd23f)
        .add(new ConeGeometry(0.7, 2, 5).rotateZ(-s * 1.2).translate(s * 2, 0.5, 0.4), 0xff4d6d);
      face.add(new TorusGeometry(1.6, 0.09, 5, 14, 1.9).rotateY(s * 0.7).translate(s * 0.7, -1.5, -2.2), 0xffd23f);
      for (let i = 0; i < 3; i++) face.ball(s * 1.5, 0.1 - i * 0.1, -0.1 + i * 0.5, 0.2, 0xffffff);
    }
    this.head.add(face.build(LOUD));
    for (const s of [-1, 1]) {
      const wing = new Kit();
      for (let i = 0; i < 4; i++)
        wing.add(
          new SphereGeometry(1, 10, 6)
            .scale(3 - i * 0.4, 0.14, 0.75)
            .translate(s * 3.1, 0, 0)
            .rotateY(-s * (i * 0.32 - 0.1)),
          RAINBOW[(i * 2 + 1) % 8],
        );
      const mesh = wing.build(LOUD);
      this.wings.push(mesh);
      this.scene.add(mesh);
    }
    this.scene.add(this.head);
    for (let i = 0; i < MOST; i++) {
      const kit = new Kit();
      kit.add(new SphereGeometry(1, 12, 9).scale(1, 0.9, 1.12), RAINBOW[i % 8]);
      for (let p = 0; p < 6; p++)
        kit.ball(Math.cos(p * 1.05) * 0.9, Math.sin(p * 1.05) * 0.8, 0, 0.24, RAINBOW[(i + 4) % 8]);
      kit.cone(0, 0.8, 0, 0.4, 1.1, RAINBOW[(i + 2) % 8], 4);
      const mesh = kit.build(LOUD);
      this.links.push(mesh);
      this.scene.add(mesh);
    }
  }

  reset() {
    this.x = 0;
    this.z = 40;
    this.yaw = this.dead = this.clock = this.eaten = this.spare = 0;
    this.speed = 19;
    this.length = START;
    this.energy = 1;
    this.result = undefined;
    this.snap = true;
    this.path = Array.from({ length: 60 }, (_, i) => ({ x: 0, z: 40 + i * 0.5 }));
    this.thorns.forEach((thorn) => {
      thorn.age = -1;
      thorn.mesh.visible = false;
    });
    this.context.stage.paint.clear();
    this.context.stage.setColor(0, 0);
    this.stars.forEach((star, i) => {
      this.put(star);
      if (i === 0) [star.x, star.z] = [0, 8];
    });
    for (let i = 0; i < 4; i++) this.grow();
  }

  /** Finds a free place, away from the head, the body and the thorns. */
  private put(thing: { x: number; z: number; age: number }, away = 14) {
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * TAU;
      const r = Math.sqrt(Math.random()) * (ARENA - 9);
      thing.x = Math.cos(a) * r;
      thing.z = Math.sin(a) * r;
      const far = (o: { x: number; z: number }, d: number) => Math.hypot(o.x - thing.x, o.z - thing.z) > d;
      if (
        far(this, away) &&
        this.thorns.every((o) => o.age < 0 || o === thing || far(o, 9)) &&
        this.stars.every((o) => o === thing || far(o, 9)) &&
        this.path.every((o, n) => n % 6 || far(o, 4))
      )
        break;
    }
    thing.age = 0;
  }
  private grow() {
    const thorn = this.thorns.find((t) => t.age < 0);
    if (thorn) this.put(thorn, 26);
  }

  hud() {
    const es = currentLanguage() === 'es';
    return [
      `★ ${integer(this.eaten)}`,
      `${es ? 'Impulso' : 'Dash'} ${'▮'.repeat(Math.round(this.energy * 5)).padEnd(5, '▯')}`,
      `${es ? 'Largo' : 'Length'} ${this.length}`,
    ];
  }

  update(dt: number) {
    const { input, stage, sound } = this.context;
    this.clock += dt;
    if (this.dead) {
      this.dead += dt;
      stage.setColor(smooth(0.2, 1.8, this.dead), 1);
      if (this.dead > 2.6) {
        if (this.demo) this.reset();
        else
          this.result = {
            won: this.eaten >= 25,
            title:
              this.eaten >= 25
                ? { en: 'The night is full of colour', es: 'La noche quedó llena de color' }
                : { en: 'Ouch!', es: '¡Ay!' },
            score: this.eaten,
          };
      }
      this.pose(dt);
      return;
    }
    const turn = this.autopilot ? this.pilot() : input.x;
    const wish =
      !this.autopilot && (input.key('Space') || input.button(PAD.A) > 0 || input.button(PAD.RT) > 0.3 || input.tap);
    if (input.tap) this.spare = 0.6;
    this.spare -= dt;
    this.dashing = (wish || this.spare > 0) && this.energy > 0.02 && (this.dashing || this.energy > 0.2);
    this.energy = clamp(this.energy + (this.dashing ? -0.55 : 0.13) * dt, 0, 1);
    const cruise = 19 + Math.min(11, this.eaten * 0.3);
    this.speed += (cruise * (this.dashing ? 1.6 : 1) - this.speed) * ease(5, dt);
    this.yaw -= turn * 2.7 * dt;
    // the mountains push the dragon gently back
    const r = Math.hypot(this.x, this.z);
    if (r > ARENA - 12)
      this.yaw += wrapAngle(Math.atan2(this.x, this.z) - this.yaw) * ease(((r - ARENA + 12) / 12) * 6, dt);
    this.x -= Math.sin(this.yaw) * this.speed * dt;
    this.z -= Math.cos(this.yaw) * this.speed * dt;
    this.path.unshift({ x: this.x, z: this.z });
    if (this.path.length > 3000) this.path.pop();
    stage.paint.stamp(this.x, this.z, 9, 0.35);
    stage.setColor(0, clamp(this.eaten / 30, 0, 1));
    for (const star of this.stars) {
      star.age += dt;
      if (Math.hypot(star.x - this.x, star.z - this.z) > 3.6) continue;
      stage.paint.burst(star.x, star.z, 34);
      this.eaten++;
      this.length = Math.min(MOST, this.length + 3);
      this.energy = Math.min(1, this.energy + 0.3);
      if (this.eaten % 2 === 0) this.grow();
      this.put(star);
      if (this.demo) continue;
      const step = [0, 2, 4, 7, 9][this.eaten % 5] + 12 * (Math.floor(this.eaten / 5) % 2);
      sound.chord(
        [0, 7].map((n) => 392 * 2 ** ((n + step) / 12)),
        0.06,
      );
      input.rumble(110, 0.45);
    }
    for (const thorn of this.thorns) {
      if (thorn.age < 0) continue;
      thorn.age += dt;
      if (thorn.age > 1 && Math.hypot(thorn.x - this.x, thorn.z - this.z) < 2.9) this.die();
    }
    this.pose(dt);
    for (let i = 7; i < this.length; i++) {
      const p = this.links[i].position;
      if (Math.hypot(p.x - this.x, p.z - this.z) < 1.75) {
        this.die();
        break;
      }
    }
    if (!this.demo) sound.engine(110 + this.speed * 2.4, 0.012, 'triangle');
  }

  private die() {
    if (this.dead) return;
    this.dead = 0.001;
    if (this.demo) return;
    this.context.sound.tone(400, 0.7, 0.2, 'sawtooth', 0, 70);
    this.context.input.rumble(420, 0.95);
    this.context.sound.engine(110, 0);
  }

  /** Looks a little ahead in several directions and takes the free one that is best for the next star. */
  private pilot() {
    const star = this.stars.reduce((a, b) =>
      Math.hypot(a.x - this.x, a.z - this.z) < Math.hypot(b.x - this.x, b.z - this.z) ? a : b,
    );
    let best = 0;
    let value = -Infinity;
    for (const turn of [0, -0.35, 0.35, -0.7, 0.7, -1, 1]) {
      let [x, z, yaw] = [this.x, this.z, this.yaw];
      let free = 1;
      let near = Infinity;
      for (let s = 1; s <= 14; s++) {
        yaw -= turn * 2.7 * 0.09;
        x -= Math.sin(yaw) * this.speed * 0.09;
        z -= Math.cos(yaw) * this.speed * 0.09;
        near = Math.min(near, Math.hypot(star.x - x, star.z - z));
        const blocked =
          Math.hypot(x, z) > ARENA - 3 ||
          this.thorns.some((t) => t.age >= 0 && Math.hypot(t.x - x, t.z - z) < 4.6) ||
          this.links.some(
            (l, i) => i > 6 && i < this.length - s && Math.hypot(l.position.x - x, l.position.z - z) < 3.3,
          );
        if (!blocked) continue;
        free = s / 14;
        break;
      }
      const facing = Math.cos(wrapAngle(Math.atan2(-(star.x - x), -(star.z - z)) - yaw));
      const v = free * 130 + (free === 1 ? 30 : 0) - near + facing * 9 - Math.abs(turn) * 0.5;
      if (v > value) [best, value] = [turn, v];
    }
    return best;
  }

  private pose(dt: number) {
    const { camera } = this.context.stage;
    const wave = (i: number) => 2.7 + Math.sin(this.clock * 4.4 - i * 0.42) * 0.85;
    this.head.position.set(this.x, wave(0) + 0.5, this.z);
    this.head.rotation.set(0, this.yaw, 0);
    let at = 0;
    let passed = 0;
    this.links.forEach((link, i) => {
      link.visible = i < this.length;
      if (!link.visible) return;
      const goal = 2 + i * GAP;
      while (at < this.path.length - 2) {
        const step = Math.hypot(this.path[at + 1].x - this.path[at].x, this.path[at + 1].z - this.path[at].z);
        if (passed + step >= goal) break;
        passed += step;
        at++;
      }
      const p = this.path[at];
      const q = this.path[at + 1];
      const scatter = this.dead ? Math.min(1, this.dead) * Math.sin(i * 3) * 1.6 : 0;
      link.position.set(p.x + scatter, wave(i + 1) + scatter, p.z);
      link.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
      link.scale.setScalar(clamp((this.length - i) / 9, 0.32, 1) * (i % 8 === 3 ? 1.12 : 1) * 1.12);
    });
    this.wings.forEach((wing, i) => {
      const s = i ? 1 : -1;
      wing.position.copy(this.links[2].position).setY(this.links[2].position.y + 0.6);
      wing.rotation.set(
        0,
        this.links[2].rotation.y,
        s * (0.25 + Math.sin(this.clock * (this.dashing ? 17 : 8)) * 0.5),
        'YXZ',
      );
    });
    for (const star of this.stars) {
      star.mesh.position.set(star.x, 3.2 + Math.sin(this.clock * 2 + star.x) * 0.5, star.z);
      star.mesh.rotation.y += dt * 2.2;
      star.mesh.scale.setScalar(Math.min(1, star.age * 3) * 1.15);
    }
    for (const thorn of this.thorns) {
      thorn.mesh.visible = thorn.age >= 0;
      thorn.mesh.position.set(thorn.x, 0, thorn.z);
      thorn.mesh.scale.setScalar(clamp(thorn.age, 0.02, 1));
      thorn.mesh.rotation.y += dt * 0.5;
    }
    const far = 24 + Math.min(10, this.length * 0.12);
    const lag = this.snap ? 1 : ease(3.6, dt);
    this.goal.set(this.x + Math.sin(this.yaw) * far, 17 + far * 0.3, this.z + Math.cos(this.yaw) * far);
    camera.position.lerp(this.goal, lag);
    this.look.lerp(
      this.goal.set(this.x - Math.sin(this.yaw) * 13, 1, this.z - Math.cos(this.yaw) * 13),
      this.snap ? 1 : ease(6, dt),
    );
    camera.lookAt(this.look);
    this.snap = false;
  }
}

const game: GameModule = { create: (context) => new Night(context) };
export const create = game.create;
