import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import type { Context, GameModule, Result, Session } from '../engine/game';
import { currentLanguage, integer } from '../engine/i18n';
import { PAD } from '../engine/input';
import { Kit, LOUD, dispose, light, loud } from '../engine/kit';
import { clamp, ease, random, smooth, TAU } from '../engine/math';

const HALF = 14; // half the width of the river
const ROW = 27; // distance between obstacles
const PIECE = ROW * 3;
const GOAL = 1900;
const LIVES = 3;

/** The river bends; everything is placed around this line. The fish swims towards -z. */
const middle = (d: number) => 26 * Math.sin(d * 0.0085) + 13 * Math.sin(d * 0.021 + 1);

interface Thing {
  kind: 'rock' | 'log' | 'lantern';
  d: number;
  x: number;
  r: number;
  mesh?: Mesh;
  used: boolean;
}
interface Piece {
  index: number;
  group: Group;
  things: Thing[];
}

class River implements Session {
  readonly scene = new Scene();
  autopilot = false;
  demo = false;
  result: Result | undefined;
  private readonly world = new Group();
  private readonly fish: Mesh[] = [];
  private readonly koi = new Group();
  private readonly whiskers = new Group();
  private readonly gate: Mesh;
  private pieces: Piece[] = [];
  private d = 0;
  private x = 0;
  private side = 0;
  private height = 0;
  private rise = 0;
  private speed = 0;
  private lives = LIVES;
  private lanterns = 0;
  private safe = 0;
  private ending = 0;
  private lost = false;
  private clock = 0;
  private trail: Vector3[] = [];

  constructor(private readonly context: Context) {
    this.scene.add(this.world, this.koi);
    const water = new Mesh(
      new PlaneGeometry(900, 900).rotateX(-Math.PI / 2).translate(0, -0.3, -300),
      new MeshLambertMaterial({ color: 0xdfe2dc }),
    );
    water.receiveShadow = true;
    this.scene.add(water);
    this.buildKoi();
    const gate = new Kit();
    for (const s of [-1, 1]) gate.tube(s * 17, -2, 0, 1.5, 1.9, 34, 0xd8351f, 14).box(s * 17, -1, 0, 5, 4, 5, 0x55524e);
    gate
      .box(0, 31, 0, 50, 2.6, 3.4, 0xd8351f)
      .box(0, 24, 0, 40, 2, 2.4, 0xd8351f)
      .box(0, 34, 0, 56, 1.6, 5, 0x2a2826)
      .box(0, 26, 0, 4, 5, 1.4, 0xe7b23c);
    this.gate = gate.build(LOUD);
    this.world.add(this.gate);
    light(this.scene, 110, { sun: 0xffffff, power: 2.1, sky: 0xffffff, ground: 0xd8d4cc, fill: 1.9, detail: 2048 });
    context.stage.begin({
      width: 400,
      sky: { top: 0xe9e4d6, low: 0xf6f1e4, cloud: 0xc9c5ba, haze: 150 },
      reveal: false,
      seed: 8,
    });
    this.reset();
  }

  private buildKoi() {
    const red = 0xd8351f;
    const white = 0xfff8ec;
    const sizes = [0.9, 1.2, 1.3, 1.24, 1.08, 0.86, 0.62, 0.4, 0.3, 0.28, 0.26, 0.24, 0.22, 0.2];
    sizes.forEach((size, i) => {
      const kit = new Kit();
      kit.add(new SphereGeometry(size, 16, 10).scale(1, 0.86, 1.25), [1, 2, 5, 9, 12].includes(i) ? red : white);
      if (i === 0) {
        for (const s of [-1, 1]) kit.ball(s * 0.62, 0.36, -0.5, 0.2, 0x141316);
        kit.ball(0, 0.5, -0.2, 0.5, red, 0.6);
      }
      if (i === 2)
        for (const s of [-1, 1])
          kit.add(
            new ConeGeometry(0.75, 2.4, 6)
              .scale(1, 1, 0.12)
              .rotateX(Math.PI / 2)
              .rotateY(s * 0.9)
              .translate(s * 1.7, -0.2, 0.7),
            white,
          );
      if (i > 1 && i < 6) kit.add(new ConeGeometry(0.5, 1.1, 5).scale(0.15, 1, 1).translate(0, size + 0.2, 0.3), red);
      const mesh = kit.build(LOUD);
      this.fish.push(mesh);
      this.koi.add(mesh);
    });
    const tail = new Mesh(new ConeGeometry(1.6, 3, 6).scale(0.1, 1, 1).rotateX(-Math.PI / 2), loud(red));
    this.fish.push(tail);
    this.koi.add(tail);
    // they grow at the end, when the koi becomes a dragon
    for (const s of [-1, 1]) {
      const whisker = new Mesh(
        new TorusGeometry(2.2, 0.09, 6, 20, 2).rotateY(s * 1.1).translate(s * 0.7, -1.4, -0.8),
        loud(0xe7b23c),
      );
      const horn = new Mesh(new ConeGeometry(0.22, 2, 8).rotateX(0.9).translate(s * 0.5, 1.4, 0.4), loud(0xe7b23c));
      this.whiskers.add(whisker, horn);
    }
    this.fish[0].add(this.whiskers);
  }

  // ---------- the banks and what floats in the river

  private piece(index: number): Piece {
    const rnd = random(index * 131 + 7);
    const kit = new Kit();
    const things: Thing[] = [];
    const start = index * PIECE;
    const put = (d: number, x: number, make: (k: Kit) => void, y = 0, turn = 0, scale = 1) =>
      kit.place(middle(d) + x, y, -(d - start), turn, scale, make);
    for (const s of [-1, 1]) {
      for (let d = start; d < start + PIECE; d += 9) {
        const r = rnd.between(6, 10);
        put(d, s * (HALF + r * 0.72 + rnd.between(0, 2)), (k) =>
          k.add(
            new SphereGeometry(r, 9, 7).scale(1, rnd.between(0.3, 0.55), 1.2),
            rnd.pick([0x8f8d86, 0x77766f, 0xa5a298]),
          ),
        );
        if (rnd() > 0.35) this.bamboo(put, rnd, d, s * rnd.between(HALF + 9, HALF + 22));
      }
      for (let i = 0; i < 3; i++) {
        const tall = rnd.between(40, 120);
        const x = s * rnd.between(62, 150);
        put(start + rnd() * PIECE, x, (k) =>
          k.add(
            new CylinderGeometry(rnd.between(2, 9), rnd.between(20, 36), tall, 8, 3).translate(0, tall / 2 - 4, 0),
            rnd.pick([0x5e5d5a, 0x77756f, 0x8c8a83]),
          ),
        );
      }
      if (rnd() > 0.55) put(start + rnd() * PIECE, s * rnd.between(32, 42), (k) => this.pagoda(k), 2, rnd() * 2);
      if (rnd() > 0.4) put(start + rnd() * PIECE, s * rnd.between(23, 29), (k) => this.pine(k, rnd), 2, rnd() * 6);
    }
    for (let i = 0; i < 9; i++) {
      const s = rnd() > 0.5 ? 1 : -1;
      put(start + rnd() * PIECE, s * rnd.between(HALF - 3, HALF + 1), (k) => {
        k.tube(0, -0.1, 0, 1.7, 1.7, 0.2, 0x6f7f68, 14);
        if (rnd() > 0.5)
          for (let p = 0; p < 6; p++)
            k.add(
              new SphereGeometry(0.6, 8, 6).scale(0.6, 1.2, 0.5).rotateZ(0.6).rotateY(p).translate(0, 0.7, 0),
              0xd99a9a,
            );
      });
    }
    for (let row = 0; row < 3; row++) {
      const d = start + (row + 0.5) * ROW;
      if (d < 70 || d > GOAL - 40) continue;
      this.row(d, rnd, things, put);
    }
    const group = new Group();
    group.add(kit.build());
    for (const thing of things) {
      if (thing.kind !== 'lantern') continue;
      const lantern = new Kit();
      lantern
        .ball(0, 0, 0, 1.25, 0xe7b23c, 1.05)
        .tube(0, 1, 0, 0.6, 0.6, 0.5, 0x2a2826, 10)
        .tube(0, -1.5, 0, 0.6, 0.6, 0.4, 0x2a2826, 10)
        .box(0, -3, 0, 0.16, 1.5, 0.16, 0xd8351f);
      thing.mesh = lantern.build(LOUD);
      group.add(thing.mesh);
    }
    this.world.add(group);
    return { index, group, things };
  }

  private bamboo(
    put: (d: number, x: number, make: (k: Kit) => void) => void,
    rnd: ReturnType<typeof random>,
    d: number,
    x: number,
  ) {
    put(d, x, (k) => {
      for (let i = 0; i < 4; i++) {
        const h = rnd.between(16, 34);
        const bx = rnd.between(-3, 3);
        const bz = rnd.between(-3, 3);
        k.add(
          new CylinderGeometry(0.28, 0.4, h, 6)
            .translate(0, h / 2, 0)
            .rotateZ(rnd.between(-0.12, 0.12))
            .translate(bx, 0, bz),
          0x77806e,
        );
        for (let l = 0; l < 6; l++)
          k.add(
            new ConeGeometry(0.55, 4, 4)
              .scale(1, 1, 0.2)
              .rotateZ(rnd.between(1.2, 2.4))
              .rotateY(rnd() * TAU)
              .translate(bx, h * rnd.between(0.55, 1), bz),
            0x5d6656,
          );
      }
    });
  }
  private pagoda(k: Kit) {
    for (let i = 0; i < 4; i++) {
      const w = 11 - i * 2;
      k.box(0, i * 7, 0, w, 5, w, 0xd6d0c2).add(
        new ConeGeometry(w * 1.05, 3.4, 4).rotateY(Math.PI / 4).translate(0, i * 7 + 6.2, 0),
        0x34322f,
      );
      for (const x of [-0.3, 0, 0.3]) k.box(x * w, i * 7 + 1, w / 2, w * 0.13, 3, 0.2, 0x8a3a2a);
    }
    k.cone(0, 28, 0, 0.5, 6, 0x34322f, 6);
  }
  private pine(k: Kit, rnd: ReturnType<typeof random>) {
    k.add(new CylinderGeometry(0.7, 1.5, 15, 7).translate(0, 7, 0).rotateZ(0.3), 0x3a3633);
    for (let i = 0; i < 6; i++)
      k.ball(-4 + rnd.between(-6, 6), 11 + i * 1.5, rnd.between(-4, 4), rnd.between(3, 5), 0x4d5349, 0.32);
  }

  /** One row of obstacles always leaves a way through, or asks for a leap. */
  private row(
    d: number,
    rnd: ReturnType<typeof random>,
    things: Thing[],
    put: (d: number, x: number, make: (k: Kit) => void) => void,
  ) {
    const hard = clamp(d / GOAL, 0, 1);
    const kind = rnd();
    const lantern = (x: number, at = d) => things.push({ kind: 'lantern', d: at, x, r: 2.6, used: false });
    if (kind < 0.24) {
      put(d, 0, (k) => {
        k.add(new CylinderGeometry(1.1, 1.3, HALF * 2 + 6, 12).rotateZ(Math.PI / 2).translate(0, 0.4, 0), 0x4a4540);
        for (const x of [-8, 1, 9])
          k.add(new CylinderGeometry(0.2, 0.4, 3, 6).rotateX(0.7).translate(x, 1.6, 0.8), 0x4a4540);
      });
      things.push({ kind: 'log', d, x: 0, r: HALF, used: false });
      if (rnd() > 0.3) lantern(rnd.between(-7, 7));
      return;
    }
    const gap = rnd.between(-HALF + 5, HALF - 5);
    const open = 5.4 - hard * 1.3;
    for (let x = -HALF + 2; x <= HALF - 2; x += 5.2) {
      if (Math.abs(x - gap) < open + 1.6 || rnd() > 0.62 + hard * 0.34) continue;
      const r = rnd.between(1.9, 2.9);
      put(d, x, (k) =>
        k.add(
          new SphereGeometry(r * 1.12, 8, 6).scale(1, rnd.between(0.9, 1.7), 1).rotateY(rnd() * 3),
          rnd.pick([0x3c3a38, 0x55524e, 0x2f2d2c]),
        ),
      );
      things.push({ kind: 'rock', d, x, r, used: false });
    }
    if (rnd() > 0.35) lantern(gap);
    if (rnd() > 0.55) lantern(gap * 0.6, d + ROW / 2);
  }

  reset() {
    for (const piece of this.pieces) this.remove(piece);
    this.pieces = [];
    this.d = this.side = this.height = this.rise = this.lanterns = this.safe = this.ending = this.clock = 0;
    this.speed = 24;
    this.lives = LIVES;
    this.lost = false;
    this.x = middle(0);
    this.result = undefined;
    this.trail = [];
    this.whiskers.visible = false;
    this.stock();
  }
  private remove(piece: Piece) {
    this.world.remove(piece.group);
    dispose(piece.group);
  }
  private stock() {
    const first = Math.max(0, Math.floor((this.d - 30) / PIECE));
    this.pieces = this.pieces.filter((piece) => {
      if (piece.index >= first) return true;
      this.remove(piece);
      return false;
    });
    for (let i = first; i < first + 5; i++)
      if (!this.pieces.some((piece) => piece.index === i)) this.pieces.push(this.piece(i));
  }

  private get points() {
    return Math.floor(this.d) + this.lanterns * 50;
  }
  hud() {
    return [
      integer(this.points),
      `${currentLanguage() === 'es' ? 'Faroles' : 'Lanterns'} ${this.lanterns}`,
      '●'.repeat(this.lives) + '○'.repeat(LIVES - this.lives),
    ];
  }

  update(dt: number) {
    const { input, sound, stage } = this.context;
    this.clock += dt;
    this.safe -= dt;
    const done = this.d >= GOAL;
    if (done || this.lost) this.ending += dt;
    let steer = input.x;
    let leap = input.hitKey('Space', 'ArrowUp', 'KeyW') || input.hitButton(PAD.A) || input.tap;
    if (this.autopilot || done) [steer, leap] = this.pilot();
    if (this.lost) this.speed += (0 - this.speed) * ease(2, dt);
    else this.speed += (24 + (this.d / GOAL) * 21 - this.speed) * ease(1.2, dt);
    const before = this.d;
    this.d += this.speed * dt;
    this.side = clamp(
      this.side + (steer * 21 - ((middle(this.d) - middle(before)) / Math.max(dt, 0.001)) * 0.55) * dt,
      -HALF + 1.6,
      HALF - 1.6,
    );
    this.x = middle(this.d) + this.side;
    if (leap && this.height === 0 && !this.lost) {
      this.rise = 19;
      if (!this.demo) sound.tone(300, 0.3, 0.1, 'sine', 0, 620);
    }
    if (this.height > 0 || this.rise > 0) {
      this.rise -= (done ? -4 : 42) * dt;
      this.height += this.rise * dt;
      if (this.height <= 0) {
        this.height = this.rise = 0;
        if (!this.demo) sound.noise(0.3, 0.12, 900);
      }
    }
    if (done) {
      this.whiskers.visible = true;
      this.rise = 8;
      if (this.ending > 3.6)
        this.result = {
          won: true,
          title: { en: 'The koi is a dragon!', es: '¡El koi es un dragón!' },
          score: this.points + this.lives * 200,
        };
      if (this.ending - dt <= 0) sound.chord([392, 494, 587, 784, 988], 0.14);
    } else if (!this.lost) this.touch();
    if (this.lost && this.ending > 1.6)
      this.result = { won: false, title: { en: 'The river won', es: 'Ganó el río' }, score: this.points };
    if (this.demo && (done || this.lost)) this.reset();
    this.stock();
    // the world moves and the fish stays, so shadows only need a small area
    this.world.position.set(-this.x * 0.6, 0, this.d);
    for (const piece of this.pieces) {
      piece.group.position.z = -piece.index * PIECE;
      for (const thing of piece.things) {
        thing.mesh?.position.set(
          middle(thing.d) + thing.x,
          (thing.used ? -50 : 2.6) + Math.sin(this.clock * 3 + thing.d) * 0.4,
          -(thing.d - piece.index * PIECE),
        );
      }
    }
    this.gate.position.set(middle(GOAL - 12), 0, -(GOAL - 12));
    this.pose(steer);
    stage.castShadows();
    if (!this.demo) sound.engine(70 + this.speed, 0.012, 'sine');
  }

  private touch() {
    const { input, sound } = this.context;
    for (const piece of this.pieces) {
      for (const thing of piece.things) {
        if (thing.used || Math.abs(thing.d - this.d) > (thing.kind === 'log' ? 1.6 : thing.r + 1)) continue;
        if (thing.kind === 'lantern') {
          if (Math.abs(thing.x - this.side) > 3.4) continue;
          thing.used = true;
          this.lanterns++;
          if (!this.demo) sound.chord([660, 880 + (this.lanterns % 5) * 60], 0.06, 0.1);
          continue;
        }
        const hit =
          thing.kind === 'log'
            ? this.height < 1.9
            : Math.hypot(thing.d - this.d, thing.x - this.side) < thing.r + 1 && this.height < thing.r * 1.4;
        if (!hit || this.safe > 0) continue;
        thing.used = thing.kind === 'log';
        this.safe = 1.6;
        this.lives--;
        this.speed *= 0.45;
        if (!this.demo) {
          sound.tone(110, 0.3, 0.22, 'square', 0, 50);
          input.rumble(280, 0.9);
        }
        if (this.lives <= 0) this.lost = true;
      }
    }
  }

  /** Looks for the way through the next row. */
  private pilot(): [number, boolean] {
    const ahead = this.pieces
      .flatMap((piece) => piece.things)
      .filter((thing) => thing.d > this.d - 1 && thing.d < this.d + 44);
    const next = Math.min(...ahead.filter((thing) => thing.kind !== 'lantern').map((thing) => thing.d));
    const row = ahead.filter((thing) => thing.d === next);
    let best = 0;
    let score = -Infinity;
    for (let x = -HALF + 2; x <= HALF - 2; x += 0.5) {
      const room = Math.min(
        6,
        ...row.filter((thing) => thing.kind === 'rock').map((thing) => Math.abs(thing.x - x) - thing.r),
      );
      const prize = ahead.some(
        (thing) => thing.kind === 'lantern' && Math.abs(thing.d - next) < 2 && Math.abs(thing.x - x) < 2,
      )
        ? 1
        : 0;
      const value = room * 2 + prize - Math.abs(x - this.side) * 0.12;
      if (value > score) [best, score] = [x, value];
    }
    const log = row.some((thing) => thing.kind === 'log') && next - this.d < this.speed * 0.36;
    return [clamp((best - this.side) * 0.6, -1, 1), log];
  }

  /** Each link of the body goes where the one before it was a moment ago. */
  private pose(steer: number) {
    const { camera } = this.context.stage;
    const x = this.x * 0.4;
    this.trail.unshift(new Vector3(x + Math.sin(this.clock * 9) * 0.35, this.height + 0.3, -this.d));
    if (this.trail.length > 160) this.trail.pop();
    let at = 0;
    this.fish.forEach((part, i) => {
      const back = i * (this.whiskers.visible ? 1.5 : i < 8 ? 0.92 : 0);
      while (at < this.trail.length - 2 && this.trail[at].z + this.d < back) at++;
      const p = this.trail[Math.min(at, this.trail.length - 1)];
      const last = i === this.fish.length - 1;
      part.visible = i < 8 || last || this.whiskers.visible;
      const wag = Math.sin(this.clock * 11 - i * 0.7) * 0.07 * i;
      part.position.set(
        p.x + wag,
        p.y + Math.sin(this.clock * 5 - i * 0.6) * 0.1,
        last ? (this.whiskers.visible ? back + 1 : 7.5) : back,
      );
      const lead = i ? this.fish[i - 1].position : part.position;
      part.rotation.set(
        i ? 0 : -this.rise * 0.02,
        i ? Math.atan2(lead.x - part.position.x, 1.4) * -1 : -steer * 0.4,
        0,
      );
    });
    this.koi.visible = this.safe <= 0 || Math.sin(this.clock * 40) > -0.2;
    camera.position.set(x * 0.85, 10.5 + this.height * 0.4, 19);
    camera.lookAt(x * 0.92, 3 + this.height * 0.5, -14);
    if (this.whiskers.visible) {
      const a = smooth(0, 3, this.ending);
      camera.position.set(x * 0.85 + a * 12, 10.5 + this.height * 0.8, 19 + a * 5);
      camera.lookAt(x, this.height, -4);
    }
  }
}

const game: GameModule = { create: (context) => new River(context) };
export const create = game.create;
