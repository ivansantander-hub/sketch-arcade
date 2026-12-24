import { ConeGeometry, Group, type Mesh, SphereGeometry } from 'three';
import { Buddy, pose } from '../../engine/buddy';
import type { Context, Selection } from '../../engine/game';
import { integer } from '../../engine/i18n';
import { Kit, light, LOUD } from '../../engine/kit';
import { clamp, ease, random } from '../../engine/math';
import { type Hand, Play } from '../../engine/play';
import { ground, plate } from '../../engine/shapes';

const TIME = 75;
const GOAL = [20, 26, 32];
const WIDE = 27;
const TOP = 31;
const UMBRELLAS = [0xffd23f, 0xff5da8, 0x36c5e0, 0x7be05a, 0xffffff];

interface Kitten {
  group: Group;
  x: number;
  y: number;
  sway: number;
  speed: number;
  state: 'off' | 'fall' | 'saved';
  age: number;
}

/** Kittens rain over the city with little umbrellas: catch them in the air before they get wet. */
class Rescue extends Play {
  private readonly hero = new Buddy({
    skin: 0x8a5232,
    shirt: 0xe6232e,
    trousers: 0x2447c8,
    ears: 'puffs',
    extra: 0x24161a,
    hat: 'mask',
    hatColor: 0xffd23f,
    cape: 0xffd23f,
  });
  private readonly kittens: Kitten[] = [];
  private readonly clouds: { group: Group; bolt: Mesh; x: number; y: number; dir: number; charge: number }[] = [];
  private x = 0;
  private y = 0;
  private vx = 0;
  private vy = 0;
  private left = TIME;
  private saved = 0;
  private combo = 0;
  private next = 0;
  private boost = 1;
  private stun = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    const rnd = random(52);
    this.scene.add(
      ground(260, (c) => {
        c.fillStyle = '#5a5f8a';
        c.fillRect(-130, -130, 260, 260);
        c.fillStyle = '#ffd98a';
        c.fillRect(-130, 7, 260, 7);
        c.fillStyle = '#ffffff';
        for (let x = -130; x < 130; x += 9) c.fillRect(x, 0, 5, 0.7);
      }),
    );
    const kit = new Kit();
    // pale walls, so that the hero and the kittens stand out
    const walls = [0xffd9c4, 0xfbe6b4, 0xbfe6e2, 0xf4cade, 0xccd8f8, 0xe8efc0];
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 13; i++) {
        const w = rnd.between(9, 13);
        const x = -72 + i * 12 + (row % 2) * 5;
        const h = rnd.between(15, 24) + row * 13;
        const z = -15 - row * 15;
        const color = walls[(i * 3 + row) % 6];
        kit.box(x, 0, z, w, h, 10, color).box(x, h, z, w + 1, 1, 11, 0xfff4d8);
        for (let fy = 3; fy < h - 3; fy += 4.6)
          for (const s of [-0.28, 0, 0.28])
            kit.box(x + s * w, fy, z + 5.05, 1.7, 2.6, 0.3, rnd() > 0.45 ? 0xffffff : 0x9fb0dc);
        if (rnd() > 0.55)
          kit.tube(x + 1.5, h + 1, z, 1.9, 1.9, 3.6, 0xa8643c, 10).cone(x + 1.5, h + 4.6, z, 2.3, 1.8, 0x7a4430, 10);
        else kit.tube(x - 2, h, z, 0.12, 0.12, 6, 0x2f3f7a, 5);
      }
    }
    // the firefighters' nets, for the ones that get away
    for (const x of [-18, 0, 18]) {
      kit.ring(x, 2.4, 3, 5, 0.4, 0xe6232e).tube(x, 2.2, 3, 4.8, 4.8, 0.2, 0xffffff, 24);
      for (const s of [-1, 1])
        for (const d of [-1, 1]) kit.tube(x + s * 3.4, 0, 3 + d * 3.4, 0.2, 0.2, 2.4, 0x2f3f7a, 6);
    }
    this.scene.add(kit.build());
    for (let i = 0; i < 14; i++) this.kittens.push(this.kitten(i));
    for (let i = 0; i < 1 + level; i++) {
      const cloud = new Kit();
      for (let k = 0; k < 6; k++)
        cloud.ball(-3.4 + k * 1.4, Math.sin(k * 1.9) * 0.6, 0, 1.9 - Math.abs(k - 2.5) * 0.2, 0x5a4f8f, 0.9);
      for (const s of [-1, 1])
        cloud
          .ball(s * 0.9, 0.2, 1.75, 0.42, 0xffffff)
          .ball(s * 0.8, 0.2, 2.1, 0.2, 0x17152b)
          .box(s * 1, 0.8, 1.9, 1.1, 0.24, 0.3, 0x17152b, 0, s * 0.4);
      const group = new Group();
      const bolt = new Kit()
        .add(
          plate(
            [
              [0.4, 3],
              [-1.2, -0.4],
              [0, -0.2],
              [-0.6, -3.6],
              [1.4, 0.4],
              [0.2, 0.3],
              [1.3, 3],
            ],
            1.1,
            0.5,
          ),
          0xffe92e,
        )
        .build(LOUD);
      bolt.position.y = -4.6;
      group.add(cloud.build(LOUD), bolt);
      this.clouds.push({ group, bolt, x: 0, y: 0, dir: 1, charge: 0 });
      this.scene.add(group);
    }
    this.hero.group.scale.setScalar(1.75);
    this.scene.add(this.hero.group);
    light(this.scene, 70, { sun: 0xfff4d8, power: 2.7, sky: 0xe0ecff, ground: 0x8a7ab8, fill: 1.5, detail: 2048 });
    context.stage.begin({
      width: 260,
      sky: { top: 0x2f8ff0, low: 0xffe08a, cloud: 0xffffff, haze: 420 },
      reveal: false,
      seed: 8,
    });
    this.reset();
  }

  private kitten(i: number): Kitten {
    const coat = [0xffa04a, 0x8a8fa8, 0xfff0dc, 0x4a3f55][i % 4];
    const kit = new Kit()
      .ball(0, 0, 0, 1, coat, 0.95)
      .ball(0, 1.4, 0.2, 1.05, coat)
      .ball(0, 1.2, 1.1, 0.34, 0xffffff, 0.7);
    for (const s of [-1, 1]) {
      kit
        .ball(s * 0.4, 1.6, 1, 0.27, 0xffffff)
        .ball(s * 0.4, 1.6, 1.2, 0.15, 0x17152b)
        .add(new ConeGeometry(0.36, 0.8, 4).rotateZ(-s * 0.3).translate(s * 0.62, 2.4, 0.1), coat);
      kit.ball(s * 0.6, -0.7, 0.6, 0.35, 0xffffff);
    }
    const color = UMBRELLAS[i % 5];
    kit
      .tube(0.9, 0.4, 0, 0.09, 0.09, 4.4, 0x7a4430, 6)
      .add(new SphereGeometry(2.3, 8, 5, 0, 7, 0, 1.4).scale(1, 0.72, 1).translate(0.9, 3.4, 0), color)
      .cone(0.9, 4.9, 0, 0.15, 0.7, 0xffffff, 6);
    const group = new Group();
    group.add(kit.build(LOUD));
    this.scene.add(group);
    return { group, x: 0, y: -99, sway: i, speed: 0, state: 'off', age: 0 };
  }

  protected begin() {
    this.x = this.vx = this.vy = this.saved = this.combo = this.next = this.stun = 0;
    this.y = 16;
    this.boost = 1;
    this.left = TIME;
    for (const kitten of this.kittens) kitten.state = 'off';
    this.clouds.forEach((cloud, i) =>
      Object.assign(cloud, { x: i % 2 ? 22 : -22, y: 20 + i * 5, dir: i % 2 ? -1 : 1, charge: -2 }),
    );
  }

  hud() {
    return [
      `${this.label('Kittens', 'Gatitos')} ${this.saved}/${GOAL[this.level]}`,
      `×${1 + Math.floor(this.combo / 5)}`,
      integer(this.points),
      `${Math.ceil(this.left)} s`,
    ];
  }

  protected pilot(): Hand {
    let goal: Kitten | undefined;
    let best = Infinity;
    for (const kitten of this.kittens) {
      if (kitten.state !== 'fall') continue;
      const time = (kitten.y - 5) / kitten.speed;
      const d = Math.hypot(kitten.x - this.x, kitten.y - this.y);
      if (d / 22 > time) continue;
      const v = d + time * 3;
      if (v < best) [goal, best] = [kitten, v];
    }
    let x = goal ? goal.x - this.x : -this.x;
    let y = goal ? goal.y - 1 - this.y : 14 - this.y;
    const size = Math.max(2, Math.hypot(x, y));
    x /= size;
    y /= size;
    for (const cloud of this.clouds) {
      const dx = this.x - cloud.x;
      const under = this.y < cloud.y + 3 && this.y > cloud.y - 10;
      if (under && Math.abs(dx) < 6) x += (dx < 0 ? -1 : 1) * 1.1;
    }
    return { x: clamp(x, -1, 1), y: clamp(y, -1, 1), press: false, hold: best > 24 };
  }

  protected step(dt: number) {
    const { x, y, hold } = this.hand;
    this.stun -= dt;
    const fast = hold && this.boost > 0.05 && this.stun <= 0;
    this.boost = clamp(this.boost + (fast ? -0.7 : 0.35) * dt, 0, 1);
    const speed = this.stun > 0 ? 4 : fast ? 38 : 23;
    const size = Math.max(1, Math.hypot(x, y));
    this.vx += ((x / size) * speed - this.vx) * ease(6, dt);
    this.vy += ((y / size) * speed - this.vy) * ease(6, dt);
    this.x = clamp(this.x + this.vx * dt, -WIDE, WIDE);
    this.y = clamp(this.y + this.vy * dt, 4, TOP);
    if (!this.outcome) {
      this.left -= dt;
      this.next -= dt;
      if (this.next < 0) this.drop();
      if (this.left <= 0) {
        const won = this.saved >= GOAL[this.level];
        this.finish(
          won,
          won
            ? { en: 'Hero of the city!', es: '¡Superhéroe de la ciudad!' }
            : { en: `${this.saved} kittens saved`, es: `${this.saved} gatitos a salvo` },
          this.points,
        );
      }
    }
    for (const kitten of this.kittens) this.fall(kitten, dt);
    for (const cloud of this.clouds) this.storm(cloud, dt);
    this.pose(dt, fast);
  }

  private drop() {
    const kitten = this.kittens.find((k) => k.state === 'off');
    this.next = Math.max(0.75, 2.1 - this.level * 0.3 - (1 - this.left / TIME) * 0.6);
    if (!kitten) return;
    kitten.state = 'fall';
    kitten.x = (Math.random() * 2 - 1) * (WIDE - 4);
    kitten.y = TOP + 8;
    kitten.speed = 4.6 + this.level * 0.9 + Math.random() * 2;
    kitten.age = 0;
  }

  private fall(kitten: Kitten, dt: number) {
    const { group } = kitten;
    group.visible = kitten.state !== 'off';
    kitten.age += dt;
    if (kitten.state === 'fall') {
      kitten.y -= kitten.speed * dt;
      kitten.x += Math.sin(kitten.age * 1.6 + kitten.sway) * dt * 3;
      group.rotation.z = Math.sin(kitten.age * 1.6 + kitten.sway) * 0.22;
      if (Math.hypot(kitten.x - this.x, kitten.y + 1 - this.y) < 5 && this.stun <= 0 && !this.outcome) {
        kitten.state = 'saved';
        kitten.age = 0;
        this.combo++;
        this.saved++;
        this.points += 10 * (1 + Math.floor(this.combo / 5));
        this.ding(this.combo);
        if (this.combo % 5 === 0) this.say({ en: 'SUPER!', es: '¡SÚPER!' }, 0.7);
      } else if (kitten.y < 3.4) {
        // the net catches it: nobody gets hurt, but the streak ends
        kitten.state = 'saved';
        kitten.age = 0.35;
        this.combo = 0;
        this.tone(220, 0.25, 0.12, 'sine', 420);
      }
    } else if (kitten.state === 'saved') {
      kitten.y += dt * 26;
      group.rotation.z += dt * 9;
      if (kitten.age > 0.9) kitten.state = 'off';
    }
    const s = kitten.state === 'saved' ? Math.max(0.01, 1 - kitten.age) : 1;
    group.scale.setScalar(s * 1.5);
    group.position.set(kitten.x, kitten.y, 1.5);
  }

  private storm(cloud: { group: Group; bolt: Mesh; x: number; y: number; dir: number; charge: number }, dt: number) {
    cloud.x += cloud.dir * (5 + this.level * 1.5) * dt;
    if (Math.abs(cloud.x) > WIDE + 4) cloud.dir = -Math.sign(cloud.x);
    cloud.charge += dt;
    const on = cloud.charge > 2.4;
    if (cloud.charge > 3.1) cloud.charge = 0;
    cloud.bolt.visible = on;
    cloud.group.position.set(cloud.x, cloud.y + Math.sin(this.clock + cloud.y) * 0.8, 1.5);
    cloud.group.scale.setScalar(1 + (cloud.charge > 1.7 && !on ? Math.sin(this.clock * 40) * 0.05 : 0));
    if (!on || this.stun > -1.5 || this.outcome) return;
    if (Math.abs(this.x - cloud.x) > 2.7 || this.y > cloud.y + 1 || this.y < cloud.y - 9.5) return;
    this.stun = 1;
    this.combo = 0;
    this.shake = 1;
    this.say({ en: 'Zap!', es: '¡Zas!' }, 0.6);
    this.noise(0.35, 0.18, 3000);
    this.rumble(300, 0.9);
  }

  private pose(dt: number, fast: boolean) {
    const { group } = this.hero;
    group.position.set(this.x, this.y - 3.6, 2);
    group.rotation.order = 'YXZ';
    const lean = clamp(this.vx / 26, -1.2, 1.2);
    group.rotation.set(0, lean * 1.1, 0);
    if (this.outcome?.won)
      this.hero.take(pose({ leftOut: 2.8, rightOut: 0.9, rightFront: 0.4, turn: this.ending * 5 }), dt);
    else if (this.stun > 0)
      this.hero.take(pose({ leftOut: 1.6, rightOut: 1.6, apart: 0.7, lean: Math.sin(this.clock * 60) * 0.1 }), dt);
    else
      this.hero.take(
        pose({
          leftOut: 0.3,
          leftFront: fast ? 3 : 2.6,
          rightOut: 0.7,
          rightFront: Math.abs(lean) > 0.4 ? 2.4 : 0.2,
          bend: Math.abs(lean) * 1.05,
          leftLeg: -0.3 - Math.abs(lean) * 0.2,
          rightLeg: 0.5 - Math.abs(lean) * 0.7,
          y: Math.sin(this.clock * 3) * 0.2,
        }),
        dt,
        10,
      );
    this.film(dt, [this.x * 0.22, 18 + (this.y - 16) * 0.2, 38], [this.x * 0.22, 17 + (this.y - 16) * 0.16, 0], 4);
  }
}

export const create = (context: Context, selection: Selection) => new Rescue(context, selection);
