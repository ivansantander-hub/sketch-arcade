import { ConeGeometry, Group, type Mesh, SphereGeometry } from 'three';
import { Buddy, pose } from '../../engine/buddy';
import type { Context, Selection } from '../../engine/game';
import { seconds } from '../../engine/i18n';
import { Kit, light, LOUD } from '../../engine/kit';
import { clamp, ease, random, TAU, wrapAngle } from '../../engine/math';
import { type Hand, Play } from '../../engine/play';
import { css, ground } from '../../engine/shapes';

const REEF = 52;
const PEARLS = [10, 14, 18];
const SHARKS = [2, 3, 4];

interface Shark {
  group: Group;
  tail: Mesh;
  jaw: Mesh;
  x: number;
  z: number;
  yaw: number;
  goal: { x: number; z: number };
  angry: number;
}

/** Collect the pearls of the reef and hide in the seaweed when a shark comes. */
class Reef extends Play {
  private readonly diver = new Buddy({
    skin: 0xb87a4a,
    shirt: 0xffd23f,
    trousers: 0xff6a3c,
    ears: 'puffs',
    extra: 0x3a2018,
    hat: 'snorkel',
    hatColor: 0xff3f6a,
  });
  private readonly pearls: { mesh: Mesh; x: number; z: number; taken: number }[] = [];
  private readonly sharks: Shark[] = [];
  private readonly weeds: { x: number; z: number; r: number }[] = [];
  private readonly plants: Mesh[] = [];
  private readonly rocks: { x: number; z: number; r: number }[] = [];
  private readonly fish: { mesh: Mesh; a: number; r: number; y: number; speed: number }[] = [];
  x = 0;
  z = 0;
  private vx = 0;
  private vz = 0;
  private yaw = 0;
  private air = 1;
  private safe = 0;
  private hidden = false;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    const rnd = random(61);
    this.scene.add(
      ground(260, (c) => {
        c.fillStyle = '#1c86a8';
        c.fillRect(-130, -130, 260, 260);
        for (let i = 0; i < 500; i++) {
          c.fillStyle = css(rnd.pick([0x2a9dba, 0x187898, 0x37b0c0, 0xe9d9a0]));
          c.beginPath();
          c.ellipse(
            rnd.between(-130, 130),
            rnd.between(-130, 130),
            rnd.between(2, 9),
            rnd.between(1, 4),
            rnd() * 3,
            0,
            TAU,
          );
          c.fill();
        }
        c.fillStyle = '#efdfa8';
        for (let i = 0; i < 12; i++) {
          c.beginPath();
          c.ellipse(
            rnd.between(-44, 44),
            rnd.between(-44, 44),
            rnd.between(6, 13),
            rnd.between(5, 10),
            rnd() * 3,
            0,
            TAU,
          );
          c.fill();
        }
      }),
    );
    const kit = new Kit();
    const free = (r: number) => {
      for (;;) {
        const x = rnd.between(-REEF + 4, REEF - 4);
        const z = rnd.between(-REEF + 4, REEF - 4);
        if (
          Math.hypot(x, z) > r + 8 &&
          [...this.rocks, ...this.weeds].every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r + 3)
        )
          return { x, z };
      }
    };
    for (let i = 0; i < 9; i++) {
      const r = rnd.between(3, 5.4);
      const { x, z } = free(r);
      this.rocks.push({ x, z, r });
      kit.add(
        new SphereGeometry(r * 1.05, 9, 7).scale(1, rnd.between(0.6, 1.1), 1).translate(x, 0.5, z),
        rnd.pick([0x7d6a9c, 0x5f7fa0, 0x8f7fae]),
      );
      for (let k = 0; k < 6; k++) this.coral(kit, rnd, x + rnd.between(-r, r) * 1.2, z + rnd.between(-r, r) * 1.2);
    }
    for (let i = 0; i < 7; i++) {
      const { x, z } = free(5);
      this.weeds.push({ x, z, r: 5 });
      const weed = new Kit();
      for (let k = 0; k < 26; k++)
        weed.add(
          new ConeGeometry(0.5, rnd.between(6, 10), 5)
            .scale(1, 1, 0.35)
            .rotateY(rnd() * 3)
            .translate(Math.cos(k * 2.4) * Math.sqrt(k) * 0.95, 4, Math.sin(k * 2.4) * Math.sqrt(k) * 0.95),
          rnd.pick([0x2fae5f, 0x49c46a, 0x1f8f58]),
        );
      const mesh = weed.build();
      mesh.position.set(x, 0, z);
      this.plants.push(mesh);
      this.scene.add(mesh);
    }
    for (let i = 0; i < 150; i++) {
      const a = rnd() * TAU;
      const r = rnd.between(REEF + 9, REEF + 36);
      if (i % 3) this.coral(kit, rnd, Math.cos(a) * r, Math.sin(a) * r, 2.2);
      else
        kit.add(
          new SphereGeometry(rnd.between(5, 11), 9, 7).translate(Math.cos(a) * r, 0, Math.sin(a) * r),
          rnd.pick([0x5f7fa0, 0x7d6a9c, 0x4a6a98]),
        );
    }
    this.scene.add(kit.build());
    for (let i = 0; i < PEARLS[level]; i++) {
      const { x, z } = free(2);
      const pearl = new Kit()
        .add(new SphereGeometry(1.7, 14, 8, 0, TAU, 1.3, 1.6).translate(0, 1.2, 0), 0xff8fb0)
        .add(new SphereGeometry(1.8, 14, 8, 0, TAU, 0, 1.2).rotateX(-1).translate(0, 1.1, -0.9), 0xffa9c0)
        .ball(0, 1.5, 0.1, 0.85, 0xfffbe8);
      const mesh = pearl.build(LOUD);
      mesh.position.set(x, 0, z);
      this.pearls.push({ mesh, x, z, taken: 0 });
      this.rocks.push({ x, z, r: 0 });
      this.scene.add(mesh);
    }
    this.rocks.splice(9);
    for (let i = 0; i < SHARKS[level]; i++) this.sharks.push(this.shark());
    for (let i = 0; i < 16; i++) {
      const color = rnd.pick([0xffc83d, 0xff7a3c, 0xf25fa0, 0xffffff]);
      const mesh = new Kit()
        .add(new SphereGeometry(0.7, 10, 8).scale(0.45, 0.9, 1.3), color)
        .add(
          new ConeGeometry(0.6, 0.9, 4)
            .scale(0.3, 1, 1)
            .rotateX(Math.PI / 2)
            .translate(0, 0, -1.1),
          color,
        )
        .build();
      this.fish.push({
        mesh,
        a: rnd() * TAU,
        r: rnd.between(12, 60),
        y: rnd.between(5, 9),
        speed: rnd.between(0.08, 0.3),
      });
      this.scene.add(mesh);
    }
    this.diver.group.scale.setScalar(1.25);
    this.scene.add(this.diver.group);
    light(this.scene, 80, { sun: 0xe8ffff, power: 2.2, sky: 0xd0f4ff, ground: 0x2f7fa0, fill: 2, detail: 2048 });
    context.stage.begin({
      width: 260,
      sky: { top: 0x0f5f8a, low: 0x2fa0b8, cloud: 0x55c0cc, haze: 190 },
      reveal: false,
      seed: 7,
    });
    this.reset();
  }

  private coral(kit: Kit, rnd: ReturnType<typeof random>, x: number, z: number, scale = 1) {
    const color = rnd.pick([0xff6f61, 0xffa03c, 0xe85fa8, 0xb57be8, 0xffd25f]);
    if (rnd() > 0.5)
      for (let i = 0; i < 4; i++)
        kit.add(
          new ConeGeometry(0.34 * scale, rnd.between(2, 4) * scale, 6)
            .rotateZ(rnd.between(-0.6, 0.6))
            .rotateY(rnd() * 6)
            .translate(x, 1.4 * scale, z),
          color,
        );
    else kit.ball(x, 0.6 * scale, z, rnd.between(0.7, 1.4) * scale, color, 0.8);
  }

  private shark(): Shark {
    const gray = 0x6f8fa8;
    const kit = new Kit()
      .add(new SphereGeometry(1.7, 18, 12).scale(1, 0.95, 2.5), gray)
      .add(new SphereGeometry(1.5, 16, 10).scale(1, 0.8, 2.3).translate(0, -0.42, 0.2), 0xf4f8fa);
    kit.add(new ConeGeometry(1.1, 2.4, 4).scale(0.18, 1, 1).rotateX(-0.4).translate(0, 2.2, -0.4), gray);
    for (const s of [-1, 1]) {
      kit.add(
        new ConeGeometry(0.9, 3, 4)
          .scale(1, 1, 0.2)
          .rotateX(Math.PI / 2)
          .rotateY(s * 2.1)
          .translate(s * 2.1, -0.4, 0.2),
        gray,
      );
      kit.ball(s * 1.05, 0.7, 2.7, 0.42, 0xffffff).ball(s * 1.18, 0.72, 2.98, 0.22, 0x14202a);
      kit.box(s * 1.05, 1.2, 2.9, 0.9, 0.18, 0.3, 0x40586a, 0, -s * 0.4);
    }
    for (let i = 0; i < 6; i++)
      kit.add(new ConeGeometry(0.17, 0.5, 4).rotateX(Math.PI).translate(-0.8 + i * 0.32, -0.5, 3.4), 0xffffff);
    const group = new Group();
    const tail = new Kit()
      .add(new SphereGeometry(0.9, 12, 8).scale(0.7, 0.8, 1.9).translate(0, 0, -1.2), gray)
      .add(new ConeGeometry(1.5, 3.2, 4).scale(0.15, 1, 0.7).translate(0, 0.5, -3), gray)
      .build(LOUD);
    tail.position.z = -3.3;
    const jaw = new Kit().add(new SphereGeometry(1.05, 12, 8).scale(1, 0.3, 1.2), 0xd9466a).build(LOUD);
    jaw.position.set(0, -0.95, 2.7);
    group.add(kit.build(LOUD), tail, jaw);
    this.scene.add(group);
    return { group, tail, jaw, x: 0, z: 0, yaw: 0, goal: { x: 0, z: 0 }, angry: 0 };
  }

  protected begin() {
    this.x = this.z = this.vx = this.vz = this.yaw = this.safe = 0;
    this.air = 1;
    for (const pearl of this.pearls) {
      pearl.taken = 0;
      pearl.mesh.visible = true;
      pearl.mesh.position.y = 0;
      pearl.mesh.scale.setScalar(1);
    }
    this.sharks.forEach((shark, i) => {
      const a = (i / this.sharks.length) * TAU + 0.8;
      shark.x = Math.cos(a) * 40;
      shark.z = Math.sin(a) * 40;
      shark.yaw = a;
      shark.angry = 0;
      shark.goal = { x: -shark.x, z: -shark.z * 0.4 };
    });
  }

  private get found() {
    return this.pearls.filter((p) => p.taken).length;
  }
  hud() {
    const eye = this.sharks.some((s) => s.angry > 0)
      ? this.label('Hide!', '¡Escóndete!')
      : this.hidden
        ? this.label('Hidden', 'Escondido')
        : this.label('Calm', 'Calma');
    return [
      `${this.label('Pearls', 'Perlas')} ${this.found}/${this.pearls.length}`,
      eye,
      this.hearts(),
      seconds(this.clock),
    ];
  }

  protected pilot(): Hand {
    const danger = this.sharks.reduce((a, b) =>
      Math.hypot(a.x - this.x, a.z - this.z) < Math.hypot(b.x - this.x, b.z - this.z) ? a : b,
    );
    const near = Math.hypot(danger.x - this.x, danger.z - this.z);
    const pearl = this.pearls
      .filter((p) => !p.taken)
      .reduce<{ x: number; z: number; d: number } | undefined>((best, p) => {
        const d =
          Math.hypot(p.x - this.x, p.z - this.z) +
          this.sharks.reduce((sum, s) => sum + Math.max(0, 24 - Math.hypot(p.x - s.x, p.z - s.z)) * 2, 0);
        return !best || d < best.d ? { x: p.x, z: p.z, d } : best;
      }, undefined);
    let [x, z] = pearl ? [pearl.x - this.x, pearl.z - this.z] : [0, 0];
    const size = Math.hypot(x, z) || 1;
    x /= size;
    z /= size;
    if (near < 17) {
      x += ((this.x - danger.x) / near) * (17 - near) * 0.32;
      z += ((this.z - danger.z) / near) * (17 - near) * 0.32;
    }
    for (const rock of this.rocks) {
      const d = Math.hypot(rock.x - this.x, rock.z - this.z);
      if (d < rock.r + 4) {
        x += ((this.x - rock.x) / d) * 0.8 + (rock.z - this.z) / d;
        z += ((this.z - rock.z) / d) * 0.8 - (rock.x - this.x) / d;
      }
    }
    const k = Math.max(1, Math.hypot(x, z));
    return { x: x / k, y: -z / k, press: false, hold: near < 13 };
  }

  protected step(dt: number) {
    const { x, y, hold } = this.hand;
    const size = Math.max(1, Math.hypot(x, y));
    const dash = hold && this.air > 0.05;
    this.air = clamp(this.air + (dash ? -0.5 : 0.22) * dt, 0, 1);
    const speed = dash ? 25 : 15.5;
    this.vx += ((x / size) * speed - this.vx) * ease(4, dt);
    this.vz += ((-y / size) * speed - this.vz) * ease(4, dt);
    this.x = clamp(this.x + this.vx * dt, -REEF, REEF);
    this.z = clamp(this.z + this.vz * dt, -REEF, REEF);
    for (const rock of this.rocks) {
      const d = Math.hypot(this.x - rock.x, this.z - rock.z) || 1;
      if (d < rock.r + 1.2) {
        this.x = rock.x + ((this.x - rock.x) / d) * (rock.r + 1.2);
        this.z = rock.z + ((this.z - rock.z) / d) * (rock.r + 1.2);
      }
    }
    this.safe -= dt;
    this.hidden = this.weeds.some((w) => Math.hypot(w.x - this.x, w.z - this.z) < w.r);
    for (const pearl of this.pearls) {
      if (pearl.taken) {
        pearl.taken += dt;
        pearl.mesh.position.y = pearl.taken * 14;
        pearl.mesh.scale.setScalar(Math.max(0.01, 1 - pearl.taken * 1.6));
        pearl.mesh.visible = pearl.taken < 0.6;
      } else if (!this.outcome && Math.hypot(pearl.x - this.x, pearl.z - this.z) < 3) {
        pearl.taken = 0.01;
        this.ding(this.found);
        if (this.found === this.pearls.length)
          this.finish(true, { en: 'All the pearls!', es: '¡Todas las perlas!' }, this.clock);
      }
    }
    for (const shark of this.sharks) this.hunt(shark, dt);
    this.pose(dt);
  }

  private hunt(shark: Shark, dt: number) {
    const dx = this.x - shark.x;
    const dz = this.z - shark.z;
    const d = Math.hypot(dx, dz);
    const sees =
      !this.hidden &&
      this.safe < 0 &&
      !this.outcome &&
      d < 21 + this.level * 2 &&
      Math.abs(wrapAngle(Math.atan2(dx, dz) - shark.yaw)) < 1.5;
    if (sees && shark.angry <= 0) this.tone(98, 0.5, 0.16, 'sawtooth', 130);
    shark.angry = sees ? 1.2 : shark.angry - dt;
    if (this.hidden) shark.angry = Math.min(shark.angry, 0);
    const chase = shark.angry > 0;
    if (!chase && Math.hypot(shark.goal.x - shark.x, shark.goal.z - shark.z) < 7) {
      const a = Math.random() * TAU;
      const r = 14 + Math.random() * 32;
      shark.goal = { x: Math.cos(a) * r, z: Math.sin(a) * r };
    }
    const goal = chase ? this : shark.goal;
    let turn = Math.atan2(goal.x - shark.x, goal.z - shark.z);
    for (const o of [...this.rocks, ...(chase ? [] : this.weeds)]) {
      const od = Math.hypot(o.x - shark.x, o.z - shark.z);
      if (od < o.r + 5) turn = Math.atan2(shark.x - o.x, shark.z - o.z) + 1;
    }
    shark.yaw += clamp(wrapAngle(turn - shark.yaw), -1, 1) * (chase ? 2.3 : 1.4) * dt;
    const speed = chase ? 14 + this.level * 1.1 : 9;
    shark.x += Math.sin(shark.yaw) * speed * dt;
    shark.z += Math.cos(shark.yaw) * speed * dt;
    if (d < 3.6 && this.safe < 0 && !this.hidden && !this.outcome) {
      this.safe = 2.4;
      this.vx = Math.sin(shark.yaw) * 30;
      this.vz = Math.cos(shark.yaw) * 30;
      this.say({ en: 'Chomp!', es: '¡Ñam!' });
      if (this.hurt()) this.finish(false, { en: 'The sharks win', es: 'Ganaron los tiburones' }, this.clock);
    }
    const beat = this.clock * (chase ? 13 : 6) + shark.goal.x;
    shark.group.position.set(shark.x, 3.4 + Math.sin(beat * 0.3) * 0.4, shark.z);
    shark.group.rotation.y = shark.yaw + Math.sin(beat) * 0.08;
    shark.tail.rotation.y = Math.sin(beat) * 0.5;
    shark.jaw.rotation.x = chase ? 0.3 + Math.sin(beat) * 0.2 : 0;
  }

  private pose(dt: number) {
    const speed = Math.hypot(this.vx, this.vz);
    if (speed > 1.5) this.yaw += wrapAngle(Math.atan2(this.vx, this.vz) - this.yaw) * ease(9, dt);
    const { group } = this.diver;
    group.position.set(this.x, 2.6 + Math.sin(this.clock * 2) * 0.3, this.z);
    group.rotation.order = 'YXZ';
    group.rotation.set(1.15, this.yaw, 0);
    group.visible = this.safe <= 0 || Math.sin(this.clock * 30) > -0.3;
    const kick = Math.sin(this.clock * (6 + speed * 0.5));
    if (this.outcome?.won) group.rotation.set(0, 0, 0);
    if (this.outcome?.won) this.diver.dance(1, this.ending * 2.4, dt);
    else
      this.diver.take(
        pose({ leftOut: 2.5 + kick * 0.5, rightOut: 2.5 + kick * 0.5, leftLeg: kick * 0.6, rightLeg: -kick * 0.6 }),
        dt,
      );
    this.plants.forEach((plant, i) =>
      plant.rotation.set(Math.sin(this.clock * 1.1 + i) * 0.09, 0, Math.cos(this.clock + i * 2) * 0.09),
    );
    for (const fish of this.fish) {
      fish.a += fish.speed * dt;
      fish.mesh.position.set(Math.cos(fish.a) * fish.r, fish.y, Math.sin(fish.a) * fish.r);
      fish.mesh.rotation.y = -fish.a + Math.sin(this.clock * 9 + fish.r) * 0.2;
    }
    this.film(dt, [this.x, 25, this.z + 18], [this.x, 1, this.z - 2], 5);
  }
}

export const create = (context: Context, selection: Selection) => new Reef(context, selection);
