import { ConeGeometry, Group, type Mesh, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { Buddy, pose } from '../../engine/buddy';
import type { Context, Selection } from '../../engine/game';
import { Kit, light, LOUD } from '../../engine/kit';
import { ease, random, TAU, wrapAngle } from '../../engine/math';
import { type Hand, Play } from '../../engine/play';
import { css, ground } from '../../engine/shapes';

const TIME = 80;
const GOAL = [4, 5.2, 6.4]; // radius of the finished ball
const FIELD = 82;

interface Thing {
  mesh: Mesh;
  x: number;
  z: number;
  turn: number;
  /** A ball of at least this radius can pick it up. */
  size: number;
  reach: number;
  stuck: boolean;
}

/** Push a snowball that grows with everything it rolls over, from carrots to houses. */
class Snow extends Play {
  private readonly kid = new Buddy({
    skin: 0xf4c9a0,
    shirt: 0xd8362e,
    trousers: 0x2f6a5a,
    ears: 'puffs',
    extra: 0xffffff,
  });
  private readonly ball = new Group();
  private readonly core: Mesh;
  private readonly things: Thing[] = [];
  private readonly flakes: Mesh;
  private x = 0;
  private z = 0;
  private vx = 0;
  private vz = 0;
  private yaw = 0;
  private r = 1;
  private left = TIME;
  private phase = 0;
  private bump = 0;
  private collected = 0;
  /** For the autopilot: where it goes to get out of a corner, and since when it has not picked anything up. */
  private escape = { x: 0, z: 0, until: 0, last: 0, count: 0 };
  private readonly roll = new Quaternion();
  private readonly axis = new Vector3();

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    const rnd = random(44);
    this.scene.add(
      ground(320, (c) => {
        c.fillStyle = '#e6eefb';
        c.fillRect(-160, -160, 320, 320);
        for (let i = 0; i < 500; i++) {
          c.fillStyle = css(rnd.pick([0xd8e4f6, 0xf4f8ff, 0xccdcf2]));
          c.beginPath();
          c.ellipse(
            rnd.between(-160, 160),
            rnd.between(-160, 160),
            rnd.between(2, 10),
            rnd.between(1, 4),
            rnd() * 3,
            0,
            TAU,
          );
          c.fill();
        }
        c.fillStyle = '#bfe0f0';
        c.beginPath();
        c.ellipse(44, -38, 20, 14, 0.3, 0, TAU);
        c.fill();
      }),
    );
    this.fill(rnd);
    const kit = new Kit();
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * TAU;
      const r = rnd.between(FIELD * 1.32, FIELD * 1.75);
      const h = rnd.between(12, 24);
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      for (let k = 0; k < 3; k++)
        kit.cone(x, 2 + k * h * 0.25, z, h * (0.32 - k * 0.07), h * 0.42, k % 2 ? 0xf4f8ff : 0x2f7d5b, 8);
    }
    for (let i = 0; i < 12; i++)
      kit.add(
        new ConeGeometry(rnd.between(28, 44), rnd.between(36, 64), 7).translate(
          Math.cos(i * 0.52) * 175,
          14,
          Math.sin(i * 0.52) * 175,
        ),
        i % 2 ? 0xc8d8ee : 0xe8f0fc,
      );
    this.scene.add(kit.build());
    this.core = new Kit().add(new SphereGeometry(1, 26, 18), 0x6fb0ee).build(LOUD);
    this.ball.add(this.core);
    const flakes = new Kit();
    for (let i = 0; i < 160; i++)
      flakes.ball(rnd.between(-60, 60), rnd.between(0, 46), rnd.between(-60, 50), rnd.between(0.14, 0.34), 0xffffff);
    this.flakes = flakes.build();
    this.flakes.castShadow = false;
    this.kid.group.scale.setScalar(1.2);
    this.scene.add(this.ball, this.kid.group, this.flakes);
    light(this.scene, 105, { sun: 0xfff4e4, power: 1.8, sky: 0xf0f6ff, ground: 0xb8cce8, fill: 1.9, detail: 2048 });
    context.stage.begin({
      width: 320,
      sky: { top: 0x7fb4e0, low: 0xf2e4ee, cloud: 0xffffff, haze: 360 },
      reveal: false,
      seed: 5,
    });
    this.reset();
  }

  private fill(rnd: ReturnType<typeof random>) {
    const red = 0xd8362e;
    const green = 0x2f7d5b;
    const kinds: readonly { size: number; reach: number; many: number; make: (k: Kit, i: number) => void }[] = [
      {
        size: 0,
        reach: 0.7,
        many: 34,
        make: (k) =>
          k
            .add(new ConeGeometry(0.3, 1.8, 8).rotateX(Math.PI / 2).translate(0, 0.35, 0), 0xf08030)
            .ball(0, 0.4, -1, 0.3, green),
      },
      {
        size: 0,
        reach: 0.8,
        many: 24,
        make: (k, i) =>
          k
            .ball(0, 0.6, 0, 0.65, [red, 0xe8b83c, 0x3f7fc0, green][i % 4])
            .tube(0, 1.2, 0, 0.16, 0.16, 0.3, 0xe8b83c, 6),
      },
      {
        size: 1.3,
        reach: 1.4,
        many: 22,
        make: (k, i) => {
          const c = [red, green, 0x3f7fc0, 0x9a5fc0][i % 4];
          k.box(0, 0, 0, 2, 1.7, 2, c)
            .box(0, 0, 0, 0.4, 1.76, 2.06, 0xfff0c8)
            .box(0, 0, 0, 2.06, 1.76, 0.4, 0xfff0c8)
            .ball(0, 2, 0, 0.4, 0xfff0c8);
        },
      },
      {
        size: 1.6,
        reach: 1.7,
        many: 12,
        make: (k) => {
          k.ball(0, 1.6, 0, 1.2, 0x2a3450, 1.3)
            .ball(0, 1.5, 0.45, 0.95, 0xffffff, 1.2)
            .ball(0, 3.3, 0, 0.85, 0x2a3450)
            .cone(0, 3.2, 0.9, 0.2, 0.2, 0xf0a030, 6);
          for (const s of [-1, 1])
            k.ball(s * 0.32, 3.5, 0.72, 0.2, 0xffffff).ball(s * 0.5, 0.2, 0.4, 0.45, 0xf0a030, 0.4);
          k.add(new TorusGeometry(0.75, 0.24, 6, 16).rotateX(Math.PI / 2).translate(0, 2.7, 0), red);
        },
      },
      {
        size: 2.1,
        reach: 2.2,
        many: 10,
        make: (k) => {
          for (const s of [-1, 1]) k.box(s * 0.9, 0.2, 0, 0.3, 0.4, 4.6, 0xe8b83c);
          k.box(0, 0.8, 0, 2.6, 0.4, 4, red);
        },
      },
      {
        size: 2.4,
        reach: 2.4,
        many: 10,
        make: (k) => {
          k.ball(0, 1.6, 0, 1.8, 0xffffff)
            .ball(0, 4, 0, 1.3, 0xffffff)
            .ball(0, 5.9, 0, 1, 0xffffff)
            .add(new ConeGeometry(0.2, 1.1, 7).rotateX(Math.PI / 2).translate(0, 5.9, 1.3), 0xf08030)
            .tube(0, 6.6, 0, 0.8, 0.8, 1.2, 0x2a3450)
            .ring(0, 6.6, 0, 1, 0.16, 0x2a3450)
            .ring(0, 5, 0, 1.05, 0.28, green);
          for (const s of [-1, 1]) k.ball(s * 0.36, 6.2, 0.9, 0.15, 0x2a3450);
        },
      },
      {
        size: 3.1,
        reach: 2.7,
        many: 26,
        make: (k) => {
          k.tube(0, 0, 0, 0.6, 0.7, 2, 0x8a5a3c, 8);
          for (let i = 0; i < 3; i++)
            k.cone(0, 1.6 + i * 2.2, 0, 3 - i * 0.7, 3.4, green, 10).ring(
              0,
              1.8 + i * 2.2,
              0,
              2.7 - i * 0.7,
              0.2,
              0xffffff,
            );
          k.ball(0, 9.2, 0, 0.5, 0xe8b83c);
        },
      },
      {
        size: 4.1,
        reach: 4.4,
        many: 8,
        make: (k, i) => {
          k.box(0, 0, 0, 7, 5, 6, [red, 0xe8b83c, 0x3f7fc0][i % 3])
            .add(new ConeGeometry(6, 3.8, 4).rotateY(Math.PI / 4).translate(0, 6.9, 0), 0xffffff)
            .box(0, 0, 3.05, 1.6, 3, 0.2, 0x7a4a34)
            .box(2.2, 6, 0, 1.2, 3, 1.2, 0x9a5a44);
          for (const s of [-1, 1]) k.box(s * 2.4, 1.8, 3.05, 1.3, 1.5, 0.2, 0xfff0a8);
        },
      },
    ];
    for (const kind of kinds) {
      for (let i = 0; i < kind.many; i++) {
        const kit = new Kit();
        kind.make(kit, i);
        const mesh = kit.build(LOUD);
        const near = 6 + kind.size * 8;
        for (let tries = 0; tries < 50; tries++) {
          const a = rnd() * TAU;
          const r = rnd.between(near, kind.size < 1 ? FIELD * 0.72 : FIELD - 6);
          const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
          if (tries < 49 && this.things.some((o) => Math.hypot(o.x - x, o.z - z) < o.reach + kind.reach + 1)) continue;
          this.things.push({ mesh, x, z, turn: rnd() * TAU, size: kind.size, reach: kind.reach, stuck: false });
          break;
        }
        this.scene.add(mesh);
      }
    }
  }

  protected begin() {
    this.x = this.z = this.vx = this.vz = this.phase = this.bump = this.collected = 0;
    this.yaw = Math.PI;
    this.r = 1;
    this.left = TIME;
    this.escape = { x: 0, z: 0, until: 0, last: 0, count: 0 };
    this.roll.identity();
    this.ball.quaternion.identity();
    for (const thing of this.things) {
      this.scene.add(thing.mesh);
      thing.stuck = false;
      thing.mesh.position.set(thing.x, 0, thing.z);
      thing.mesh.rotation.set(0, thing.turn, 0);
      thing.mesh.scale.setScalar(1);
    }
  }

  hud() {
    const meters = (v: number) => `${v.toFixed(1)} m`;
    return [
      `${meters(this.r * 2)} / ${meters(GOAL[this.level] * 2)}`,
      `${this.label('Stuck', 'Pegadas')} ${this.collected}`,
      `${Math.ceil(this.left)} s`,
    ];
  }

  protected pilot(): Hand {
    let goal: Thing | undefined;
    let best = Infinity;
    for (const thing of this.things) {
      if (thing.stuck || thing.size > this.r) continue;
      const d = Math.hypot(thing.x - this.x, thing.z - this.z) - thing.reach * 6;
      if (d < best) [goal, best] = [thing, d];
    }
    const { escape } = this;
    if (escape.count !== this.collected) Object.assign(escape, { count: this.collected, last: this.clock });
    if (this.clock - escape.last > 3) {
      const a = Math.random() * TAU;
      const r = Math.random() * FIELD * 0.7;
      Object.assign(escape, { x: Math.cos(a) * r, z: Math.sin(a) * r, last: this.clock, until: this.clock + 1.3 });
    }
    const aim = this.clock < escape.until ? escape : goal;
    let x = (aim?.x ?? 0) - this.x;
    let z = (aim?.z ?? 0) - this.z;
    const d = Math.hypot(x, z) || 1;
    x /= d;
    z /= d;
    for (const o of this.things) {
      const od = Math.hypot(o.x - this.x, o.z - this.z);
      if (o.stuck || o.size <= this.r || od > o.reach + this.r + 3) continue;
      x += ((this.x - o.x) / od) * 0.8 + ((o.z - this.z) / od) * 0.9;
      z += ((this.z - o.z) / od) * 0.8 - ((o.x - this.x) / od) * 0.9;
    }
    const k = Math.max(1, Math.hypot(x, z));
    return { x: x / k, y: -z / k, press: false, hold: false };
  }

  protected step(dt: number) {
    const { x, y } = this.hand;
    this.bump -= dt;
    const size = Math.max(1, Math.hypot(x, y));
    const speed = 13 + this.r * 2.1;
    this.vx += ((x / size) * speed - this.vx) * ease(2.6, dt);
    this.vz += ((-y / size) * speed - this.vz) * ease(2.6, dt);
    const oldX = this.x;
    const oldZ = this.z;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const far = Math.hypot(this.x, this.z);
    if (far > FIELD) {
      this.x *= FIELD / far;
      this.z *= FIELD / far;
    }
    if (!this.outcome) {
      this.left -= dt;
      this.touch();
      if (this.r >= GOAL[this.level])
        this.finish(
          true,
          { en: 'What a snowball!', es: '¡Qué bolota de nieve!' },
          Math.ceil(this.left) * 10 + this.collected * 5,
          2.4,
        );
      else if (this.left <= 0) this.finish(false, { en: 'The sun came out', es: 'Salió el sol' }, this.collected * 5);
    }
    const dx = this.x - oldX;
    const dz = this.z - oldZ;
    const moved = Math.hypot(dx, dz);
    if (moved > 1e-4) {
      this.r += this.outcome ? 0 : moved * 0.0021;
      this.axis.set(dz / moved, 0, -dx / moved);
      this.ball.quaternion.premultiply(this.roll.setFromAxisAngle(this.axis, moved / this.r));
    }
    this.pose(dt, moved / Math.max(dt, 1e-4));
  }

  private touch() {
    for (const thing of this.things) {
      if (thing.stuck) continue;
      const dx = thing.x - this.x;
      const dz = thing.z - this.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > this.r + thing.reach * 0.75) continue;
      if (thing.size <= this.r) {
        thing.stuck = true;
        this.collected++;
        this.r += 0.045 + thing.size * thing.size * 0.02;
        // sinks a little into the snow and turns with the ball from now on
        this.ball.updateMatrixWorld();
        this.ball.attach(thing.mesh);
        thing.mesh.position.setLength(this.r * 0.82);
        this.ding(this.collected);
        if (this.collected % 10 === 0) this.say(`${this.collected}!`, 0.6);
      } else {
        const push = this.r + thing.reach * 0.75 - d;
        this.x -= (dx / d) * push;
        this.z -= (dz / d) * push;
        const into = (this.vx * dx + this.vz * dz) / d;
        if (into > 0) {
          this.vx -= (dx / d) * into * 1.6;
          this.vz -= (dz / d) * into * 1.6;
        }
        if (this.bump < 0 && into > 4) {
          this.bump = 0.6;
          this.shake = 0.5;
          this.tone(150, 0.15, 0.16, 'triangle', 90);
          this.rumble(120, 0.5);
        }
      }
    }
  }

  private pose(dt: number, speed: number) {
    if (speed > 1) this.yaw += wrapAngle(Math.atan2(this.vx, this.vz) - this.yaw) * ease(6, dt);
    this.core.scale.setScalar(this.r);
    this.ball.position.set(this.x, this.r * 0.96, this.z);
    this.phase += speed * dt * 0.75;
    const back = this.r + 1.1;
    this.kid.group.position.set(this.x - Math.sin(this.yaw) * back, 0, this.z - Math.cos(this.yaw) * back);
    this.kid.yaw = this.yaw;
    const swing = Math.sin(this.phase) * Math.min(1, speed / 9);
    if (this.outcome?.won) this.kid.dance(4, this.ending * 2.4, dt);
    else
      this.kid.take(
        pose({
          leftFront: 1.5,
          rightFront: 1.5,
          bend: 0.3,
          leftLeg: swing,
          rightLeg: -swing,
          y: Math.abs(swing) * 0.2,
        }),
        dt,
        22,
      );
    this.flakes.position.set(this.x, -((this.clock * 5) % 12), this.z);
    this.flakes.rotation.y = Math.sin(this.clock * 0.2) * 0.2;
    const away = 11 + this.r * 5;
    this.film(dt, [this.x, away * 0.72, this.z + away], [this.x, this.r * 1.2, this.z - 4], 5);
  }
}

export const create = (context: Context, selection: Selection) => new Snow(context, selection);
