import { ConeGeometry, CylinderGeometry, Group, type Mesh, SphereGeometry, TorusGeometry } from 'three';
import type { Context, Selection } from '../../engine/game';
import { integer } from '../../engine/i18n';
import { Kit, light, LOUD } from '../../engine/kit';
import { ease, lerp, random, TAU } from '../../engine/math';
import { type Flick, type Hand, Play, STILL } from '../../engine/play';
import { css, ground, plate } from '../../engine/shapes';

const TIME = 70;
const GOAL = [24, 32, 40];
const WHERE: readonly Flick[] = ['left', 'up', 'right'];

/** Each food is a small still life. */
const FOODS: readonly ((k: Kit) => void)[] = [
  (k) =>
    k
      .add(
        plate(
          [
            [0, -1.5],
            [1.2, 1.1],
            [-1.2, 1.1],
          ],
          1,
          0.35,
        ),
        0xffc83c,
      )
      .box(0, 1, 0, 2.6, 0.5, 0.6, 0xc8743a)
      .ball(-0.35, 0.5, 0.2, 0.28, 0xe0402c)
      .ball(0.4, 0.3, 0.2, 0.28, 0xe0402c)
      .ball(0, -0.5, 0.2, 0.25, 0xe0402c),
  (k) =>
    k
      .add(new TorusGeometry(0.85, 0.5, 10, 24), 0xff7fb4)
      .ball(0.7, 0.7, 0.42, 0.13, 0xffffff)
      .ball(-0.8, 0.4, 0.45, 0.13, 0xffe45c)
      .ball(0.1, -0.95, 0.45, 0.13, 0x5cc8f0)
      .ball(-0.3, 0.95, 0.45, 0.13, 0x5cc8f0),
  (k) =>
    k
      .tube(0, -1.3, 0, 0.34, 0.5, 1.5, 0x9ccf5a, 9)
      .ball(0, 0.7, 0, 0.9, 0x3f9a4a)
      .ball(-0.75, 0.3, 0, 0.62, 0x4fae52)
      .ball(0.75, 0.3, 0, 0.62, 0x4fae52),
  (k) =>
    k
      .add(
        new SphereGeometry(1.35, 18, 10, 0, TAU, 0, Math.PI / 2)
          .rotateX(Math.PI)
          .scale(1, 1, 0.35)
          .translate(0, 0.6, 0),
        0x3f9a4a,
      )
      .add(
        new SphereGeometry(1.15, 18, 10, 0, TAU, 0, Math.PI / 2)
          .rotateX(Math.PI)
          .scale(1, 1, 0.42)
          .translate(0, 0.64, 0),
        0xf0484a,
      )
      .ball(-0.4, 0.2, 0.42, 0.1, 0x2a1a1a)
      .ball(0.4, 0.2, 0.42, 0.1, 0x2a1a1a)
      .ball(0, -0.2, 0.42, 0.1, 0x2a1a1a),
  (k) =>
    k
      .add(new SphereGeometry(0.95, 14, 10).scale(1.3, 0.75, 0.5), 0x4f9fe0)
      .add(
        new ConeGeometry(0.7, 1, 4)
          .scale(1, 1, 0.3)
          .rotateZ(-Math.PI / 2)
          .translate(-1.45, 0, 0),
        0x3f7fc8,
      )
      .ball(0.7, 0.18, 0.4, 0.2, 0xffffff)
      .ball(0.74, 0.18, 0.55, 0.1, 0x1d1722),
  (k) =>
    k
      .add(new TorusGeometry(1.2, 0.36, 9, 18, 2.2).rotateZ(3.6).translate(0, 0.8, 0), 0xffdf3c)
      .ball(1.1, 0.35, 0, 0.18, 0x7a5a2c),
];

interface Beast {
  group: Group;
  jaw: Mesh;
  bubble: Group;
  wants: number;
  bites: number;
  chew: number;
  cross: number;
}

/** Three hungry beasts, one table: throw each dish to whoever is dreaming of it. */
class Dinner extends Play {
  private readonly beasts: Beast[] = [];
  private readonly dishes: { mesh: Mesh; food: number }[] = [];
  private readonly belt: { mesh: Mesh; food: number }[] = [];
  private flying: { mesh: Mesh; to: number; t: number; right: boolean } | undefined;
  private left = TIME;
  private fed = 0;
  private streak = 0;
  private slide = 0;
  private think = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    const rnd = random(29);
    this.scene.add(
      ground(200, (c) => {
        c.fillStyle = '#86b86a';
        c.fillRect(-100, -100, 200, 200);
        for (let i = 0; i < 800; i++) {
          c.fillStyle = css(rnd.pick([0x9ccf72, 0x6fa45a, 0xf2e27a, 0xc8e08a]));
          c.beginPath();
          c.ellipse(rnd.between(-100, 100), rnd.between(-100, 100), rnd.between(1, 4), rnd.between(0.4, 1), 0, 0, TAU);
          c.fill();
        }
      }),
    );
    const kit = new Kit();
    // a picnic on a sunny island of the river
    kit.box(0, 0, -44, 220, 0.4, 26, 0x7ab8e0);
    for (let i = 0; i < 6; i++)
      kit.place(-60 + i * 25, 1, -44 - (i % 2) * 6, 0.3, 1, (k) =>
        k
          .box(0, 0, 0, 6, 1, 2, 0xffffff)
          .add(new ConeGeometry(2.6, 7, 3).scale(1, 1, 0.1).translate(0, 4.8, 0), i % 2 ? 0xffffff : 0xf2b84a),
      );
    for (let i = 0; i < 26; i++) {
      const x = -85 + i * 7;
      const z = i % 2 ? -62 : -30 + Math.abs(x) * -0.05;
      if (i % 2 === 0 && Math.abs(x) < 26) continue;
      kit
        .tube(x, 0, z, 0.9, 1.3, 9, 0x8a5f86, 8)
        .ball(x, 13, z, rnd.between(4.6, 7), rnd.pick([0x4f9a5a, 0x7fb85a, 0x3f8a7a]), 1.1)
        .ball(x + 3, 10, z + 2, 3.6, 0x9ccf72);
    }
    for (const x of [-25, 25])
      kit
        .tube(x, 0, -8, 0.3, 0.3, 14, 0xffffff, 8)
        .add(new SphereGeometry(8, 12, 6, 0, TAU, 0, 1.3).scale(1, 0.55, 1).translate(x, 11, -8), 0xf0705a);
    kit.box(0, 3.4, 9, 44, 0.8, 6.4, 0xffffff);
    for (let i = 0; i < 22; i++)
      for (let j = 0; j < 3; j++) if ((i + j) % 2) kit.box(-21 + i * 2, 4.18, 7 + j * 2.1, 2, 0.06, 2.1, 0xf0705a);
    for (const x of [-20, 20]) kit.box(x, 0, 9, 1, 3.4, 5, 0x9a6a3c);
    for (let i = 0; i < 40; i++)
      kit
        .tube(rnd.between(-46, 46), 0, rnd.between(-26, 2), 0.1, 0.1, 1, 0x4f9a5a, 4)
        .ball(
          rnd.between(-46, 46),
          1.2,
          rnd.between(-26, 2),
          0.6,
          rnd.pick([0xff8fb0, 0xffffff, 0xffd25f, 0xa88ae0]),
          0.6,
        );
    this.scene.add(kit.build());
    [0x8a6ae0, 0xf28a3c, 0x3fb0a0].forEach((color, i) => this.beasts.push(this.beast(color, i)));
    for (let i = 0; i < 24; i++) {
      const food = i % FOODS.length;
      const dish = new Kit();
      FOODS[food](dish);
      const mesh = dish.build(LOUD);
      this.dishes.push({ mesh, food });
      this.scene.add(mesh);
    }
    light(this.scene, 60, { sun: 0xfff0c0, power: 2.4, sky: 0xe8f0ff, ground: 0x9ab87a, fill: 1.9, detail: 2048 });
    context.stage.begin({
      width: 200,
      sky: { top: 0x6fa8e0, low: 0xffe4b8, cloud: 0xfff8ec, haze: 260 },
      reveal: false,
      seed: 7,
    });
    this.reset();
  }

  private beast(color: number, i: number): Beast {
    const kit = new Kit();
    const pale = 0xfff0d0;
    const belly = new SphereGeometry(4.4, 20, 14);
    if (i === 0) kit.add(belly.scale(1, 1.15, 0.9).translate(0, 5, 0), color);
    else if (i === 1)
      kit.add(new CylinderGeometry(3.4, 4.6, 9, 18).translate(0, 4.5, 0), color).ball(0, 9, 0, 3.4, color, 0.8);
    else kit.add(belly.scale(1.25, 0.88, 0.95).translate(0, 4, 0), color);
    const top = [9.4, 11, 7.6][i];
    // one, two or three eyes
    const eyes = [[0], [-1.4, 1.4], [-2.2, 0, 2.2]][i];
    for (const x of eyes)
      kit
        .ball(x, top - 1.6, 3, i === 0 ? 1.7 : 1.05, 0xffffff)
        .ball(x, top - 1.5, i === 0 ? 4.5 : 3.9, i === 0 ? 0.75 : 0.45, 0x2a1a3a);
    for (const s of [-1, 1]) {
      if (i === 0) kit.add(new ConeGeometry(0.6, 2, 8).rotateZ(-s * 0.4).translate(s * 2.3, 10.4, 0), pale);
      if (i === 1) kit.tube(s * 1.6, 11, 0, 0.16, 0.16, 2, color, 6).ball(s * 1.6, 13.4, 0, 0.6, 0xffe45c);
      if (i === 2)
        kit.add(
          new SphereGeometry(1.4, 12, 8)
            .scale(0.5, 1.6, 0.9)
            .rotateZ(-s * 0.9)
            .translate(s * 5, 7.4, 0),
          color,
        );
      kit.ball(s * 4.4, 3.4, 1.8, 1.1, color).ball(s * 2, 0.5, 1.8, 1.4, color, 0.6);
      kit.ball(s * 2.9, top - 4.6, 3, 0.7, 0xff9ab0, 0.6);
    }
    kit.add(new SphereGeometry(2.5, 18, 10).scale(1, 0.62, 0.5).translate(0, top - 4.9, 3.2), 0x5a1f3a);
    for (let k = -1; k <= 1; k++)
      kit.add(new ConeGeometry(0.4, 0.9, 5).rotateX(Math.PI).translate(k * 1.2, top - 3.8, 4.1), 0xffffff);
    for (let k = 0; k < 5; k++)
      kit.ball(Math.sin(k * 2.2) * 2.6, 2 + k * 0.5, 3.4 - Math.abs(Math.sin(k * 2.2)), 0.42, pale, 0.8);
    const group = new Group();
    group.add(kit.build(LOUD));
    const jaw = new Kit()
      .add(new SphereGeometry(2.5, 18, 8, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.5, 0.62), color)
      .ball(0, -0.3, 0.7, 0.9, 0xff7f9a, 0.4)
      .build(LOUD);
    jaw.position.set(0, top - 5.4, 3.2);
    group.add(jaw);
    const bubble = new Group();
    bubble.add(
      new Kit()
        .add(new SphereGeometry(2.4, 18, 12).scale(1, 0.95, 0.2).translate(0, 0, -0.7), 0xffffff)
        .ball(-1.6, -2.6, -0.6, 0.55, 0xffffff)
        .ball(-2.3, -3.6, -0.6, 0.35, 0xffffff)
        .build(LOUD),
    );
    FOODS.forEach((draw) => {
      const food = new Kit();
      draw(food);
      bubble.add(food.build(LOUD));
    });
    bubble.position.set([-1.4, 0, 1.4][i] + 1, top + 4.2, 1);
    group.add(bubble);
    group.position.set([-14, 0, 14][i], 0, [-3, -9, -3][i]);
    group.rotation.y = [0.35, 0, -0.35][i];
    this.scene.add(group);
    return { group, jaw, bubble, wants: 0, bites: 0, chew: 0, cross: 0 };
  }

  protected begin() {
    this.left = TIME;
    this.fed = this.streak = this.slide = this.think = 0;
    this.flying = undefined;
    this.beasts.forEach((beast, i) => {
      beast.wants = -1 - i;
      beast.chew = beast.cross = 0;
    });
    this.beasts.forEach((beast) => this.crave(beast));
    this.belt.length = 0;
    for (const dish of this.dishes) dish.mesh.visible = false;
    for (let i = 0; i < 4; i++) this.cook();
  }

  /** Dreams of something that nobody else is dreaming of. */
  private crave(beast: Beast) {
    const total = Math.min(FOODS.length, 4 + this.level);
    const free = Array.from({ length: total }, (_, i) => i).filter((f) => this.beasts.every((b) => b.wants !== f));
    beast.wants = free[Math.floor(Math.random() * free.length)];
    beast.bites = 2 + Math.floor(Math.random() * 2);
  }
  private cook() {
    // most dishes are wanted now; the others are for the parrots
    const wanted = this.beasts[Math.floor(Math.random() * 3)].wants;
    const dish = this.dishes.find((d) => d.food === wanted && !this.belt.includes(d) && d.mesh !== this.flying?.mesh);
    if (dish) this.belt.push(dish);
  }

  hud() {
    return [
      `${this.label('Bites', 'Bocados')} ${this.fed}/${GOAL[this.level]}`,
      integer(this.points),
      `×${1 + Math.floor(this.streak / 5)}`,
      `${Math.ceil(this.left)} s`,
    ];
  }

  protected pilot(dt: number): Hand {
    this.think += dt;
    if (this.think < 0.75 || this.flying || !this.belt.length) return STILL;
    this.think = 0;
    const to = this.beasts.findIndex((b) => b.wants === this.belt[0].food);
    return to < 0 ? { ...STILL, flick: 'down' } : { ...STILL, flick: WHERE[to] };
  }

  protected step(dt: number) {
    const { flick } = this.hand;
    if (!this.outcome) {
      this.left -= dt;
      if (this.left <= 0) this.finish(false, { en: 'Still a bit hungry', es: 'Quedaron con hambre' }, this.points);
    }
    this.slide = Math.max(0, this.slide - dt * 5);
    if (flick && !this.flying && this.belt.length && this.slide < 0.4) {
      const dish = this.belt[0];
      if (flick === 'down') this.next(dish.mesh);
      else {
        const to = WHERE.indexOf(flick);
        this.flying = { mesh: dish.mesh, to, t: 0, right: this.beasts[to].wants === dish.food };
        this.belt.shift();
        this.slide = 1;
        this.tone(300, 0.25, 0.1, 'sine', 700);
      }
    }
    if (this.flying) this.serve(this.flying, dt);
    while (this.belt.length < 4) {
      const before = this.belt.length;
      this.cook();
      if (this.belt.length === before) break;
    }
    this.pose(dt);
  }

  private next(mesh: Mesh) {
    mesh.visible = false;
    this.belt.shift();
    this.slide = 1;
    this.tone(240, 0.12, 0.08, 'triangle', 180);
  }

  private serve(flying: { mesh: Mesh; to: number; t: number; right: boolean }, dt: number) {
    flying.t += dt * 3.1;
    const beast = this.beasts[flying.to];
    const { x, z } = beast.group.position;
    const t = Math.min(1, flying.t);
    const mouth = beast.jaw.position.y + 0.8;
    flying.mesh.position.set(lerp(0, x, t), lerp(6, mouth, t) + Math.sin(t * Math.PI) * 5, lerp(9, z + 3.4, t));
    flying.mesh.rotation.set(t * 5, t * 4, 0);
    if (flying.t < 1) return;
    flying.mesh.visible = false;
    flying.mesh.rotation.set(0, 0, 0);
    this.flying = undefined;
    if (this.outcome) return;
    if (!flying.right) {
      beast.cross = 0.9;
      this.streak = 0;
      this.left -= 2;
      this.say({ en: 'Yuck! −2 s', es: '¡Guácala! −2 s' }, 0.7);
      this.tone(150, 0.35, 0.18, 'sawtooth', 80);
      this.rumble(180, 0.6);
      return;
    }
    beast.chew = 0.7;
    this.streak++;
    this.fed++;
    this.points += 10 * (1 + Math.floor(this.streak / 5));
    this.ding(this.streak);
    this.noise(0.08, 0.1, 900);
    if (--beast.bites <= 0) this.crave(beast);
    if (this.fed >= GOAL[this.level]) {
      this.points += Math.ceil(this.left) * 5;
      this.finish(true, { en: 'What a burp!', es: '¡Qué eructo!' }, this.points, 2.4);
      this.tone(110, 1.1, 0.24, 'sawtooth', 60);
    }
  }

  private pose(dt: number) {
    this.belt.forEach((dish, i) => {
      dish.mesh.visible = true;
      const x = i ? 5.4 + (i - 1) * 3.6 : 0;
      dish.mesh.position.set(x + this.slide * 3.8, 5.8 + (i ? 0 : 0.5 + Math.sin(this.clock * 5) * 0.2), 9);
      dish.mesh.scale.setScalar(i ? 0.8 : 1.35);
      dish.mesh.rotation.y = Math.sin(this.clock * 2 + i) * 0.25;
    });
    this.beasts.forEach((beast, i) => {
      beast.chew = Math.max(0, beast.chew - dt);
      beast.cross = Math.max(0, beast.cross - dt);
      const waiting = this.flying?.to === i ? 1 : 0;
      const chew =
        beast.chew > 0 ? Math.abs(Math.sin(beast.chew * 18)) * 0.8 : 0.35 + 0.15 * Math.sin(this.clock * 3 + i);
      const goal = -(waiting ? 1.3 : chew);
      const base = [4, 5.6, 2.2][i];
      beast.jaw.position.y += (base + goal * 0.6 + 0.3 - beast.jaw.position.y) * ease(20, dt);
      const party = this.outcome?.won ? Math.abs(Math.sin(this.ending * 7 + i)) * 2 : 0;
      beast.group.position.y =
        Math.abs(Math.sin(this.clock * 2.2 + i * 1.3)) * 0.35 +
        party +
        (beast.chew > 0 ? Math.sin(beast.chew * 12) * 0.4 : 0);
      beast.group.rotation.z =
        beast.cross > 0 ? Math.sin(beast.cross * 40) * 0.1 : Math.sin(this.clock * 1.6 + i) * 0.03;
      beast.bubble.children.forEach((child, k) => {
        if (k) child.visible = k - 1 === beast.wants;
      });
      beast.bubble.visible = !this.outcome;
      beast.bubble.scale.setScalar(1 + Math.sin(this.clock * 3 + i) * 0.05);
    });
    this.film(dt, [Math.sin(this.clock * 0.3) * 0.8, 13.5, 32], [0, 7.4, 0], 4);
  }
}

export const create = (context: Context, selection: Selection) => new Dinner(context, selection);
