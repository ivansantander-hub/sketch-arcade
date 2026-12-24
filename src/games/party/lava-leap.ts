import { type Mesh, SphereGeometry } from 'three';
import { Buddy, pose } from '../../engine/buddy';
import type { Context, Selection } from '../../engine/game';
import { seconds } from '../../engine/i18n';
import { Kit, light, LOUD } from '../../engine/kit';
import { clamp, lerp, random } from '../../engine/math';
import { type Flick, type Hand, Play, STILL } from '../../engine/play';
import { css, ground } from '../../engine/shapes';

const STEP = 5.4; // from one cushion to the next
const LANES = 5;
const LENGTH = [22, 30, 38];
const PATIENCE = [4, 2.8, 2]; // seconds before a cushion sinks
const COLORS = [0x36b5c9, 0xffc83d, 0x8e63ce, 0x5cc26a, 0xff7fae, 0x3f7fe0];

interface Cushion {
  mesh: Mesh;
  lane: number;
  row: number;
  /** Seconds that somebody has stood on it. */
  worn: number;
  sunk: number;
}

/** The living room floor is lava: hop from cushion to cushion up to the sofa. */
class Lava extends Play {
  private readonly rows: number;
  private readonly buddy = new Buddy({
    skin: 0xffd2a8,
    shirt: 0x3f8fe0,
    trousers: 0x3f8fe0,
    ears: 'hair',
    extra: 0x7a3b1c,
  });
  private readonly cushions: Cushion[] = [];
  private readonly path: { lane: number; row: number }[] = [];
  private readonly bubbles: Mesh;
  private lane = 2;
  private row = 0;
  private from = { x: 0, z: 0 };
  private hop = 1;
  private falling = 0;
  private safe = { lane: 2, row: 0 };
  private think = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    this.rows = LENGTH[level];
    const rnd = random(40 + level);
    this.build(rnd);
    const kit = new Kit();
    for (let i = 0; i < 130; i++)
      kit.add(
        new SphereGeometry(rnd.between(0.3, 1.1), 9, 6)
          .scale(1, 0.5, 1)
          .translate(rnd.between(-26, 26), 0, rnd.between(-this.rows * STEP - 14, 12)),
        rnd.pick([0xffd23f, 0xffa02e, 0xffe98a]),
      );
    this.bubbles = kit.build(LOUD);
    this.scene.add(this.bubbles, this.buddy.group);
    light(this.scene, 130, { sun: 0xfff0d0, ground: 0xff9050, fill: 2.1, detail: 2048 });
    context.stage.begin({
      width: 500,
      sky: { top: 0xffe9b8, low: 0xfff6dc, cloud: 0xffffff, haze: 320 },
      reveal: false,
      seed: 1,
    });
    this.reset();
  }

  private at(lane: number, row: number) {
    return { x: (lane - 2) * STEP, z: -row * STEP };
  }

  private build(rnd: ReturnType<typeof random>) {
    this.scene.add(
      ground(
        460,
        (c) => {
          c.fillStyle = '#f2541b';
          c.fillRect(-230, -230, 460, 460);
          for (let i = 0; i < 900; i++) {
            c.strokeStyle = css(rnd.pick([0xff8a1f, 0xffb52e, 0xd93a12, 0xff6a1a]));
            c.lineWidth = rnd.between(0.5, 2);
            c.beginPath();
            const x = rnd.between(-230, 230);
            const z = rnd.between(-230, 230);
            c.ellipse(x, z, rnd.between(2, 7), rnd.between(1, 3), rnd() * 3, 0, rnd.between(2, 6));
            c.stroke();
          }
        },
        2048,
      ),
    );
    let lane = 2;
    const wanted = new Set<string>(['2:0']);
    this.path.push({ lane, row: 0 });
    for (let row = 1; row < this.rows; row++) {
      this.path.push({ lane, row });
      wanted.add(`${lane}:${row}`);
      const next = clamp(lane + rnd.pick([-1, 0, 0, 1]), 0, LANES - 1);
      if (next !== lane) {
        lane = next;
        this.path.push({ lane, row });
        wanted.add(`${lane}:${row}`);
      }
      if (rnd() < 0.55 - this.level * 0.15) wanted.add(`${Math.floor(rnd() * LANES)}:${row}`);
    }
    for (const key of wanted) {
      const [l, r] = key.split(':').map(Number);
      const mesh = this.cushion(rnd);
      const { x, z } = this.at(l, r);
      mesh.position.set(x, 0, z);
      this.scene.add(mesh);
      this.cushions.push({ mesh, lane: l, row: r, worn: 0, sunk: 0 });
    }
    // the sofa at the end, and a room for giants around the lava
    const kit = new Kit();
    const end = -this.rows * STEP;
    kit.box(0, 0, end - 3, 32, 4, 11, 0xd9466a).box(0, 0, end - 9, 34, 12, 4, 0xb8345a);
    for (const s of [-1, 1])
      kit.box(s * 17, 0, end - 3, 4, 7, 13, 0xb8345a).box(s * 7.6, 4, end - 2.4, 14, 1.6, 9, 0xef6f8e);
    kit.box(0, -2, end - 26, 120, 64, 2, 0xffe2a6);
    for (const x of [-34, 34]) {
      kit
        .box(x, 20, end - 24.6, 18, 26, 0.6, 0xffffff)
        .box(x, 21, end - 24.2, 7.6, 24, 0.6, 0x8fd3f0)
        .box(x, 32, end - 24, 18, 1, 0.8, 0xffffff);
      kit.box(x - 11, 14, end - 23.6, 4, 36, 1, 0x36b5a0).box(x + 11, 14, end - 23.6, 4, 36, 1, 0x36b5a0);
    }
    for (const s of [-1, 1]) {
      kit.box(s * 60, -2, end / 2, 2, 64, this.rows * STEP + 70, s < 0 ? 0xffd98e : 0xffe6b4);
      for (let i = 0; i < this.rows / 3.4; i++) {
        const z = 6 - i * 19;
        const x = s * rnd.between(32, 44);
        const kind = i % 5;
        if (kind === 0)
          kit
            .tube(x, 0, z, 0.5, 0.5, 22, 0x6a4a3a)
            .tube(x, 0, z, 3.4, 4, 1.4, 0x6a4a3a)
            .tube(x, 21, z, 3.4, 7, 7, 0xffe98a);
        else if (kind === 1) {
          kit.box(x, 0, z, 9, 22, 12, 0x9c6238);
          for (let y = 0; y < 3; y++)
            for (let b = 0; b < 6; b++)
              kit.box(x - s * 4, 2 + y * 6.6, z - 4.6 + b * 1.8, 3, rnd.between(3.6, 5.4), 1.4, rnd.pick(COLORS));
        } else if (kind === 2)
          kit
            .tube(x, 0, z, 4, 3, 7, 0xd87a4a)
            .ball(x, 14, z, 7, 0x3f9d5a, 1.1)
            .ball(x + 3, 19, z + 2, 5, 0x5cc26a);
        else if (kind === 3) {
          kit.box(x, 9, z, 14, 1.4, 14, 0xb8784a);
          for (const a of [-1, 1]) for (const b of [-1, 1]) kit.box(x + a * 6, 0, z + b * 6, 1.3, 9, 1.3, 0x9c6238);
          kit.tube(x, 10.4, z, 2, 1.4, 5, 0x36b5c9);
        } else
          for (const [n, h] of [
            [0, 5],
            [1, 4.4],
            [2, 3.6],
          ] as const)
            kit.box(x, n * 4.6, z, h * 1.6, h, h * 1.6, COLORS[(i + n) % 6], n * 0.4);
        kit.box(s * 58.6, 24, z, 0.6, 11, 9, 0xffffff).box(s * 58.2, 25, z, 0.6, 9, 7, rnd.pick(COLORS));
      }
    }
    this.scene.add(kit.build());
  }

  private cushion(rnd: ReturnType<typeof random>) {
    const color = rnd.pick(COLORS);
    const kit = new Kit();
    const kind = Math.floor(rnd() * 4);
    if (kind === 0)
      kit
        .add(new SphereGeometry(2.3, 16, 8).scale(1, 0.32, 1).translate(0, 0.8, 0), color)
        .ball(0, 1.5, 0, 0.35, 0xffffff);
    else if (kind === 1) kit.box(0, 0.2, 0, 4, 1.1, 4, color, 0.1).box(0, 0.5, 0, 4.2, 0.35, 4.2, 0xffffff, 0.1);
    else if (kind === 2)
      kit.box(0, 0.2, 0, 3.6, 0.9, 4.2, color, -0.12).box(0.1, 0.35, 0, 3.5, 0.6, 4, 0xffffff, -0.12);
    else kit.tube(0, 0.2, 0, 2.2, 2.2, 1.1, color).ring(0, 1.3, 0, 1.4, 0.16, 0xffffff);
    return kit.build(LOUD);
  }

  protected begin() {
    for (const c of this.cushions) c.worn = c.sunk = 0;
    this.lane = 2;
    this.row = 0;
    this.safe = { lane: 2, row: 0 };
    this.from = this.at(2, 0);
    this.hop = 1;
    this.falling = this.think = 0;
  }

  hud() {
    return [`${this.row}/${this.rows}`, this.hearts(), seconds(this.clock)];
  }

  private find(lane: number, row: number) {
    return this.cushions.find((c) => c.lane === lane && c.row === row && c.sunk < 0.5);
  }

  protected pilot(dt: number): Hand {
    this.think += dt;
    if (this.hop < 1 || this.falling || this.think < 0.32) return STILL;
    this.think = 0;
    const i = this.path.findLastIndex((p) => p.lane === this.lane && p.row === this.row);
    const next = this.path[i + 1];
    if (!next) return { ...STILL, flick: 'up' };
    const flick: Flick = next.row > this.row ? 'up' : next.lane < this.lane ? 'left' : 'right';
    return { ...STILL, flick };
  }

  protected step(dt: number) {
    const { flick } = this.hand;
    if (flick && this.hop >= 1 && !this.falling && !this.outcome) {
      this.from = this.at(this.lane, this.row);
      const lane = this.lane + (flick === 'left' ? -1 : flick === 'right' ? 1 : 0);
      const row = this.row + (flick === 'up' ? 1 : flick === 'down' ? -1 : 0);
      if (lane >= 0 && lane < LANES && row >= 0) {
        this.lane = lane;
        this.row = row;
        this.hop = 0;
        this.tone(330, 0.16, 0.1, 'sine', 620);
      }
    }
    if (this.hop < 1) {
      this.hop = Math.min(1, this.hop + dt * 3.6);
      if (this.hop === 1) this.land();
    }
    for (const c of this.cushions) {
      const here = c.lane === this.lane && c.row === this.row && this.hop === 1 && !this.outcome && !this.falling;
      if (here && c.row > 0) c.worn += dt;
      const limit = PATIENCE[this.level];
      if (c.worn > limit) c.sunk = Math.min(1, c.sunk + dt * 2);
      else if (!here) c.worn = Math.max(0, c.worn - dt * 0.4);
      if (here && c.sunk > 0.5) this.burn();
      const shake = c.worn > limit * 0.55 ? Math.sin(this.clock * 40) * 0.08 : 0;
      c.mesh.position.y =
        -c.sunk * 2.6 -
        (here ? 0.25 + (c.worn / limit) * 0.4 : 0) +
        Math.sin(this.clock * 1.6 + c.lane * 2 + c.row) * 0.12;
      c.mesh.rotation.z = shake;
    }
    if (this.falling) {
      this.falling += dt;
      if (this.falling > 0.9 && !this.outcome) {
        this.falling = 0;
        this.lane = this.safe.lane;
        this.row = this.safe.row;
        for (const c of this.cushions) if (Math.abs(c.row - this.row) < 3) c.worn = c.sunk = 0;
      }
    }
    this.pose(dt);
  }

  private land() {
    if (this.row >= this.rows) {
      this.finish(true, { en: 'Safe on the sofa!', es: '¡A salvo en el sofá!' }, this.clock);
      return;
    }
    if (!this.find(this.lane, this.row)) return this.burn();
    this.safe = { lane: this.lane, row: this.row };
    this.tone(170, 0.1, 0.12, 'triangle', 120);
    this.rumble(50, 0.3);
  }

  private burn() {
    if (this.falling) return;
    this.falling = 0.01;
    this.noise(0.5, 0.14, 500);
    this.say({ en: 'Hot, hot, hot!', es: '¡Quema, quema!' });
    if (this.hurt()) this.finish(false, { en: 'Toasted socks', es: 'Medias tostadas' }, this.clock);
  }

  private pose(dt: number) {
    const to = this.at(this.lane, this.row);
    const x = lerp(this.from.x, to.x, this.hop);
    const z = lerp(this.from.z, to.z, this.hop);
    const up = Math.sin(this.hop * Math.PI);
    const cushion = this.cushions.find((c) => c.lane === this.lane && c.row === this.row);
    const floor = this.row >= this.rows ? 5.6 : 1.4 + (cushion?.mesh.position.y ?? 0);
    const yelp = this.falling ? Math.sin(Math.min(1, this.falling * 1.5) * Math.PI) * 5 : 0;
    this.buddy.group.position.set(
      this.falling ? to.x : x,
      (this.falling ? 0 : lerp(1.4, floor, this.hop)) + up * 3.2 + yelp,
      this.falling ? to.z : z,
    );
    this.buddy.yaw = this.outcome?.won ? 0 : Math.PI;
    if (this.outcome?.won) this.buddy.dance(4, this.ending * 2.4, dt);
    else if (this.falling)
      this.buddy.take(
        pose({
          leftOut: 2.6 + Math.sin(this.falling * 40) * 0.4,
          rightOut: 2.6 - Math.sin(this.falling * 40) * 0.4,
          leftLeg: 1,
          rightLeg: -0.4,
        }),
        dt,
      );
    else
      this.buddy.take(
        up > 0.05
          ? pose({ leftOut: 2.2, rightOut: 2.2, leftLeg: 0.9, rightLeg: -0.7, tall: 1.08 })
          : pose({ leftOut: 0.6, rightOut: 0.6, tall: 0.93 + 0.05 * Math.sin(this.clock * 6) }),
        dt,
      );
    this.bubbles.position.y = Math.sin(this.clock * 1.3) * 0.3 - 0.1;
    const { x: bx, z: bz } = this.buddy.group.position;
    this.film(dt, [bx * 0.6, 14.5, bz + 17], [bx * 0.75, 1.5, bz - 8], 4);
  }
}

export const create = (context: Context, selection: Selection) => new Lava(context, selection);
