import { BoxGeometry, ConeGeometry, Group, Mesh, SphereGeometry } from 'three';
import type { Context, Selection } from '../../engine/game';
import { seconds, type Text } from '../../engine/i18n';
import { dispose, Kit, light, LOUD, loud } from '../../engine/kit';
import { clamp, ease, random, TAU } from '../../engine/math';
import { type Hand, Play } from '../../engine/play';
import { type Dot, ground } from '../../engine/shapes';

const COLORS = [0xff4f9a, 0x23d5c5, 0xffd23f, 0x7ea0ff, 0xff8a3c, 0x7be05a, 0xd98cff, 0xffffff];
const HOW_MANY = [6, 8, 10];
const polygon = (n: number, r: number, turn = 0): Dot[] =>
  Array.from(
    { length: n },
    (_, i) => [Math.sin((i / n) * TAU + turn) * r, Math.cos((i / n) * TAU + turn) * r] as const,
  );

/** Figures as closed lines; about 20 units wide. */
const SHAPES: readonly { name: Text; dots: readonly Dot[] }[] = [
  {
    name: { en: 'Triangle', es: 'Triángulo' },
    dots: [
      [0, 9],
      [9.5, -7],
      [-9.5, -7],
    ],
  },
  {
    name: { en: 'Square', es: 'Cuadrado' },
    dots: [
      [-7.5, 7.5],
      [7.5, 7.5],
      [7.5, -7.5],
      [-7.5, -7.5],
    ],
  },
  {
    name: { en: 'House', es: 'Casa' },
    dots: [
      [0, 9.5],
      [8.5, 2],
      [8.5, -8],
      [2.2, -8],
      [2.2, -2.5],
      [-2.2, -2.5],
      [-2.2, -8],
      [-8.5, -8],
      [-8.5, 2],
    ],
  },
  { name: { en: 'Hexagon', es: 'Hexágono' }, dots: polygon(6, 9) },
  {
    name: { en: 'Star', es: 'Estrella' },
    dots: Array.from(
      { length: 10 },
      (_, i) => [Math.sin((i * TAU) / 10) * (i % 2 ? 4 : 10), Math.cos((i * TAU) / 10) * (i % 2 ? 4 : 10)] as const,
    ),
  },
  {
    name: { en: 'Fish', es: 'Pez' },
    dots: [
      [-10, 0],
      [-5, 5.5],
      [2, 5],
      [6, 0.8],
      [10.5, 5],
      [10.5, -5],
      [6, -0.8],
      [2, -5],
      [-5, -5.5],
    ],
  },
  {
    name: { en: 'Heart', es: 'Corazón' },
    dots: [
      [0, 4],
      [3.6, 8],
      [8, 7],
      [9.6, 2.6],
      [6, -3.4],
      [0, -9.5],
      [-6, -3.4],
      [-9.6, 2.6],
      [-8, 7],
      [-3.6, 8],
    ],
  },
  {
    name: { en: 'Rocket', es: 'Cohete' },
    dots: [
      [0, 11],
      [3.6, 5],
      [3.6, -4],
      [7.5, -9],
      [2.6, -7],
      [0, -10],
      [-2.6, -7],
      [-7.5, -9],
      [-3.6, -4],
      [-3.6, 5],
    ],
  },
  {
    name: { en: 'Butterfly', es: 'Mariposa' },
    dots: [
      [0, 3],
      [5, 9],
      [10.5, 7],
      [8, 0.5],
      [9, -7],
      [4, -8],
      [0, -3],
      [-4, -8],
      [-9, -7],
      [-8, 0.5],
      [-10.5, 7],
      [-5, 9],
    ],
  },
  {
    name: { en: 'Crown', es: 'Corona' },
    dots: [
      [-10, 6],
      [-5, 0],
      [0, 9],
      [5, 0],
      [10, 6],
      [8, -7],
      [-8, -7],
    ],
  },
];

/** Guide a firefly from lamp to lamp and leave a drawing of light in the night. */
class Glow extends Play {
  private readonly fly: Group;
  private readonly wings: Mesh[] = [];
  private readonly lamps: Mesh[] = [];
  private readonly moths: { mesh: Group; a: number; r: number; speed: number }[] = [];
  private lines = new Group();
  private readonly finished: Group[] = [];
  private live: Mesh;
  private shape = 0;
  private next = 0;
  private started = false;
  private x = 0;
  private y = 0;
  private vx = 0;
  private vy = 0;
  private dazed = 0;
  private pause = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    const rnd = random(23);
    this.scene.add(
      ground(240, (c) => {
        c.fillStyle = '#16243a';
        c.fillRect(-120, -120, 240, 240);
      }),
    );
    const kit = new Kit();
    for (let i = 0; i < 26; i++) {
      const x = -90 + i * 7.2;
      const h = rnd.between(9, 20);
      const z = rnd.between(-26, -13);
      for (let k = 0; k < 3; k++) kit.cone(x, 1 + k * h * 0.26, z, h * (0.34 - k * 0.07), h * 0.5, 0x2f5a54, 7);
      kit.tube(x, 0, z, 0.5, 0.6, 3, 0x5a4030, 6);
    }
    for (let i = 0; i < 12; i++)
      kit.add(
        new SphereGeometry(rnd.between(14, 26), 10, 7).scale(1.6, 0.6, 0.6).translate(-110 + i * 20, -3, -60),
        0x26405e,
      );
    for (const x of [-22, 24]) {
      kit
        .add(new ConeGeometry(5, 7, 4).rotateY(Math.PI / 4).translate(x, 3.5, 3), 0xd97a3c)
        .box(x, 0, 6, 1.6, 3, 0.4, 0xffd98a);
      for (let i = 0; i < 5; i++) kit.box(x + 7, 0.1 * i, 7, 0.4, 0.5, 3, 0x6a4a34, i * 0.7);
    }
    for (let i = 0; i < 60; i++)
      kit.add(
        new ConeGeometry(0.25, rnd.between(1.5, 3.4), 4).translate(rnd.between(-45, 45), 1, rnd.between(4, 15)),
        0x3f7a5a,
      );
    this.scene.add(kit.build());
    this.fly = new Group();
    const body = new Kit()
      .ball(0, 0, 0, 0.62, 0xfff6a0)
      .add(new SphereGeometry(0.5, 10, 8).scale(1, 1, 1).translate(0, 0.7, 0.1), 0x5a3f7a);
    for (const s of [-1, 1]) {
      body.ball(s * 0.2, 0.82, 0.5, 0.17, 0xffffff).tube(s * 0.2, 1.1, 0, 0.03, 0.03, 0.6, 0xffffff, 4);
      const wing = new Kit()
        .add(new SphereGeometry(0.6, 8, 6).scale(1.5, 0.75, 0.15).translate(s * 0.9, 0, 0), 0xbdefff)
        .build(LOUD);
      wing.position.set(s * 0.2, 0.4, -0.2);
      this.wings.push(wing);
      this.fly.add(wing);
    }
    this.fly.add(body.build(LOUD));
    for (let i = 0; i < 14; i++) {
      const lamp = new Kit().ball(0, 0, 0, 0.62, 0xffffff).build(LOUD);
      this.lamps.push(lamp);
      this.scene.add(lamp);
    }
    for (let i = 0; i < level * 2; i++) {
      const moth = new Group();
      const kitMoth = new Kit().ball(0, 0, 0, 0.6, 0xb08ab8, 1.6);
      for (const s of [-1, 1])
        kitMoth
          .add(
            new SphereGeometry(1, 8, 6)
              .scale(1.5, 1, 0.12)
              .rotateZ(s * 0.4)
              .translate(s * 1.4, 0.3, 0),
            0x8a6a98,
          )
          .ball(s * 1.5, 0.4, 0.15, 0.35, 0xe8c0d8);
      moth.add(kitMoth.build(LOUD));
      this.moths.push({ mesh: moth, a: i * 2, r: 6 + i * 1.6, speed: (i % 2 ? -1 : 1) * (0.6 + i * 0.12) });
      this.scene.add(moth);
    }
    this.live = this.beam([0, 0], [0, 1], 0xffffff);
    this.scene.add(this.fly, this.lines, this.live);
    light(this.scene, 60, { sun: 0x9ab8ff, power: 1.4, sky: 0x5a78c0, ground: 0x203050, fill: 1.6, detail: 1024 });
    context.stage.begin({
      width: 240,
      sky: { top: 0x0b1238, low: 0x23407a, cloud: 0x2f5a98, haze: 220 },
      reveal: false,
      seed: 3,
    });
    this.reset();
  }

  private beam([ax, ay]: Dot, [bx, by]: Dot, color: number) {
    const mesh = new Mesh(new BoxGeometry(0.42, 1, 0.42).translate(0, 0.5, 0), loud(color));
    this.stretch(mesh, ax, ay, bx, by);
    return mesh;
  }
  private stretch(mesh: Mesh, ax: number, ay: number, bx: number, by: number) {
    mesh.position.set(ax, ay, 0);
    mesh.scale.y = Math.max(0.01, Math.hypot(bx - ax, by - ay));
    mesh.rotation.z = Math.atan2(-(bx - ax), by - ay);
  }

  protected begin() {
    for (const group of [...this.finished, this.lines]) {
      this.scene.remove(group);
      dispose(group);
    }
    this.finished.length = 0;
    this.shape = 0;
    this.x = this.y = this.vx = this.vy = this.dazed = 0;
    this.y = 14;
    this.open();
  }

  private open() {
    this.lines = new Group();
    this.scene.add(this.lines);
    this.next = 0;
    this.started = false;
    this.pause = 0;
    const { dots, name } = SHAPES[this.shape];
    this.lamps.forEach((lamp, i) => {
      lamp.visible = i < dots.length;
      if (lamp.visible) lamp.position.set(...this.place(dots[i]), 0);
    });
    this.say(name, 1.1);
  }
  private place([x, y]: Dot): [number, number] {
    return [x * 1.12, y * 1.12 + 15];
  }

  hud() {
    return [`${this.label('Drawings', 'Dibujos')} ${this.shape}/${HOW_MANY[this.level]}`, seconds(this.clock)];
  }

  private target() {
    const { dots } = SHAPES[Math.min(this.shape, SHAPES.length - 1)];
    return this.place(dots[this.next % dots.length]);
  }

  protected pilot(): Hand {
    const [x, y] = this.target();
    const d = Math.hypot(x - this.x, y - this.y) || 1;
    return { x: (x - this.x) / d, y: (y - this.y) / d, press: false, hold: false };
  }

  protected step(dt: number) {
    const { x, y } = this.hand;
    const size = Math.max(1, Math.hypot(x, y));
    this.dazed -= dt;
    const speed = this.dazed > 0 ? 6 : 21;
    this.vx += ((x / size) * speed - this.vx) * ease(9, dt);
    this.vy += ((y / size) * speed - this.vy) * ease(9, dt);
    this.x = clamp(this.x + this.vx * dt, -21, 21);
    this.y = clamp(this.y + this.vy * dt, 2, 29);
    const color = COLORS[this.shape % COLORS.length];
    if (this.pause > 0) {
      this.pause -= dt;
      if (this.pause <= 0 && !this.outcome) this.leave();
    } else if (!this.outcome) this.trace(color);
    this.moths.forEach((moth, i) => {
      moth.a += moth.speed * dt;
      moth.mesh.position.set(Math.cos(moth.a) * (moth.r + 5), 15 + Math.sin(moth.a * 1.7 + i) * 10, 0.4);
      moth.mesh.rotation.y = Math.sin(this.clock * 16 + i) * 0.7;
      if (this.dazed < -1.5 && Math.hypot(moth.mesh.position.x - this.x, moth.mesh.position.y - this.y) < 2) {
        this.dazed = 1.1;
        this.shake = 0.7;
        this.tone(500, 0.4, 0.12, 'sine', 180);
        this.rumble(160, 0.5);
        this.say({ en: 'Moth!', es: '¡Polilla!' }, 0.6);
      }
    });
    this.pose(dt);
  }

  private trace(color: number) {
    const { dots } = SHAPES[this.shape];
    const [tx, ty] = this.target();
    if (Math.hypot(tx - this.x, ty - this.y) > 1.7) return;
    if (this.started) {
      const a = this.place(dots[this.next - 1]);
      this.lines.add(this.beam(a, [tx, ty], color));
    }
    this.started = true;
    this.tone(392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28][this.next] / 12), 0.3, 0.12);
    this.rumble(60, 0.35);
    if (this.next === dots.length) {
      this.pause = 1.15;
      this.chord([523, 659, 784, 1046], 0.07);
      this.say(SHAPES[this.shape].name, 1);
      return;
    }
    this.next++;
  }

  /** The drawing flies away and becomes one more constellation. */
  private leave() {
    this.finished.push(this.lines);
    this.shape++;
    if (this.shape >= HOW_MANY[this.level]) {
      this.shape = HOW_MANY[this.level];
      this.lamps.forEach((lamp) => (lamp.visible = false));
      this.finish(true, { en: 'The sky is yours!', es: '¡El cielo es tuyo!' }, this.clock, 2.6);
      return;
    }
    this.open();
  }

  private pose(dt: number) {
    this.fly.position.set(this.x, this.y, 0.8);
    this.fly.rotation.z = -this.vx * 0.02 + (this.dazed > 0 ? this.dazed * 12 : 0);
    this.wings.forEach((wing, i) => (wing.rotation.y = (i ? 1 : -1) * Math.sin(this.clock * 45) * 0.7));
    this.lamps.forEach((lamp, i) => {
      const goal =
        i === this.next % Math.max(1, SHAPES[Math.min(this.shape, SHAPES.length - 1)].dots.length) && this.pause <= 0;
      lamp.scale.setScalar(goal ? 1.7 + Math.sin(this.clock * 8) * 0.45 : 0.75);
    });
    this.live.visible = this.started && this.pause <= 0 && !this.outcome;
    if (this.live.visible) {
      const [ax, ay] = this.place(SHAPES[this.shape].dots[this.next - 1]);
      this.stretch(this.live, ax, ay, this.x, this.y);
    }
    this.finished.forEach((group, i) => {
      const k = ease(2.4, dt);
      const n = HOW_MANY[this.level];
      const goal = { x: (i - (n - 1) / 2) * (92 / n), y: 34 + (i % 2) * 6, s: 0.32 };
      group.position.x += (goal.x - group.position.x) * k;
      group.position.y += (goal.y - group.position.y) * k;
      group.position.z += (-34 - group.position.z) * k;
      group.scale.setScalar(group.scale.x + (goal.s - group.scale.x) * k);
    });
    this.film(dt, [this.x * 0.12, 17, 33], [this.x * 0.12, 15.5, 0], 3);
  }
}

export const create = (context: Context, selection: Selection) => new Glow(context, selection);
