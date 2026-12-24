import { ConeGeometry, CylinderGeometry, Group, type Mesh, SphereGeometry } from 'three';
import type { Context, Selection } from '../../engine/game';
import { seconds } from '../../engine/i18n';
import { Kit, light, LOUD } from '../../engine/kit';
import { clamp, ease, random, TAU, wrapAngle } from '../../engine/math';
import { type Hand, Play } from '../../engine/play';
import { css, ground } from '../../engine/shapes';

const EGGS = [8, 12, 16];
const FIELD = 46;
const CARRY = 3;

interface Egg {
  mesh: Mesh;
  x: number;
  z: number;
  state: 'free' | 'back' | 'nest' | 'stolen';
}

/** Mother dinosaur gathers her eggs while the volcano throws rocks and the little thieves come for them. */
class Nest extends Play {
  private readonly mother = new Group();
  private readonly legs: Mesh[] = [];
  private readonly tail: Mesh;
  private readonly eggs: Egg[] = [];
  private readonly rocks: { mesh: Mesh; shadow: Mesh; x: number; z: number; time: number }[] = [];
  private readonly thieves: {
    group: Group;
    x: number;
    z: number;
    yaw: number;
    egg: Egg | undefined;
    scared: number;
    wait: number;
  }[] = [];
  private readonly wave: Mesh;
  private readonly smoke: Mesh[] = [];
  private x = 0;
  private z = 0;
  private yaw = 0;
  private vx = 0;
  private vz = 0;
  private phase = 0;
  private stomp = 0;
  private stun = 0;
  private boom = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    const rnd = random(101);
    this.scene.add(
      ground(260, (c) => {
        c.fillStyle = '#d9a566';
        c.fillRect(-130, -130, 260, 260);
        for (let i = 0; i < 420; i++) {
          c.fillStyle = css(rnd.pick([0xc98f52, 0xe4b87c, 0xb87a42, 0xd8783c]));
          c.beginPath();
          c.ellipse(
            rnd.between(-130, 130),
            rnd.between(-130, 130),
            rnd.between(1, 8),
            rnd.between(0.5, 3),
            rnd() * 3,
            0,
            TAU,
          );
          c.fill();
        }
      }),
    );
    const kit = new Kit();
    kit
      .add(new CylinderGeometry(9, 46, 56, 14, 3).translate(24, 26, -104), 0x8a4a2e)
      .add(new CylinderGeometry(8.4, 8.4, 2, 14).translate(24, 54, -104), 0xffa02e);
    for (let i = 0; i < 7; i++)
      kit.add(
        new CylinderGeometry(0.8, 2.2, 32, 6)
          .rotateX(0.7)
          .translate(Math.sin(i * 0.5 - 1.5) * 15 + 24, 36, -84 + Math.abs(i - 3)),
        0xf0602a,
      );
    for (let i = 0; i < 9; i++)
      kit.add(
        new ConeGeometry(rnd.between(16, 28), rnd.between(16, 34), 6).translate(-110 + i * 25, 6, -118 + (i % 3) * 8),
        rnd.pick([0xa8683c, 0xb87a4a, 0x95583a]),
      );
    for (let i = 0; i < 66; i++) {
      const a = (i / 66) * TAU;
      const r = rnd.between(FIELD + 7, FIELD + 26);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (z > 34) continue;
      if (i % 3 === 0) {
        const h = rnd.between(9, 17);
        for (let k = 0; k < 5; k++)
          kit.tube(x + Math.sin(k * 0.4) * 1.4, k * (h / 5), z, 0.6, 0.85, h / 5, 0x8a5230, 7);
        for (let k = 0; k < 8; k++)
          kit.add(
            new SphereGeometry(1, 7, 5)
              .scale(3.6, 0.3, 0.9)
              .translate(3, 0, 0)
              .rotateZ(-0.35)
              .rotateY((k / 8) * TAU)
              .translate(x + 1.3, h, z),
            0x7f8f3a,
          );
      } else if (i % 3 === 1)
        for (let k = 0; k < 7; k++)
          kit.add(
            new ConeGeometry(0.6, 6, 4)
              .translate(0, 3, 0)
              .rotateX(0.5 + (k % 2) * 0.3)
              .rotateY(k * 0.9)
              .translate(x, 0, z),
            0x97a044,
          );
      else kit.add(new SphereGeometry(rnd.between(2, 4.6), 8, 6).scale(1.2, 0.8, 1).translate(x, 0.6, z), 0xa06a44);
    }
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      kit.add(
        new CylinderGeometry(0.45, 0.45, 6, 6)
          .rotateZ(Math.PI / 2)
          .rotateY(0.25 - a - Math.PI / 2)
          .translate(Math.cos(a) * 6, 0.6 + (i % 3) * 0.6, Math.sin(a) * 6),
        rnd.pick([0x7a4426, 0x9a6236]),
      );
    }
    this.scene.add(kit.build());
    for (let i = 0; i < 6; i++) {
      const puff = new Kit().ball(0, 0, 0, 6, 0x6a4a40, 0.9).build();
      this.smoke.push(puff);
      this.scene.add(puff);
    }
    this.tail = this.buildMother();
    for (let i = 0; i < EGGS[level]; i++) {
      const color = [0xfff3d8, 0xf6d9a8, 0xffe9c4][i % 3];
      const egg = new Kit().ball(0, 1.3, 0, 1.1, color, 1.3);
      for (let k = 0; k < 6; k++)
        egg.ball(Math.cos(k * 2.2) * 0.85, 0.8 + k * 0.2, Math.sin(k * 2.2) * 0.85, 0.3, 0xc8402a);
      const mesh = egg.build(LOUD);
      this.eggs.push({ mesh, x: 0, z: 0, state: 'free' });
      this.scene.add(mesh);
    }
    for (let i = 0; i < 4 + level * 2; i++) {
      const mesh = new Kit()
        .add(new SphereGeometry(1.7, 7, 5), 0x5a2a1e)
        .add(new SphereGeometry(1.3, 7, 5).translate(0.4, 0.6, 0.4), 0xff7a2a)
        .build(LOUD);
      const shadow = new Kit()
        .ring(0, 0.15, 0, 2.6, 0.28, 0xb8301a)
        .tube(0, 0.05, 0, 1.4, 1.4, 0.08, 0x5a2a1e)
        .build(LOUD);
      this.rocks.push({ mesh, shadow, x: 0, z: 0, time: 0 });
      this.scene.add(mesh, shadow);
    }
    for (let i = 0; i < 1 + level; i++) this.thieves.push(this.thief());
    this.wave = new Kit().ring(0, 0.4, 0, 1, 0.06, 0xfff3d8).build(LOUD);
    this.scene.add(this.wave);
    light(this.scene, 80, { sun: 0xffe0a8, power: 2.3, sky: 0xffe8c8, ground: 0xb07040, fill: 1.8, detail: 2048 });
    context.stage.begin({
      width: 260,
      sky: { top: 0xd07a3a, low: 0xf4cf94, cloud: 0xb8603a, haze: 380 },
      reveal: false,
      seed: 6,
    });
    this.reset();
  }

  private buildMother() {
    const red = 0xc8482a;
    const cream = 0xffe6b8;
    const kit = new Kit()
      .add(new SphereGeometry(2.7, 18, 12).scale(1, 0.95, 1.5).translate(0, 4.2, 0), red)
      .add(new SphereGeometry(2.3, 16, 10).scale(0.9, 0.8, 1.4).translate(0, 3.5, 0.2), cream);
    kit
      .add(new SphereGeometry(2, 16, 12).scale(1, 0.92, 1.2).translate(0, 5.9, 4.4), red)
      .add(new SphereGeometry(1.2, 12, 9).scale(1, 0.75, 1.1).translate(0, 5.1, 6.4), cream);
    kit.add(new SphereGeometry(3.4, 18, 10).scale(1, 0.95, 0.24).rotateX(-0.45).translate(0, 7.4, 3), 0xe8a03a);
    for (let i = 0; i < 7; i++)
      kit.add(
        new ConeGeometry(0.42, 1.2, 5)
          .rotateZ(-(i - 3) * 0.5)
          .translate(Math.sin((i - 3) * 0.5) * 3.3, 7.4 + Math.cos((i - 3) * 0.5) * 3.2, 2),
        cream,
      );
    for (const s of [-1, 1]) {
      kit
        .ball(s * 1.05, 6.8, 5.4, 0.5, 0xffffff)
        .ball(s * 1.15, 6.85, 5.8, 0.26, 0x24120c)
        .add(new ConeGeometry(0.4, 2.4, 7).rotateX(0.9).translate(s * 1.1, 8, 5.6), cream);
      kit.ball(s * 2.3, 4.6, -1, 0.7, 0x8f2a14).ball(s * 2.2, 5.2, 1, 0.55, 0x8f2a14);
      for (const z of [-2, 2]) {
        const leg = new Kit()
          .tube(0, -2.7, 0, 0.95, 1.05, 3, red, 10)
          .ball(0, -2.6, 0.3, 1.05, cream, 0.45)
          .build(LOUD);
        leg.position.set(s * 1.6, 2.9, z);
        this.legs.push(leg);
        this.mother.add(leg);
      }
    }
    kit.add(new ConeGeometry(0.42, 1.3, 7).rotateX(0.7).translate(0, 6.4, 7), cream);
    const tail = new Kit();
    for (let i = 0; i < 5; i++)
      tail.ball(0, -i * 0.42, -i * 1.15, 1.6 - i * 0.28, red).cone(0, 1.3 - i * 0.62, -i * 1.15, 0.4, 1, 0xe8a03a, 5);
    const mesh = tail.build(LOUD);
    mesh.position.set(0, 4.5, -3.4);
    this.mother.add(kit.build(LOUD), mesh);
    this.scene.add(this.mother);
    return mesh;
  }

  private thief() {
    const kit = new Kit()
      .add(new SphereGeometry(1.1, 12, 9).scale(0.85, 0.9, 1.4).translate(0, 1.4, 0), 0x3a2420)
      .ball(0, 2.1, 1.5, 0.85, 0x3a2420)
      .add(new ConeGeometry(0.4, 1.1, 7).rotateX(Math.PI / 2).translate(0, 1.95, 2.5), 0xd8a878);
    for (const s of [-1, 1])
      kit
        .ball(s * 0.4, 2.5, 2, 0.26, 0xffffff)
        .ball(s * 0.4, 2.5, 2.2, 0.13, 0x18100c)
        .ball(s * 0.6, 2.9, 1.2, 0.4, 0xd8a878)
        .tube(s * 0.5, 0, 0.5, 0.2, 0.2, 0.9, 0xd8a878, 6)
        .tube(s * 0.5, 0, -0.7, 0.2, 0.2, 0.9, 0xd8a878, 6);
    for (let i = 0; i < 4; i++)
      kit.ball(0, 1.6 + i * 0.35, -1.6 - i * 0.5, 0.4 - i * 0.05, i % 2 ? 0xd8a878 : 0x3a2420);
    const group = new Group();
    group.add(kit.build(LOUD));
    this.scene.add(group);
    return { group, x: 0, z: 0, yaw: 0, egg: undefined, scared: 0, wait: 0 };
  }

  protected begin() {
    this.x = this.vx = this.vz = this.phase = this.stomp = this.stun = this.boom = 0;
    this.z = 11;
    this.yaw = 0;
    this.eggs.forEach((egg) => {
      egg.state = 'free';
      const a = Math.random() * TAU;
      const r = 17 + Math.random() * (FIELD - 20);
      egg.x = Math.cos(a) * r;
      egg.z = Math.sin(a) * r * 0.85;
    });
    this.rocks.forEach((rock, i) => (rock.time = -3 - i * 1.3));
    this.thieves.forEach((thief, i) =>
      Object.assign(thief, { x: 60, z: -30, egg: undefined, scared: 0, wait: 8 + i * 4 }),
    );
  }

  private count(state: Egg['state']) {
    return this.eggs.filter((egg) => egg.state === state).length;
  }
  hud() {
    return [
      `${this.label('Nest', 'Nido')} ${this.count('nest')}/${this.eggs.length}`,
      `${this.label('On her back', 'En el lomo')} ${this.count('back')}/${CARRY}`,
      seconds(this.clock),
    ];
  }

  protected pilot(): Hand {
    const back = this.count('back');
    const free = this.eggs
      .filter((e) => e.state === 'free' || e.state === 'stolen')
      .sort((a, b) => Math.hypot(a.x - this.x, a.z - this.z) - Math.hypot(b.x - this.x, b.z - this.z));
    const goal = back === CARRY || !free.length ? { x: 0, z: 0 } : free[0];
    let x = goal.x - this.x;
    let z = goal.z - this.z;
    const d = Math.hypot(x, z) || 1;
    x /= d;
    z /= d;
    for (const rock of this.rocks) {
      const rd = Math.hypot(rock.x - this.x, rock.z - this.z);
      if (rock.time > 0 && rd < 7) {
        x += ((this.x - rock.x) / (rd || 1)) * 1.3;
        z += ((this.z - rock.z) / (rd || 1)) * 1.3;
      }
    }
    const k = Math.max(1, Math.hypot(x, z));
    const press = this.thieves.some((t) => t.scared <= 0 && Math.hypot(t.x - this.x, t.z - this.z) < 12);
    return { x: x / k, y: -z / k, press, hold: false };
  }

  protected step(dt: number) {
    const { x, y, press } = this.hand;
    this.stun -= dt;
    this.stomp = Math.max(0, this.stomp - dt);
    if (press && this.stomp === 0 && this.stun <= 0) {
      this.stomp = 0.7;
      this.shake = 0.8;
      this.tone(80, 0.4, 0.28, 'sine', 34);
      this.noise(0.25, 0.12, 260);
      this.rumble(260, 0.9);
      for (const t of this.thieves) if (Math.hypot(t.x - this.x, t.z - this.z) < 16) this.scare(t);
    }
    const free = this.stun <= 0;
    const speed = free ? 17 - this.count('back') * 1.3 : 0;
    const size = Math.max(1, Math.hypot(x, y));
    this.vx += ((x / size) * speed - this.vx) * ease(5, dt);
    this.vz += ((-y / size) * speed - this.vz) * ease(5, dt);
    this.x = clamp(this.x + this.vx * dt, -FIELD, FIELD);
    this.z = clamp(this.z + this.vz * dt, -FIELD, FIELD * 0.85);
    this.gather();
    for (const rock of this.rocks) this.rain(rock, dt);
    for (const t of this.thieves) this.steal(t, dt);
    this.pose(dt);
  }

  private gather() {
    if (this.outcome) return;
    let back = this.count('back');
    for (const egg of this.eggs) {
      if (egg.state === 'free' && back < CARRY && this.stun <= 0 && Math.hypot(egg.x - this.x, egg.z - this.z) < 4) {
        egg.state = 'back';
        back++;
        this.ding(back);
      }
    }
    if (back && Math.hypot(this.x, this.z) < 8.5) {
      for (const egg of this.eggs) if (egg.state === 'back') egg.state = 'nest';
      this.chord([392, 523, 659]);
      this.say({ en: 'Home!', es: '¡Al nido!' }, 0.6);
      if (this.count('nest') === this.eggs.length)
        this.finish(true, { en: 'They are hatching!', es: '¡Están naciendo!' }, this.clock, 2.6);
    }
  }

  private rain(rock: { mesh: Mesh; shadow: Mesh; x: number; z: number; time: number }, dt: number) {
    if (this.outcome) rock.time = Math.min(rock.time, -1);
    const was = rock.time;
    rock.time += dt;
    if (was <= 0 && rock.time > 0) {
      const near = Math.random() < 0.45;
      rock.x = clamp(near ? this.x + this.vx * 1.2 : (Math.random() * 2 - 1) * FIELD, -FIELD, FIELD);
      rock.z = clamp(near ? this.z + this.vz * 1.2 : (Math.random() * 2 - 1) * FIELD * 0.8, -FIELD, FIELD * 0.8);
      if (Math.hypot(rock.x, rock.z) < 11) rock.x += 16;
      this.boom = 0.5;
    }
    const fall = rock.time / 1.7;
    const on = rock.time > 0 && fall < 1;
    rock.shadow.visible = rock.time > 0 && fall < 1.25;
    rock.mesh.visible = on;
    rock.shadow.position.set(rock.x, 0, rock.z);
    rock.shadow.scale.setScalar(0.4 + Math.min(1, fall) * 0.8);
    rock.mesh.position.set(rock.x, 1 + (1 - fall) * 60, rock.z);
    rock.mesh.rotation.x += dt * 5;
    if (rock.time > 0 && was / 1.7 < 1 && fall >= 1) {
      this.noise(0.25, 0.1, 380);
      if (Math.hypot(rock.x - this.x, rock.z - this.z) < 4.2) this.ouch();
    }
    if (fall > 1.25) rock.time = -1.5 - Math.random() * (5 - this.level);
  }

  private ouch() {
    this.stun = 0.9;
    this.shake = 1;
    this.tone(260, 0.3, 0.18, 'square', 110);
    this.rumble(260, 0.8);
    this.say({ en: 'Ouch!', es: '¡Ay!' }, 0.6);
    this.eggs
      .filter((egg) => egg.state === 'back')
      .forEach((egg, i) => {
        egg.state = 'free';
        egg.x = clamp(this.x + Math.cos(i * 2.1 + this.clock) * 7, -FIELD, FIELD);
        egg.z = clamp(this.z + Math.sin(i * 2.1 + this.clock) * 7, -FIELD, FIELD * 0.8);
      });
  }

  private scare(t: { scared: number; egg: Egg | undefined; x: number; z: number }) {
    t.scared = 3.5;
    if (t.egg) {
      t.egg.state = 'free';
      t.egg.x = clamp(t.x, -FIELD + 3, FIELD - 3);
      t.egg.z = clamp(t.z, -FIELD + 3, FIELD * 0.8);
      t.egg = undefined;
    }
    this.tone(900, 0.2, 0.1, 'square', 1500);
  }

  /** The thieves take eggs from the nest, or loose ones, and run away until a stomp frightens them. */
  private steal(
    t: { group: Group; x: number; z: number; yaw: number; egg: Egg | undefined; scared: number; wait: number },
    dt: number,
  ) {
    t.wait -= dt;
    t.scared -= dt;
    let goal = { x: 58, z: -34 };
    if (t.scared <= 0 && !t.egg && t.wait < 0 && !this.outcome) {
      const eggs = this.eggs.filter((e) => e.state === 'free' || e.state === 'nest');
      const prize = eggs.sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0];
      if (prize) {
        goal = prize;
        if (Math.hypot(prize.x - t.x, prize.z - t.z) < 2) {
          prize.state = 'stolen';
          t.egg = prize;
          this.say({ en: 'Thief!', es: '¡Ladrón!' }, 0.7);
          this.tone(700, 0.2, 0.1, 'square', 500);
        }
      }
    }
    const speed = t.scared > 0 ? 24 : t.egg ? 7.5 : 11;
    const d = Math.hypot(goal.x - t.x, goal.z - t.z);
    if (d > 1.5) {
      t.yaw += wrapAngle(Math.atan2(goal.x - t.x, goal.z - t.z) - t.yaw) * ease(8, dt);
      t.x += Math.sin(t.yaw) * speed * dt;
      t.z += Math.cos(t.yaw) * speed * dt;
    } else if (t.egg) {
      // it gets tired of waiting at its burrow and leaves the egg there
      this.scare(t);
      t.wait = 6;
    } else if (t.wait < 0) t.wait = 3 + Math.random() * 5;
    if (t.egg) [t.egg.x, t.egg.z] = [t.x, t.z];
    t.group.position.set(t.x, Math.abs(Math.sin(this.clock * 14)) * (d > 1.5 ? 0.6 : 0), t.z);
    t.group.rotation.y = t.yaw;
  }

  private pose(dt: number) {
    const speed = Math.hypot(this.vx, this.vz);
    this.phase += speed * dt * 0.42;
    if (speed > 1) this.yaw += wrapAngle(Math.atan2(this.vx, this.vz) - this.yaw) * ease(7, dt);
    const lift = this.stomp > 0.45 ? Math.sin(((0.7 - this.stomp) / 0.25) * Math.PI) * 2.4 : 0;
    const go = Math.min(1, speed / 12);
    this.mother.position.set(this.x, lift + Math.abs(Math.sin(this.phase)) * go * 0.5, this.z);
    this.mother.rotation.set(
      this.stun > 0 ? Math.sin(this.clock * 30) * 0.06 : -lift * 0.08,
      this.yaw + (this.outcome?.won ? Math.sin(this.ending * 5) * 0.5 : 0),
      Math.sin(this.phase) * go * 0.05,
    );
    this.legs.forEach((leg, i) => (leg.rotation.x = Math.sin(this.phase + (i % 3 ? Math.PI : 0)) * go * 0.6));
    this.tail.rotation.y = Math.sin(this.clock * 3) * 0.3;
    let back = 0;
    let nest = 0;
    for (const egg of this.eggs) {
      if (egg.state === 'back') {
        const a = -1.9 + back * 1.7;
        egg.mesh.position.set(this.x + Math.sin(this.yaw) * a, 6.2 + lift, this.z + Math.cos(this.yaw) * a);
        back++;
      } else if (egg.state === 'nest') {
        const a = nest * 2.4;
        const r = Math.sqrt(nest) * 1.25;
        egg.x = Math.cos(a) * r;
        egg.z = Math.sin(a) * r;
        egg.mesh.position.set(egg.x, 0.6 + (this.outcome?.won ? Math.abs(Math.sin(this.ending * 9 + nest)) : 0), egg.z);
        nest++;
      } else egg.mesh.position.set(egg.x, egg.state === 'stolen' ? 2.6 : 0, egg.z);
      egg.mesh.rotation.z = Math.sin(this.clock * 4 + egg.x) * 0.1;
    }
    this.wave.visible = this.stomp > 0.05 && this.stomp < 0.45;
    this.wave.position.set(this.x, 0, this.z);
    this.wave.scale.set(2 + (0.45 - this.stomp) * 36, 1, 2 + (0.45 - this.stomp) * 36);
    this.boom = Math.max(0, this.boom - dt);
    this.smoke.forEach((puff, i) => {
      const t = (this.clock * 0.16 + i / 6) % 1;
      puff.position.set(24 + t * 26, 58 + t * 40, -104);
      puff.scale.setScalar(0.5 + t * 1.9 + this.boom);
    });
    this.film(dt, [this.x * 0.75, 24, this.z * 0.75 + 29], [this.x * 0.78, 3, this.z * 0.75 - 7], 4);
  }
}

export const create = (context: Context, selection: Selection) => new Nest(context, selection);
