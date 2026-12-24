import { Group, type Mesh, SphereGeometry, TorusGeometry } from 'three';
import { Buddy, FRIENDS } from '../../engine/buddy';
import type { Context, Selection } from '../../engine/game';
import { Kit, light, LOUD } from '../../engine/kit';
import { clamp, random, TAU, wrapAngle } from '../../engine/math';
import { type Flick, FLICKS, type Hand, Play, STILL } from '../../engine/play';
import { css, ground } from '../../engine/shapes';

const CELL = 15;
const W = 5;
const H = 4;
const TIME = 90;
const GOAL = [8, 12, 16];
const WAGON = 4.4;
const WAYS: Record<Flick, readonly [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const BACK: Record<Flick, Flick> = { left: 'right', right: 'left', up: 'down', down: 'up' };
const HOME = { x: 2, z: 1 };
const px = (x: number) => (x - (W - 1) / 2) * CELL;
const pz = (z: number) => (z - (H - 1) / 2) * CELL;

/** Drive the train, pick up the animals that wait by the track and take them to the party. */
class Train extends Play {
  private readonly engine = new Group();
  private readonly wagons: { mesh: Mesh; rider: Buddy }[] = [];
  private readonly waiting: { buddy: Buddy; x: number; z: number; look: number; age: number }[] = [];
  private readonly smoke: { mesh: Mesh; age: number }[] = [];
  private readonly cow = new Group();
  private readonly guests: Buddy[] = [];
  private arrow: Mesh;
  private trail: { x: number; z: number; yaw: number }[] = [];
  private node = { x: 0, z: 0 };
  private way: Flick = 'right';
  private wish: Flick = 'right';
  private along = 0;
  private load: number[] = [];
  private delivered = 0;
  private left = TIME;
  private yaw = 0;
  private puff = 0;
  private cowAt = { x: 0, z: 0, wait: 0, flee: 0 };

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    const rnd = random(33);
    this.scene.add(
      ground(220, (c) => {
        c.fillStyle = '#8cc56a';
        c.fillRect(-110, -110, 220, 220);
        for (let i = 0; i < 26; i++) {
          c.fillStyle = css(rnd.pick([0x7ab55c, 0xa4d27a, 0xf3d27a, 0x9ccf86]));
          c.fillRect(-110 + (i % 6) * 38, -110 + Math.floor(i / 6) * 46, 36, 44);
        }
        c.strokeStyle = '#e8d3a4';
        c.lineWidth = 6;
        for (let x = 0; x < W; x++) c.strokeRect(px(x), pz(0), 0.01, CELL * (H - 1));
        for (let z = 0; z < H; z++) c.strokeRect(px(0), pz(z), CELL * (W - 1), 0.01);
      }),
    );
    const kit = new Kit();
    for (let x = 0; x < W; x++)
      for (let z = 0; z < H; z++) {
        if (x < W - 1) this.track(kit, px(x) + CELL / 2, pz(z), true);
        if (z < H - 1) this.track(kit, px(x), pz(z) + CELL / 2, false);
        kit.tube(px(x), 0, pz(z), 2.6, 2.6, 0.32, 0xc99a5a);
      }
    this.fields(kit, rnd);
    this.scene.add(kit.build());
    this.buildEngine();
    for (let i = 0; i < 9; i++) {
      const color = [0xe8483a, 0xffc22e, 0x3f8fe0, 0x5cb85a, 0xa568d0][i % 5];
      const wagon = new Kit().box(0, 0.9, 0, 2.8, 1.5, 3.6, color).box(0, 2.2, 0, 3, 0.3, 3.8, 0xfff1d0);
      for (const s of [-1, 1])
        for (const w of [-1.1, 1.1])
          wagon.add(new TorusGeometry(0.5, 0.2, 6, 14).rotateY(Math.PI / 2).translate(s * 1.45, 0.75, w), 0x4b2c3f);
      const rider = new Buddy(FRIENDS[i % FRIENDS.length]);
      const mesh = wagon.build(LOUD);
      rider.group.scale.setScalar(0.72);
      rider.group.position.y = 1.4;
      mesh.add(rider.group);
      this.wagons.push({ mesh, rider });
      this.scene.add(mesh);
    }
    for (let i = 0; i < 5; i++) {
      const buddy = new Buddy(FRIENDS[i]);
      this.waiting.push({ buddy, x: 0, z: 0, look: i, age: 0 });
      this.scene.add(buddy.group);
    }
    for (let i = 0; i < 6; i++) {
      const guest = new Buddy(FRIENDS[i]);
      guest.group.position.set(px(HOME.x) + 5.4 + (i % 3) * 1.5, 0, pz(HOME.z) + 4.6 + Math.floor(i / 3) * 2.4);
      guest.group.scale.setScalar(0.55);
      this.guests.push(guest);
      this.scene.add(guest.group);
    }
    for (let i = 0; i < 9; i++) {
      const mesh = new Kit().ball(0, 0, 0, 1, 0xffffff).build(LOUD);
      this.smoke.push({ mesh, age: 9 });
      this.scene.add(mesh);
    }
    const cow = new Kit()
      .add(new SphereGeometry(1.7, 14, 10).scale(1, 0.95, 1.5).translate(0, 2.6, 0), 0xffffff)
      .ball(0.9, 3.2, 0.6, 0.9, 0x4b2c3f, 0.8)
      .ball(-0.9, 2.8, -0.9, 0.9, 0x4b2c3f)
      .ball(0, 3.9, 2.2, 1.15, 0xffffff)
      .ball(0, 3.5, 3.1, 0.75, 0xffa9b4, 0.75);
    for (const s of [-1, 1]) {
      cow
        .ball(s * 0.5, 4.3, 3, 0.25, 0x1d1722)
        .cone(s * 0.7, 4.8, 2.1, 0.22, 0.8, 0xfff1d0, 6)
        .ball(s * 1.3, 4.1, 2, 0.45, 0x4b2c3f, 0.6);
      for (const w of [-1.2, 1.2]) cow.tube(s * 0.8, 0, w, 0.3, 0.3, 1.8, 0xffffff, 8);
    }
    this.cow.add(cow.build(LOUD));
    this.arrow = new Kit().cone(0, 0, 0, 0.9, 2.2, 0xd8433b, 4).build(LOUD);
    this.scene.add(this.engine, this.cow, this.arrow);
    light(this.scene, 62, { sun: 0xfff0d0, power: 2.2, sky: 0xf4f0ff, ground: 0x9ab06a, fill: 1.9, detail: 2048 });
    context.stage.begin({
      width: 220,
      sky: { top: 0x8fd0ee, low: 0xfdeccb, cloud: 0xffffff, haze: 320 },
      reveal: false,
      seed: 4,
    });
    this.reset();
  }

  private track(kit: Kit, x: number, z: number, flat: boolean) {
    for (let i = -3; i <= 3; i++)
      kit.box(
        x + (flat ? i * 2.05 : 0),
        0,
        z + (flat ? 0 : i * 2.05),
        flat ? 0.8 : 3.6,
        0.28,
        flat ? 3.6 : 0.8,
        0x8f5a3c,
      );
    for (const s of [-1.1, 1.1])
      kit.box(x + (flat ? 0 : s), 0.25, z + (flat ? s : 0), flat ? CELL : 0.36, 0.34, flat ? 0.36 : CELL, 0x5d5a78);
  }

  private fields(kit: Kit, rnd: ReturnType<typeof random>) {
    for (let x = 0; x < W - 1; x++) {
      for (let z = 0; z < H - 1; z++) {
        const cx = px(x) + CELL / 2;
        const cz = pz(z) + CELL / 2;
        const kind = (x * 2 + z * 3) % 5;
        if (x === HOME.x && z === HOME.z) {
          // the party house, right next to its station
          kit.box(cx - 1, 0, cz + 0.6, 6.4, 4.4, 4, 0xfbd9a0).box(cx - 1, 0, cz + 2.7, 1.5, 2.8, 0.3, 0xd8433b);
          kit.add(
            new SphereGeometry(4.2, 4, 2)
              .scale(1.05, 0.72, 0.75)
              .rotateY(Math.PI / 4)
              .translate(cx - 1, 4.4, cz + 0.6),
            0xd8433b,
          );
          for (let i = 0; i < 6; i++)
            kit.ball(
              cx - 4 + i * 1.3,
              8.4 + (i % 2) * 1.3,
              cz - 1.5,
              0.75,
              [0xe8483a, 0xffc22e, 0x3f8fe0][i % 3],
              1.15,
            );
        } else if (kind === 0)
          for (let i = 0; i < 5; i++)
            kit
              .tube(cx + rnd.between(-4, 4), 0, cz + rnd.between(-4, 4), 0.3, 0.4, 2, 0x8f5a3c, 6)
              .ball(cx - 4 + i * 2, 3.3, cz + (i % 2) * 4 - 2, 1.7, rnd.pick([0x4f9a55, 0x79b85a, 0xf08a4a]));
        else if (kind === 1) {
          kit
            .tube(cx, 0, cz, 4.6, 4.6, 0.2, 0x6fc0e0, 24)
            .ball(cx + 1, 0.7, cz, 0.7, 0xffe45c)
            .ball(cx + 1.4, 1.5, cz + 0.2, 0.45, 0xffe45c);
        } else if (kind === 2)
          for (let i = 0; i < 16; i++)
            kit.cone(
              cx - 4 + (i % 4) * 2.6,
              0,
              cz - 4 + Math.floor(i / 4) * 2.6,
              0.6,
              2,
              i % 2 ? 0xff9a3c : 0x6ab04a,
              6,
            );
        else if (kind === 3) {
          kit.tube(cx, 0, cz, 1.6, 2.4, 6, 0xfff1d0).cone(cx, 6, cz, 2.2, 2.4, 0xa568d0);
          for (let i = 0; i < 4; i++) kit.box(cx, 6, cz + 2.2, 0.9, 3.6, 0.2, 0xffc22e, 0, (i * Math.PI) / 2);
        } else
          for (let i = 0; i < 9; i++)
            kit
              .tube(cx - 4 + (i % 3) * 4, 0, cz - 4 + Math.floor(i / 3) * 4, 0.12, 0.12, 1.4, 0x4f9a55, 5)
              .ball(
                cx - 4 + (i % 3) * 4,
                1.8,
                cz - 4 + Math.floor(i / 3) * 4,
                0.75,
                rnd.pick([0xff8fb0, 0xffd25f, 0xffffff]),
                0.6,
              );
      }
    }
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * TAU;
      const x = Math.cos(a) * rnd.between(46, 74);
      const z = Math.sin(a) * rnd.between(36, 60);
      if (z > 30) continue;
      if (i % 3)
        kit
          .tube(x, 0, z, 0.5, 0.7, 3, 0x8f5a3c, 6)
          .ball(x, 5, z, rnd.between(2.4, 3.6), rnd.pick([0x4f9a55, 0x79b85a, 0x3f8a5f]), 1.2);
      else
        kit.add(
          new SphereGeometry(rnd.between(6, 11), 12, 7).scale(1.4, 0.6, 1).translate(x * 1.2, -1, z * 1.25),
          rnd.pick([0x79b85a, 0x9ccf86, 0x5fa86a]),
        );
    }
  }

  private buildEngine() {
    const kit = new Kit()
      .box(0, 0.8, -0.2, 2.8, 0.7, 5.6, 0x4b2c3f)
      .box(0, 1.5, -1.7, 3, 3, 2.4, 0xe8483a)
      .box(0, 4.5, -1.7, 3.6, 0.5, 3.2, 0xffc22e);
    kit
      .add(new SphereGeometry(1.35, 16, 12).scale(1, 1, 1.8).translate(0, 2.5, 1), 0x3f8fe0)
      .tube(0, 3.4, 1.6, 0.75, 0.45, 1.8, 0x4b2c3f, 12)
      .ball(0, 3.9, 0.2, 0.5, 0xffc22e);
    kit.ball(0, 2.3, 3.4, 0.42, 0xff8f7a);
    for (const s of [-1, 1]) {
      kit.ball(s * 0.6, 3, 2.9, 0.42, 0xffffff).ball(s * 0.6, 3, 3.25, 0.21, 0x1d1722);
      for (const w of [-1.7, 0.4, 2])
        kit.add(
          new TorusGeometry(w < 0 ? 0.75 : 0.55, 0.24, 6, 16).rotateY(Math.PI / 2).translate(s * 1.5, 0.85, w),
          0xffc22e,
        );
    }
    this.engine.add(kit.build(LOUD));
  }

  protected begin() {
    this.node = { x: 0, z: 2 };
    this.way = this.wish = 'right';
    this.along = this.yaw = this.delivered = this.puff = 0;
    this.yaw = Math.PI / 2;
    this.left = TIME;
    this.load = [];
    this.trail = Array.from({ length: 60 }, (_, i) => ({ x: px(0) - i, z: pz(2), yaw: Math.PI / 2 }));
    this.waiting.forEach((w) => (w.x = 99));
    this.waiting.forEach((w) => this.settle(w));
    this.cowAt = { x: px(3) + CELL / 2, z: pz(0), wait: 6, flee: 0 };
  }

  /** Sends an animal to wait next to a track that is free. */
  private settle(w: { x: number; z: number; age: number }) {
    for (let i = 0; i < 40; i++) {
      const flat = Math.random() < 0.5;
      const x = Math.floor(Math.random() * (flat ? W - 1 : W));
      const z = Math.floor(Math.random() * (flat ? H : H - 1));
      w.x = px(x) + (flat ? CELL / 2 : 0);
      w.z = pz(z) + (flat ? 0 : CELL / 2);
      const spot = w;
      if (
        this.waiting.every((o) => o === w || Math.hypot(o.x - spot.x, o.z - spot.z) > 5) &&
        Math.hypot(w.x - this.trail[0].x, w.z - this.trail[0].z) > 12
      )
        break;
    }
    w.age = 0;
  }

  hud() {
    return [
      `${this.label('At the party', 'En la fiesta')} ${this.delivered}/${GOAL[this.level]}`,
      `${this.label('On board', 'A bordo')} ${this.load.length}`,
      `${Math.ceil(this.left)} s`,
    ];
  }

  private open(x: number, z: number, way: Flick) {
    const [dx, dz] = WAYS[way];
    return x + dx >= 0 && x + dx < W && z + dz >= 0 && z + dz < H;
  }

  protected pilot(): Hand {
    // measures the way to the nearest animal, or home when the train is loaded
    const [dx, dz] = WAYS[this.way];
    const at = { x: this.node.x + dx, z: this.node.z + dz };
    const goHome = this.load.length >= 4 || this.left < 16;
    let best: Flick = this.way;
    let value = Infinity;
    for (const way of FLICKS) {
      if (way === BACK[this.way] || !this.open(at.x, at.z, way)) continue;
      const [ax, az] = WAYS[way];
      const mid = { x: px(at.x) + (ax * CELL) / 2, z: pz(at.z) + (az * CELL) / 2 };
      const goals = goHome ? [{ x: px(HOME.x), z: pz(HOME.z) }] : this.waiting;
      const d =
        Math.min(...goals.map((g) => Math.abs(g.x - mid.x) + Math.abs(g.z - mid.z))) +
        (Math.hypot(this.cowAt.x - mid.x, this.cowAt.z - mid.z) < 2 ? 9 : 0);
      if (d < value) [best, value] = [way, d];
    }
    const near = Math.hypot(this.cowAt.x - this.trail[0].x, this.cowAt.z - this.trail[0].z) < 11;
    return { ...STILL, flick: best, press: near && this.cowAt.flee <= 0 };
  }

  protected step(dt: number) {
    const { flick, x, y, press } = this.hand;
    if (flick) this.wish = flick;
    else if (Math.hypot(x, y) > 0.6)
      this.wish = Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y > 0 ? 'up' : 'down';
    if (press) {
      this.tone(620, 0.4, 0.13, 'square', 640);
      this.tone(780, 0.4, 0.1, 'square', 800);
      if (Math.hypot(this.cowAt.x - this.trail[0].x, this.cowAt.z - this.trail[0].z) < 17) this.cowAt.flee = 1.6;
    }
    if (!this.outcome) {
      this.left -= dt;
      this.drive(dt);
      if (this.left <= 0)
        this.finish(false, { en: 'The party started without them', es: 'La fiesta empezó sin ellos' }, this.points);
    }
    this.herd(dt);
    this.pose(dt);
  }

  private drive(dt: number) {
    const speed = 13 + this.level * 2.5;
    this.along += speed * dt;
    if (this.along >= CELL) {
      this.along -= CELL;
      const [dx, dz] = WAYS[this.way];
      this.node = { x: this.node.x + dx, z: this.node.z + dz };
      if (this.node.x === HOME.x && this.node.z === HOME.z) this.arrive();
      const ways = [this.wish, this.way, ...FLICKS].filter(
        (w) => w !== BACK[this.way] && this.open(this.node.x, this.node.z, w),
      );
      if (ways[0] !== this.way) this.tone(240, 0.08, 0.08, 'square', 200);
      this.way = ways[0];
    }
    const [dx, dz] = WAYS[this.way];
    const x = px(this.node.x) + dx * this.along;
    const z = pz(this.node.z) + dz * this.along;
    this.yaw += clamp(wrapAngle(Math.atan2(dx, dz) - this.yaw), -11 * dt, 11 * dt);
    this.trail.unshift({ x, z, yaw: this.yaw });
    if (this.trail.length > 900) this.trail.pop();
    for (const w of this.waiting) {
      if (Math.hypot(w.x - x, w.z - z) > 2.2 || this.load.length >= this.wagons.length) continue;
      this.load.push(w.look);
      this.ding(this.load.length);
      this.settle(w);
    }
    if (this.cowAt.flee <= 0 && Math.hypot(this.cowAt.x - x, this.cowAt.z - z) < 3.2) {
      this.shake = 1;
      this.cowAt.flee = 1.6;
      this.tone(170, 0.6, 0.2, 'sawtooth', 110);
      this.rumble(250, 0.7);
      this.say({ en: 'Moo!', es: '¡Muuu!' });
      this.load.splice(-2);
    }
  }

  private arrive() {
    if (!this.load.length) return;
    // a full train is worth more than several short trips
    this.points += this.load.length * 10 * this.load.length;
    this.delivered += this.load.length;
    this.load = [];
    this.chord([523, 659, 784]);
    this.say({ en: 'All off!', es: '¡A la fiesta!' });
    if (this.delivered >= GOAL[this.level]) {
      this.points += Math.ceil(this.left) * 5;
      this.finish(true, { en: 'Everyone is dancing!', es: '¡Todos están bailando!' }, this.points, 2.4);
    }
  }

  private herd(dt: number) {
    const cow = this.cowAt;
    cow.wait -= dt;
    if (cow.flee > 0) {
      cow.flee -= dt;
      cow.z -= dt * 14;
      if (cow.flee <= 0) cow.wait = 4;
      cow.x += dt * 5;
      if (cow.flee <= 0) cow.z = 900;
    } else if (cow.wait < 0) {
      const flat = Math.random() < 0.5;
      cow.x = px(Math.floor(Math.random() * (flat ? W - 1 : W))) + (flat ? CELL / 2 : 0);
      cow.z = pz(Math.floor(Math.random() * (flat ? H : H - 1))) + (flat ? 0 : CELL / 2);
      cow.wait = 14 - this.level * 3;
      if (Math.hypot(cow.x - this.trail[0].x, cow.z - this.trail[0].z) < 18) cow.z = 900;
    }
    this.cow.position.set(cow.x, cow.flee > 0 ? Math.abs(Math.sin(cow.flee * 12)) * 2 : 0, cow.z);
    this.cow.rotation.y = cow.flee > 0 ? 2.8 : Math.sin(this.clock * 0.7) * 0.6 + 1;
  }

  private pose(dt: number) {
    const head = this.trail[0];
    this.engine.position.set(head.x, 0.3 + Math.abs(Math.sin(this.clock * 11)) * 0.14, head.z);
    this.engine.rotation.y = head.yaw;
    let at = 0;
    let gone = 0;
    this.wagons.forEach(({ mesh, rider }, i) => {
      mesh.visible = i < Math.max(2, this.load.length);
      const goal = 5.2 + i * WAGON;
      while (at < this.trail.length - 2 && gone < goal) {
        gone += Math.hypot(this.trail[at + 1].x - this.trail[at].x, this.trail[at + 1].z - this.trail[at].z);
        at++;
      }
      const p = this.trail[at];
      mesh.position.set(p.x, 0.3, p.z);
      mesh.rotation.y = p.yaw;
      rider.group.visible = i < this.load.length;
      if (rider.group.visible) rider.dance(1, this.clock * 2 + i * 0.5, dt);
    });
    this.waiting.forEach((w, i) => {
      w.age += dt;
      w.buddy.group.position.set(w.x, 0.3, w.z);
      w.buddy.group.scale.setScalar(Math.min(0.95, w.age * 2));
      w.buddy.dance(w.age % 4 < 2 ? 1 : 0, this.clock * 2 + i, dt);
    });
    this.guests.forEach((guest, i) => {
      guest.group.visible = i < this.delivered;
      guest.dance(i + Math.floor(this.clock / 4), this.clock * 2, dt);
    });
    this.puff -= dt;
    for (const s of this.smoke) {
      if (this.puff < 0 && s.age > 1.6) {
        this.puff = 0.24;
        s.age = 0;
        s.mesh.position.set(head.x + Math.sin(head.yaw) * 1.6, 5.6, head.z + Math.cos(head.yaw) * 1.6);
      }
      s.age += dt;
      s.mesh.visible = s.age < 1.6;
      s.mesh.position.y += dt * 3.4;
      s.mesh.scale.setScalar(0.4 + s.age * 0.75);
    }
    const [dx, dz] = WAYS[this.wish];
    this.arrow.position.set(head.x + dx * 6.4, 2 + Math.sin(this.clock * 7) * 0.3, head.z + dz * 6.4);
    this.arrow.rotation.set(dz ? (dz * Math.PI) / 2 : 0, 0, dx ? (-dx * Math.PI) / 2 : 0);
    this.arrow.visible = !this.demo && !this.outcome;
    this.film(dt, [head.x * 0.35, 43, 37 + head.z * 0.3], [head.x * 0.35, 0, head.z * 0.3 + 0.5], 3);
  }
}

export const create = (context: Context, selection: Selection) => new Train(context, selection);
