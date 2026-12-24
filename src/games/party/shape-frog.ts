import { CylinderGeometry, Group, type Mesh, SphereGeometry, TorusGeometry } from 'three';
import type { Context, Selection } from '../../engine/game';
import { seconds, type Text } from '../../engine/i18n';
import { Kit, light, LOUD } from '../../engine/kit';
import { ease, lerp, random, TAU } from '../../engine/math';
import { type Flick, type Hand, Play, STILL } from '../../engine/play';
import { css, type Figure, figures, ground, plate } from '../../engine/shapes';

const HOPS = [14, 18, 22];
const STEP = 9;
const SIDE = 8.6;
const WHERE: readonly Flick[] = ['left', 'up', 'right'];
const SHAPES: readonly { figure: Figure; name: Text }[] = [
  { figure: 'circle', name: { en: 'Circle', es: 'Círculo' } },
  { figure: 'square', name: { en: 'Square', es: 'Cuadrado' } },
  { figure: 'triangle', name: { en: 'Triangle', es: 'Triángulo' } },
  { figure: 'star', name: { en: 'Star', es: 'Estrella' } },
  { figure: 'heart', name: { en: 'Heart', es: 'Corazón' } },
  { figure: 'diamond', name: { en: 'Diamond', es: 'Rombo' } },
];
const PAINTS: readonly { color: number; name: Text }[] = [
  { color: 0xe8362e, name: { en: 'Red', es: 'Rojo' } },
  { color: 0xffd02e, name: { en: 'Yellow', es: 'Amarillo' } },
  { color: 0x2f7fe0, name: { en: 'Blue', es: 'Azul' } },
  { color: 0xf28ac0, name: { en: 'Pink', es: 'Rosado' } },
  { color: 0xffffff, name: { en: 'White', es: 'Blanco' } },
  { color: 0x8a4fd0, name: { en: 'Purple', es: 'Morado' } },
];

interface Pad {
  mesh: Mesh;
  shape: number;
  paint: number;
  dots: number;
  sunk: number;
}
interface Row {
  pads: Pad[];
  right: number;
}

/** A frog that only trusts the right lily pad: by shape, by colour or by how many dots it has. */
class Pond extends Play {
  private readonly frog = new Group();
  private readonly legs: Mesh[] = [];
  private readonly throat: Mesh;
  private readonly rows: Row[] = [];
  private readonly dragonfly = new Group();
  private readonly signs: Mesh[] = [];
  private readonly wings: Mesh[] = [];
  private row = 0;
  private from = { x: 0, z: 0 };
  private to = { x: 0, z: 0 };
  private hop = 1;
  private wet = 0;
  private chosen = 1;
  private think = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    const rnd = random(500 + level);
    const length = HOPS[level] * STEP;
    this.scene.add(
      ground(420, (c) => {
        c.fillStyle = '#3f9fb0';
        c.fillRect(-210, -210, 420, 420);
        for (let i = 0; i < 900; i++) {
          c.fillStyle = css(rnd.pick([0x55b4bc, 0x338fa4, 0x74c8c4, 0x2f8498]));
          c.beginPath();
          c.ellipse(rnd.between(-210, 210), rnd.between(-210, 210), rnd.between(3, 11), rnd.between(0.6, 2), 0, 0, TAU);
          c.fill();
        }
      }),
    );
    const kit = new Kit();
    for (let z = 20; z > -length - 60; z -= 6) {
      for (const s of [-1, 1]) {
        const x = s * rnd.between(23, 30);
        kit.add(
          new SphereGeometry(rnd.between(5, 8), 10, 7).scale(1.3, 0.5, 1).translate(x + s * 5, 0, z),
          rnd.pick([0x6fb04a, 0x8cc85a, 0x4f9a4a]),
        );
        for (let i = 0; i < 4; i++)
          kit.add(
            new CylinderGeometry(0.16, 0.3, rnd.between(6, 12), 5)
              .rotateZ(rnd.between(-0.15, 0.15))
              .translate(x - s * rnd.between(0, 5), 4, z + rnd.between(-3, 3)),
            rnd.pick([0x4f9a4a, 0x8cc85a]),
          );
        if (rnd() > 0.5)
          kit.add(new SphereGeometry(0.55, 8, 6).scale(1, 2.4, 1).translate(x - s * 2, 9.4, z), 0x9a5a34);
        if (rnd() > 0.6) {
          const fx = x + s * 6;
          kit.tube(fx, 0, z, 0.35, 0.45, 9, 0x4f9a4a, 6);
          for (let p = 0; p < 8; p++)
            kit.add(
              new SphereGeometry(1.6, 8, 6)
                .scale(1.4, 0.4, 0.7)
                .translate(2.2, 0, 0)
                .rotateX(Math.PI / 2)
                .rotateZ((p / 8) * TAU)
                .translate(fx, 10, z),
              rnd.pick([0xffa03c, 0xf28ac0, 0xffe45c]),
            );
          kit.ball(fx, 10, z + 0.5, 1.3, 0x7a4a24);
        }
        if (rnd() > 0.7) kit.tube(x + s * 14, 0, z, 1.4, 2, 15, 0x8a5a34, 8).ball(x + s * 14, 18, z, 7, 0x4f9a4a);
      }
    }
    this.scene.add(kit.build());
    for (let i = 0; i < HOPS[level]; i++) this.rows.push(this.plant(i + 1, rnd));
    const start = new Kit().tube(0, 0, 0, 4, 4, 0.5, 0x6fb04a, 20).build(LOUD);
    const shore = new Kit()
      .add(new SphereGeometry(15, 20, 10).scale(1.3, 0.24, 1), 0x8cc85a)
      .tube(0, 3, -3, 0.5, 0.6, 6, 0x8a5a34, 8)
      .build(LOUD);
    shore.position.z = -length - STEP - 6;
    this.scene.add(start, shore);
    this.throat = this.buildFrog();
    this.buildDragonfly();
    light(this.scene, 90, { sun: 0xfff4c8, power: 2.3, sky: 0xe8fff4, ground: 0x4f9a7a, fill: 2, detail: 2048 });
    context.stage.begin({
      width: 420,
      sky: { top: 0x5fb8e8, low: 0xfdf0b8, cloud: 0xffffff, haze: 230 },
      reveal: false,
      seed: 2,
    });
    this.reset();
  }

  private plant(index: number, rnd: ReturnType<typeof random>): Row {
    const shuffle = (n: number) => {
      const list = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    };
    const shapes = shuffle(SHAPES.length);
    const paints = shuffle(PAINTS.length);
    const dots = shuffle(6);
    const pads = WHERE.map((_, i): Pad => {
      const pad = { shape: shapes[i], paint: paints[i], dots: dots[i] + 1, sunk: 0 };
      const kit = new Kit().tube(0, 0, 0, 3.7, 3.5, 0.45, 0x5cb04a, 20).ring(0, 0.5, 0, 3.4, 0.2, 0x8cd85a);
      if (this.level === 2) {
        for (let d = 0; d < pad.dots; d++) {
          const x = pad.dots === 1 ? 0 : ((d % 2) - 0.5) * 2.4 * (pad.dots % 2 && d === pad.dots - 1 ? 0 : 1);
          kit.ball(
            x,
            0.75,
            (Math.floor(d / 2) - (Math.ceil(pad.dots / 2) - 1) / 2) * 1.9,
            0.72,
            PAINTS[pad.paint].color,
            0.5,
          );
        }
      } else
        kit.add(
          plate(figures[SHAPES[pad.shape].figure], 2, 0.7)
            .rotateX(-Math.PI / 2)
            .translate(0, 0.8, 0),
          PAINTS[pad.paint].color,
        );
      const mesh = kit.build(LOUD);
      mesh.position.set((i - 1) * SIDE, 0, -index * STEP - (i === 1 ? 1.5 : 0));
      this.scene.add(mesh);
      return { ...pad, mesh };
    });
    return { pads, right: Math.floor(rnd() * 3) };
  }

  private buildFrog() {
    const green = 0x4fd04a;
    const kit = new Kit()
      .add(new SphereGeometry(1.7, 18, 12).scale(1.05, 0.8, 1.15).translate(0, 1.5, 0), green)
      .add(new SphereGeometry(1.5, 16, 10).scale(1, 0.62, 1).translate(0, 1.1, 0.45), 0xf4f8b8);
    for (const s of [-1, 1]) {
      kit
        .ball(s * 0.85, 2.85, 0.55, 0.68, green)
        .ball(s * 0.85, 2.95, 0.95, 0.5, 0xffffff)
        .ball(s * 0.85, 2.98, 1.34, 0.25, 0x18241a)
        .ball(s * 1.1, 1.7, 1.35, 0.3, 0xff9ab0, 0.6)
        .tube(s * 1.05, 0, 1.3, 0.24, 0.3, 1, green, 7)
        .ball(s * 1.15, 0.12, 1.6, 0.42, green, 0.4);
      const leg = new Kit()
        .add(new SphereGeometry(0.95, 12, 8).scale(0.65, 0.7, 1.3).translate(0, 0, -0.3), green)
        .ball(0, -0.6, 0.5, 0.55, green, 0.35)
        .build(LOUD);
      leg.position.set(s * 1.5, 0.85, -0.7);
      this.legs.push(leg);
      this.frog.add(leg);
    }
    kit.add(new TorusGeometry(0.8, 0.08, 6, 16, 2.4).rotateZ(Math.PI + 0.37).translate(0, 1.95, 1.5), 0x18241a);
    const throat = new Kit().ball(0, 0, 0, 0.75, 0xf4f8b8).build(LOUD);
    throat.position.set(0, 0.95, 1.5);
    this.frog.add(kit.build(LOUD), throat);
    this.scene.add(this.frog);
    return throat;
  }

  /** The dragonfly carries a sign with what to look for. */
  private buildDragonfly() {
    const kit = new Kit()
      .add(new CylinderGeometry(0.3, 0.16, 4, 8).rotateX(Math.PI / 2).translate(0, 3.9, -1.4), 0x8a4fd0)
      .ball(0, 4, 0.8, 0.62, 0x8a4fd0);
    for (const s of [-1, 1]) {
      kit
        .ball(s * 0.4, 4.2, 1.2, 0.36, 0xffffff)
        .ball(s * 0.42, 4.2, 1.5, 0.17, 0x18141c)
        .tube(s * 1.1, 1.9, 0.2, 0.05, 0.05, 2, 0x18141c, 4);
      const wing = new Kit()
        .add(new SphereGeometry(1, 10, 6).scale(2.2, 0.08, 0.5).translate(s * 2.1, 0, 0.3), 0xc8f4ff)
        .add(
          new SphereGeometry(1, 10, 6)
            .scale(1.9, 0.08, 0.45)
            .rotateY(s * 0.35)
            .translate(s * 1.9, 0, -0.7),
          0xc8f4ff,
        )
        .build(LOUD);
      wing.position.set(0, 4.3, 0);
      this.wings.push(wing);
      this.dragonfly.add(wing);
    }
    kit
      .box(0, -1.9, 0, 4.4, 4, 0.3, 0xfff8e0)
      .box(0, 1.9, 0, 4.8, 0.3, 0.5, 0x8a5a34)
      .box(0, -2.1, 0, 4.8, 0.3, 0.5, 0x8a5a34);
    this.dragonfly.add(kit.build(LOUD));
    const sign = (make: (k: Kit) => void) => {
      const drawing = new Kit();
      make(drawing);
      const mesh = drawing.build(LOUD);
      mesh.position.z = 0.35;
      this.signs.push(mesh);
      this.dragonfly.add(mesh);
    };
    if (this.level === 0)
      SHAPES.forEach(({ figure }) => sign((k) => k.add(plate(figures[figure], 1.35, 0.3), 0x2a4a3a)));
    else if (this.level === 1)
      PAINTS.forEach(({ color }) =>
        sign((k) =>
          k
            .add(new SphereGeometry(1.5, 9, 7).scale(1.1, 0.9, 0.2), color)
            .ball(1.4, -1, 0, 0.4, color)
            .ball(-1.5, 0.9, 0, 0.3, color),
        ),
      );
    else
      for (let n = 1; n <= 6; n++)
        sign((k) => {
          for (let d = 0; d < n; d++) k.ball(((d % 3) - 1) * 1.3, d < 3 ? 0.7 : -0.7, 0, 0.5, 0x2a4a3a);
        });
    this.scene.add(this.dragonfly);
  }

  protected begin() {
    this.row = this.wet = this.think = 0;
    this.hop = 1;
    this.chosen = 1;
    this.from = { x: 0, z: 0 };
    this.to = { x: 0, z: 0 };
    for (const row of this.rows) for (const pad of row.pads) pad.sunk = 0;
  }

  private get wanted() {
    const row = this.rows[Math.min(this.row, this.rows.length - 1)];
    return row.pads[row.right];
  }
  private get clue(): string {
    const { shape, paint, dots } = this.wanted;
    const name = this.level === 0 ? SHAPES[shape].name : PAINTS[paint].name;
    return this.level === 2 ? String(dots) : this.label(name.en, name.es);
  }
  hud() {
    return [this.clue, `${this.row}/${this.rows.length}`, this.hearts(), seconds(this.clock)];
  }

  protected pilot(dt: number): Hand {
    if (this.hop < 1 || this.wet > 0) return STILL;
    this.think += dt;
    if (this.think < 0.45) return STILL;
    this.think = 0;
    return { ...STILL, flick: WHERE[this.rows[this.row]?.right ?? 1] };
  }

  protected step(dt: number) {
    const { flick } = this.hand;
    if (flick && flick !== 'down' && this.hop >= 1 && this.wet <= 0 && !this.outcome && this.row < this.rows.length) {
      this.chosen = WHERE.indexOf(flick);
      const { x, z } = this.rows[this.row].pads[this.chosen].mesh.position;
      this.from = { ...this.to };
      this.to = { x, z };
      this.hop = 0;
      this.tone(260, 0.2, 0.12, 'square', 520);
    }
    if (this.hop < 1) {
      this.hop = Math.min(1, this.hop + dt * 2.7);
      if (this.hop === 1) this.land();
    }
    if (this.wet > 0) {
      this.wet -= dt;
      if (this.wet <= 0 && !this.outcome) this.to = { ...this.from };
    }
    for (const row of this.rows)
      for (const pad of row.pads) {
        if (pad.sunk > 0) pad.sunk = Math.min(1, pad.sunk + dt * 3);
        pad.mesh.position.y =
          -pad.sunk * 2 + Math.sin(this.clock * 1.8 + pad.mesh.position.z + pad.mesh.position.x) * 0.08;
      }
    this.pose(dt);
  }

  private land() {
    if (this.outcome) return;
    const row = this.rows[this.row];
    if (!row) return;
    if (this.chosen !== row.right) {
      row.pads[this.chosen].sunk = 0.01;
      this.wet = 0.9;
      this.noise(0.4, 0.16, 700);
      this.say({ en: 'Splash!', es: '¡Splash!' }, 0.7);
      if (this.hurt()) this.finish(false, { en: 'A very wet frog', es: 'Una rana muy mojada' }, this.clock);
      return;
    }
    this.row++;
    this.points++;
    this.ding(this.points);
    if (this.row < this.rows.length) return;
    this.from = { ...this.to };
    this.to = { x: 0, z: -(this.rows.length + 1) * STEP - 3 };
    this.hop = 0;
    this.finish(true, { en: 'Clever frog!', es: '¡Qué rana tan lista!' }, this.clock, 2.6);
  }

  private pose(dt: number) {
    const x = lerp(this.from.x, this.to.x, this.hop);
    const z = lerp(this.from.z, this.to.z, this.hop);
    const up = Math.sin(this.hop * Math.PI);
    const ground_ = this.outcome?.won && this.hop === 1 ? 3.4 : 0.9;
    const party = this.outcome?.won && this.hop === 1 ? Math.abs(Math.sin(this.ending * 6)) * 2 : 0;
    this.frog.position.set(x, this.wet > 0 ? -1.6 + Math.sin(this.clock * 20) * 0.2 : ground_ + up * 5 + party, z);
    const turn =
      this.hop < 1 ? Math.atan2(this.to.x - this.from.x, this.to.z - this.from.z) : this.outcome?.won ? 0 : Math.PI;
    this.frog.rotation.y +=
      Math.atan2(Math.sin(turn - this.frog.rotation.y), Math.cos(turn - this.frog.rotation.y)) * ease(12, dt);
    this.frog.scale.set(
      1.25 - up * 0.12,
      1.25 + up * 0.2 - (this.hop === 1 ? 0.04 * Math.sin(this.clock * 5) : 0),
      1.25,
    );
    this.legs.forEach((leg) => {
      leg.rotation.x = up * 1.5;
      leg.position.z = -0.7 - up * 0.9;
    });
    this.throat.scale.setScalar(1 + Math.max(0, Math.sin(this.clock * 4)) * 0.4);
    const goalZ = -(Math.min(this.row, this.rows.length - 1) + 1) * STEP - 6;
    this.dragonfly.position.x += (Math.sin(this.clock * 0.8) * 0.7 - this.dragonfly.position.x) * ease(5, dt);
    this.dragonfly.position.y = 8.4 + Math.sin(this.clock * 2.4) * 0.35;
    this.dragonfly.position.z += (goalZ - this.dragonfly.position.z) * ease(5, dt);
    this.wings.forEach((wing, i) => (wing.rotation.z = (i ? 1 : -1) * Math.sin(this.clock * 40) * 0.5));
    const { shape, paint, dots } = this.wanted;
    const show = [shape, paint, dots - 1][this.level];
    this.signs.forEach((sign, i) => (sign.visible = i === show && !this.outcome));
    this.film(dt, [x * 0.4, 20, z + 16], [x * 0.45, 1.6, z - 8], 5);
  }
}

export const create = (context: Context, selection: Selection) => new Pond(context, selection);
