import {
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three';
import type { Context, GameModule, Result, Session } from '../engine/game';
import { currentLanguage, type Text } from '../engine/i18n';
import { PAD } from '../engine/input';
import { dispose, Kit, LOUD, light, loud } from '../engine/kit';
import { clamp, ease, mod, random, TAU, wrapAngle } from '../engine/math';

const BALL = 0.75;
const CUP = 1.25;
const FRICTION = 0.62;
const MAX_STROKES = 9;

type Spot = readonly [x: number, z: number];
export interface Hole {
  par: number;
  /** The edge of the green, in order. */
  edge: readonly Spot[];
  tee: Spot;
  cup: Spot;
  /** x, z, width, depth and turn of the things in the way. */
  blocks?: readonly (readonly [x: number, z: number, w: number, d: number, turn?: number])[];
  /** Bars that spin around their middle: x, z, length, turns per second. */
  spinners?: readonly (readonly [x: number, z: number, length: number, speed: number])[];
  posts?: readonly (readonly [x: number, z: number, r: number])[];
}

const COLORS = [0xf07a5a, 0xf6c744, 0x7cc7ea, 0x9fdc7c, 0xf29ac0, 0xc7a3f0];

export const HOLES: readonly Hole[] = [
  {
    par: 2,
    edge: [
      [-9, 30],
      [9, 30],
      [9, -30],
      [-9, -30],
    ],
    tee: [0, 23],
    cup: [0, -22],
    posts: [
      [-4, 0, 1.6],
      [4, -6, 1.6],
    ],
  },
  {
    par: 2,
    edge: [
      [-24, 28],
      [-8, 28],
      [-8, -10],
      [26, -10],
      [26, -28],
      [-24, -28],
    ],
    tee: [-16, 21],
    cup: [18, -19],
    blocks: [[-20.5, -24.5, 14, 2, 0.785]],
  },
  {
    par: 3,
    edge: [
      [-26, 28],
      [-10, 28],
      [-10, -12],
      [10, -12],
      [10, 28],
      [26, 28],
      [26, -28],
      [-26, -28],
    ],
    tee: [-18, 21],
    cup: [18, 20],
    blocks: [
      [-22.5, -24.5, 14, 2, 0.785],
      [22.5, -24.5, 14, 2, -0.785],
    ],
  },
  {
    par: 3,
    edge: [
      [-13, 32],
      [13, 32],
      [13, -32],
      [-13, -32],
    ],
    tee: [0, 26],
    cup: [0, -25],
    blocks: [
      [-6, 12, 14, 2.4],
      [6, -2, 14, 2.4],
      [-6, -15, 14, 2.4],
    ],
  },
  {
    par: 2,
    edge: [
      [-12, 32],
      [12, 32],
      [12, -32],
      [-12, -32],
    ],
    tee: [0, 26],
    cup: [0, -25],
    spinners: [
      [0, 6, 19, 0.16],
      [0, -13, 19, -0.22],
    ],
  },
  {
    par: 3,
    edge: [
      [0, 32],
      [22, 24],
      [32, 0],
      [22, -24],
      [0, -32],
      [-22, -24],
      [-32, 0],
      [-22, 24],
    ],
    tee: [0, 25],
    cup: [0, -4],
    blocks: [
      [0, 5, 17, 2],
      [-9, -3, 2, 14],
      [9, -3, 2, 14],
    ],
  },
  {
    par: 4,
    edge: [
      [-32, 30],
      [-18, 30],
      [-18, 8],
      [0, 8],
      [0, 30],
      [32, 30],
      [32, 14],
      [14, 14],
      [14, -8],
      [32, -8],
      [32, -28],
      [-32, -28],
    ],
    tee: [-25, 24],
    cup: [25, 22],
    blocks: [
      [-28.5, -24.5, 14, 2, 0.785],
      [7, -14, 2, 12],
    ],
    posts: [[-12, -10, 2.4]],
  },
  {
    par: 3,
    edge: [
      [-15, 34],
      [15, 34],
      [15, -34],
      [-15, -34],
    ],
    tee: [0, 28],
    cup: [0, -28],
    posts: [
      [-9, 14, 1.7],
      [0, 14, 1.7],
      [9, 14, 1.7],
      [-4.5, 5, 1.7],
      [4.5, 5, 1.7],
      [-9, -4, 1.7],
      [0, -4, 1.7],
      [9, -4, 1.7],
    ],
    spinners: [[0, -17, 23, 0.2]],
  },
  {
    par: 4,
    edge: [
      [-34, 30],
      [34, 30],
      [34, -30],
      [-34, -30],
      [-34, 12],
      [16, 12],
      [16, -12],
      [-16, -12],
      [-16, -4],
      [6, -4],
      [6, 4],
      [-34, 4],
    ].map(([x, z]) => [x, z] as const),
    tee: [-27, 21],
    cup: [-11, -8],
    posts: [
      [25, 14, 1.8],
      [25, -14, 1.8],
    ],
    spinners: [[25, 0, 12, 0.2]],
  },
];

interface Wall {
  ax: number;
  az: number;
  bx: number;
  bz: number;
}
interface State {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

/** The rules of the ball, without any drawing, so that the autopilot can try shots in its head. */
export class Green {
  readonly walls: Wall[] = [];
  private readonly field: Float32Array;
  private readonly size = 72;

  constructor(readonly hole: Hole) {
    const chain = (points: readonly Spot[]) =>
      points.forEach(([ax, az], i) =>
        this.walls.push({ ax, az, bx: points[(i + 1) % points.length][0], bz: points[(i + 1) % points.length][1] }),
      );
    chain(hole.edge);
    for (const [x, z, w, d, turn = 0] of hole.blocks ?? []) {
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      chain(
        (
          [
            [-w / 2, -d / 2],
            [w / 2, -d / 2],
            [w / 2, d / 2],
            [-w / 2, d / 2],
          ] as const
        ).map(([u, v]) => [x + u * c + v * s, z - u * s + v * c] as const),
      );
    }
    this.field = this.measure();
  }

  /** Moves the ball. Returns true when it falls in the cup. */
  step(b: State, time: number, dt: number, bounce?: (speed: number) => void) {
    const pieces = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vz) * dt) / 0.4));
    const h = dt / pieces;
    for (let i = 0; i < pieces; i++) {
      b.x += b.vx * h;
      b.z += b.vz * h;
      for (const w of this.walls) this.hit(b, w, BALL, 0, 0, bounce);
      for (const [x, z, length, speed] of this.hole.spinners ?? []) {
        const a = time * speed * TAU;
        const u = (Math.cos(a) * length) / 2;
        const v = (Math.sin(a) * length) / 2;
        const spin = speed * TAU;
        this.hit(
          b,
          { ax: x - u, az: z - v, bx: x + u, bz: z + v },
          BALL + 0.7,
          -(b.z - z) * spin,
          (b.x - x) * spin,
          bounce,
        );
      }
      for (const [x, z, r] of this.hole.posts ?? [])
        this.hit(b, { ax: x, az: z, bx: x, bz: z }, BALL + r, 0, 0, bounce);
      const speed = Math.hypot(b.vx, b.vz);
      if (Math.hypot(b.x - this.hole.cup[0], b.z - this.hole.cup[1]) < CUP && speed < 21) return true;
      const slow = Math.max(0, speed - (speed * FRICTION + 2.4) * h);
      b.vx *= slow / (speed || 1);
      b.vz *= slow / (speed || 1);
    }
    return false;
  }

  private hit(b: State, w: Wall, reach: number, pushX: number, pushZ: number, bounce?: (speed: number) => void) {
    const dx = w.bx - w.ax;
    const dz = w.bz - w.az;
    const f = clamp(((b.x - w.ax) * dx + (b.z - w.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const nx = b.x - (w.ax + dx * f);
    const nz = b.z - (w.az + dz * f);
    const d = Math.hypot(nx, nz) || 0.001;
    if (d >= reach) return;
    b.x += (nx / d) * (reach - d);
    b.z += (nz / d) * (reach - d);
    const into = ((b.vx - pushX) * nx + (b.vz - pushZ) * nz) / d;
    if (into >= 0) return;
    b.vx -= (nx / d) * into * 1.78;
    b.vz -= (nz / d) * into * 1.78;
    bounce?.(-into);
  }

  /** Walking distance to the cup from every corner of the green. */
  private measure() {
    const n = this.size;
    const field = new Float32Array(n * n).fill(999);
    const at = (v: number) => clamp(Math.round(v + n / 2), 0, n - 1);
    const queue = [at(this.hole.cup[0]) + at(this.hole.cup[1]) * n];
    field[queue[0]] = 0;
    for (let i = 0; i < queue.length; i++) {
      const cell = queue[i];
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const x = (cell % n) + dx;
        const z = Math.floor(cell / n) + dz;
        if (x < 0 || z < 0 || x >= n || z >= n || field[x + z * n] < 999) continue;
        const here = { x: x - n / 2, z: z - n / 2 };
        if (this.walls.some((w) => this.away(here, w) < 0.9)) continue;
        field[x + z * n] = field[cell] + 1;
        queue.push(x + z * n);
      }
    }
    return field;
  }
  private away(p: { x: number; z: number }, w: Wall) {
    const dx = w.bx - w.ax;
    const dz = w.bz - w.az;
    const f = clamp(((p.x - w.ax) * dx + (p.z - w.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.hypot(p.x - w.ax - dx * f, p.z - w.az - dz * f);
  }
  distance(x: number, z: number) {
    const n = this.size;
    const at = (v: number) => clamp(Math.round(v + n / 2), 0, n - 1);
    return Math.min(
      this.field[at(x) + at(z) * n],
      this.field[at(x + 1) + at(z) * n],
      this.field[at(x - 1) + at(z) * n],
      this.field[at(x) + at(z + 1) * n],
      this.field[at(x) + at(z - 1) * n],
    );
  }

  /** Tries many shots and keeps the one that ends nearest to the cup. */
  plan(x: number, z: number, time: number, tries = 170) {
    let best = { angle: 0, power: 0.5, left: Infinity };
    for (let i = 0; i < tries; i++) {
      const angle = (i / tries) * TAU * 7;
      const power = 0.18 + 0.82 * mod(i * 0.618, 1);
      const ball = { x, z, ...launch(angle, power) };
      let left = Infinity;
      for (let s = 0; s < 420; s++) {
        if (this.step(ball, time + s / 50, 1 / 50)) {
          left = -10 + s * 0.005;
          break;
        }
        if (Math.hypot(ball.vx, ball.vz) < 0.1) break;
      }
      left = Math.min(left, this.distance(ball.x, ball.z));
      if (left < best.left) best = { angle, power, left };
    }
    return best;
  }
}
export const launch = (angle: number, power: number) => ({
  vx: -Math.sin(angle) * (5 + power * 52),
  vz: -Math.cos(angle) * (5 + power * 52),
});

class Golf implements Session {
  readonly scene = new Scene();
  autopilot = false;
  demo = false;
  result: Result | undefined;
  private readonly ball: Mesh;
  private readonly dots: Mesh[];
  private readonly flag: Mesh;
  private course = new Group();
  private spinners: Mesh[] = [];
  private green = new Green(HOLES[0]);
  private index = 0;
  private strokes = 0;
  private total = 0;
  private state: State = { x: 0, z: 0, vx: 0, vz: 0 };
  private phase: 'aim' | 'load' | 'roll' | 'sunk' | 'end' = 'aim';
  private angle = 0;
  private view = 0;
  private power = 0;
  private load = 0;
  private clock = 0;
  private wait = 0;
  private words = '';
  private snap = true;
  private readonly goal = new Vector3();
  private readonly look = new Vector3();

  constructor(private readonly context: Context) {
    this.board();
    this.ball = new Mesh(new SphereGeometry(BALL, 20, 14), loud(0xffffff));
    this.dots = Array.from(
      { length: 9 },
      () => new Mesh(new ConeGeometry(0.42, 1.2, 4).rotateX(-Math.PI / 2), loud(0xf6c744)),
    );
    const flag = new Kit().tube(0, 0, 0, 0.14, 0.14, 11, 0xffffff, 8);
    flag.add(
      new ConeGeometry(1.6, 4, 3)
        .rotateZ(-Math.PI / 2)
        .scale(1, 1, 0.08)
        .translate(1.9, 9.4, 0),
      0xf07a5a,
    );
    this.flag = flag.build(LOUD);
    this.scene.add(this.ball, this.flag, this.course, ...this.dots);
    light(this.scene, 100, { sun: 0xffffff, power: 1.6, sky: 0xffffff, ground: 0x9fb3a8, fill: 1.5, detail: 2048 });
    context.stage.begin({
      width: 400,
      sky: { top: 0x24382f, low: 0x2f4a3e, cloud: 0xdfe8dc, haze: 300 },
      reveal: false,
      seed: 2,
    });
    this.reset();
  }

  /** The lesson of the day, and what the teacher left behind. */
  private board() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 2048;
    const c = canvas.getContext('2d');
    if (!c) throw new Error('This browser has no 2D canvas');
    const rnd = random(12);
    c.fillStyle = '#22302a';
    c.fillRect(0, 0, 2048, 2048);
    const colors = ['#f1efe4', '#f6c744', '#7cc7ea', '#f29ac0', '#9fdc7c'];
    const notes = [
      'a² + b² = c²',
      'E = mc²',
      '7 × 8 = 56',
      'π ≈ 3.1416',
      'ƒ(x) = sin x',
      '1, 1, 2, 3, 5, 8…',
      '√2',
      'Δv = g·t',
      'H₂O',
      '∑ 1/n²',
      '12 ÷ 4 = 3',
      'x = −b ± √…',
    ];
    notes.concat(notes).forEach((note, i) => {
      const a = i * 2.4;
      const r = 330 + (i % 6) * 115;
      c.save();
      c.translate(1024 + Math.cos(a) * r, 1024 + Math.sin(a) * r);
      c.rotate(rnd.between(-0.3, 0.3));
      c.fillStyle = colors[i % colors.length];
      c.font = `${rnd.between(50, 88)}px "Cabin Sketch", sans-serif`;
      c.textAlign = 'center';
      c.fillText(note, 0, 0);
      c.restore();
    });
    c.lineWidth = 6;
    for (let i = 0; i < 26; i++) {
      const a = i * 1.9;
      const r = 300 + (i % 5) * 140;
      const x = 1024 + Math.cos(a) * r;
      const y = 1024 + Math.sin(a) * r;
      c.strokeStyle = colors[(i + 2) % colors.length];
      c.beginPath();
      if (i % 4 === 0) c.arc(x, y, 34, 0, TAU);
      else if (i % 4 === 1)
        for (let k = 0; k <= 10; k++)
          c.lineTo(
            x + Math.sin((k * TAU) / 5 / 2) * (k % 2 ? 18 : 42),
            y - Math.cos((k * TAU) / 5 / 2) * (k % 2 ? 18 : 42),
          );
      else if (i % 4 === 2) c.rect(x - 30, y - 30, 60, 60);
      else for (let k = 0; k < 40; k++) c.lineTo(x + k * 3, y + Math.sin(k * 0.4) * 24);
      c.stroke();
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 16;
    const floor = new Mesh(
      new PlaneGeometry(260, 260).rotateX(-Math.PI / 2).translate(0, -0.35, 0),
      new MeshLambertMaterial({ map }),
    );
    floor.receiveShadow = true;
    this.scene.add(floor);
    const kit = new Kit();
    for (let i = 0; i < 16; i++) {
      const a = i * 0.393 + 0.2;
      const r = 56 + (i % 3) * 13;
      kit.place(Math.cos(a) * r, 0, Math.sin(a) * r, a * 2, 1, (k) => {
        if (i % 5 === 0) k.box(0, 0, 0, 22, 5, 9, 0x8a6a4a).box(0, 5, 0, 22, 3, 9, 0xe9e4d4);
        else if (i % 5 === 1)
          k.ball(0, 6, 0, 6.4, 0xf07a5a, 0.9)
            .tube(0, 11, 0, 0.4, 0.5, 4, 0x8a6a4a, 6)
            .ball(2.2, 13, 0, 1.6, 0x9fdc7c, 0.4);
        else if (i % 5 === 2)
          for (const [n, h] of [
            [0, 3],
            [1, 6.2],
            [2, 9],
          ] as const)
            k.box(n, h - 3, 0, 16 - n * 2, 3, 11, COLORS[(i + n) % 6], n * 0.2);
        else if (i % 5 === 3)
          k.tube(0, 0, 0, 5, 5, 11, 0x7cc7ea)
            .add(new CylinderGeometry(0.7, 0.7, 15, 6).rotateZ(0.2).translate(-1, 12, 0), 0xf6c744)
            .add(new CylinderGeometry(0.7, 0.7, 14, 6).rotateZ(-0.25).translate(2, 12, 1), 0xf29ac0);
        else k.add(new CylinderGeometry(1.6, 1.6, 17, 14).rotateZ(Math.PI / 2).translate(0, 1.6, 0), COLORS[i % 6]);
      });
    }
    this.scene.add(kit.build());
  }

  reset() {
    this.index = this.total = this.clock = 0;
    this.result = undefined;
    this.open();
  }

  private open() {
    this.scene.remove(this.course);
    dispose(this.course);
    this.course = new Group();
    const hole = HOLES[this.index];
    this.green = new Green(hole);
    const color = COLORS[this.index % COLORS.length];
    const lawn = new Shape();
    hole.edge.forEach(([x, z], i) => (i ? lawn.lineTo(x, -z) : lawn.moveTo(x, -z)));
    const grass = new Mesh(
      new ShapeGeometry(lawn).rotateX(-Math.PI / 2).translate(0, -0.32, 0),
      new MeshLambertMaterial({ color: new Color(color).multiplyScalar(0.34) }),
    );
    grass.receiveShadow = true;
    this.course.add(grass);
    const kit = new Kit();
    for (const w of this.green.walls) {
      const length = Math.hypot(w.bx - w.ax, w.bz - w.az);
      kit.place((w.ax + w.bx) / 2, 0, (w.az + w.bz) / 2, Math.atan2(-(w.bz - w.az), w.bx - w.ax), 1, (k) =>
        k.box(0, -0.3, 0, length + 0.5, 2, 0.5, color),
      );
    }
    for (const [x, z, w, d, turn = 0] of hole.blocks ?? []) kit.box(x, 1.4, z, w, 0.3, d, 0xf1efe4, turn);
    for (const [x, z, r] of hole.posts ?? [])
      kit.tube(x, 0, z, r, r, 3, 0xf1efe4, 18).ring(x, 3, z, r * 0.7, 0.3, color);
    kit.add(
      new TorusGeometry(CUP, 0.16, 8, 26).rotateX(Math.PI / 2).translate(hole.cup[0], 0.02, hole.cup[1]),
      0xffffff,
    );
    kit.ring(hole.tee[0], -0.2, hole.tee[1], 1.8, 0.14, 0xffffff);
    this.course.add(kit.build());
    const cup = new Mesh(
      new CylinderGeometry(CUP, CUP, 0.1, 24).translate(hole.cup[0], -0.28, hole.cup[1]),
      loud(0x0b100e),
    );
    this.course.add(cup);
    this.spinners = (hole.spinners ?? []).map(([x, z, length]) => {
      const bar = new Kit()
        .box(0, 0.2, 0, length, 1.3, 1.4, 0xf6c744)
        .tube(0, 0, 0, 1.3, 1.5, 3, 0xf07a5a, 14)
        .build(LOUD);
      bar.position.set(x, 0, z);
      this.course.add(bar);
      return bar;
    });
    this.scene.add(this.course);
    this.flag.position.set(hole.cup[0], 0, hole.cup[1]);
    this.state = { x: hole.tee[0], z: hole.tee[1], vx: 0, vz: 0 };
    this.strokes = 0;
    this.phase = 'aim';
    this.wait = 0;
    this.aimAtCup();
    this.view = this.angle;
    this.snap = true;
  }

  private aimAtCup() {
    const { cup } = this.green.hole;
    this.angle = Math.atan2(-(cup[0] - this.state.x), -(cup[1] - this.state.z));
  }

  hud() {
    const es = currentLanguage() === 'es';
    return [
      `${es ? 'Hoyo' : 'Hole'} ${this.index + 1}/${HOLES.length}`,
      `Par ${HOLES[this.index].par}`,
      `${es ? 'Golpes' : 'Strokes'} ${this.strokes}`,
      `Total ${this.total + this.strokes}`,
    ];
  }
  message() {
    return this.phase === 'sunk' ? this.words : '';
  }

  update(dt: number) {
    const { input, sound, stage } = this.context;
    this.clock += dt;
    this.wait += dt;
    if (this.phase === 'aim' || this.phase === 'load') this.aim(dt);
    if (this.phase === 'roll') {
      const sunk = this.green.step(this.state, this.clock, dt, (speed) => {
        if (this.demo || speed < 2) return;
        sound.tone(260 + speed * 8, 0.08, Math.min(0.18, speed * 0.008), 'square');
        input.rumble(60, Math.min(0.6, speed / 40));
      });
      if (sunk) this.sink();
      else if (Math.hypot(this.state.vx, this.state.vz) < 0.12) {
        this.phase = 'aim';
        this.wait = 0;
        if (this.strokes >= MAX_STROKES) this.sink(true);
        else this.aimAtCup();
      }
    }
    if (this.phase === 'sunk' && this.wait > 1.7) this.next();
    const spinners = this.green.hole.spinners ?? [];
    this.spinners.forEach((bar, i) => (bar.rotation.y = -this.clock * spinners[i][3] * TAU));
    this.pose(dt);
    stage.castShadows();
  }

  private aim(dt: number) {
    const { input, sound } = this.context;
    if (this.autopilot) {
      if (this.wait < (this.demo ? 1 : 0.35)) return;
      const shot = this.green.plan(this.state.x, this.state.z, this.clock);
      this.angle = shot.angle;
      this.power = shot.power;
      this.shoot();
      return;
    }
    const held = input.key('Space') || input.button(PAD.A) > 0 || input.button(PAD.RT) > 0.3;
    if (input.device === 'touch') {
      const pull = Math.max(0, -input.y);
      this.angle -= input.x * dt * 1.4;
      if (input.touching) this.power = pull;
      else if (this.power > 0.12) this.shoot();
      else this.power = 0;
      return;
    }
    this.angle -= input.x * dt * (this.phase === 'load' ? 0.35 : 1.5);
    if (this.phase === 'aim') {
      this.power = 0;
      if (held && this.wait > 0.25) {
        this.phase = 'load';
        this.load = 0;
      }
    } else if (held) {
      this.load += dt * 0.85;
      this.power = 1 - Math.abs(1 - mod(this.load, 2)); // up and down until the player lets go
      sound.engine(180 + this.power * 320, 0.02, 'triangle');
    } else {
      sound.engine(180, 0);
      if (this.power > 0.03) this.shoot();
      else this.phase = 'aim';
    }
  }

  private shoot() {
    Object.assign(this.state, launch(this.angle, this.power));
    this.strokes++;
    this.phase = 'roll';
    if (!this.demo) {
      this.context.sound.tone(520, 0.1, 0.2, 'square', 0, 240);
      this.context.input.rumble(110, 0.3 + this.power * 0.5);
    }
    this.power = 0;
  }

  private sink(gaveUp = false) {
    const es = currentLanguage() === 'es';
    const over = this.strokes - HOLES[this.index].par;
    this.words = gaveUp
      ? '…'
      : this.strokes === 1
        ? es
          ? '¡Hoyo en uno!'
          : 'Hole in one!'
        : over < 0
          ? 'Birdie!'
          : over === 0
            ? 'Par'
            : `+${over}`;
    this.phase = 'sunk';
    this.wait = 0;
    if (this.demo || gaveUp) return;
    this.context.sound.chord(over <= 0 ? [523, 659, 784, 1046] : [392, 494], 0.09);
    this.context.input.rumble(260, 0.7);
  }

  private next() {
    this.total += this.strokes;
    if (this.index < HOLES.length - 1) {
      this.index++;
      this.open();
      return;
    }
    if (this.demo) return this.reset();
    this.strokes = 0;
    this.phase = 'end';
    const par = HOLES.reduce((sum, hole) => sum + hole.par, 0);
    const title: Text =
      this.total <= par
        ? { en: 'Class dismissed: under par!', es: '¡Campana! Bajo par' }
        : { en: 'Class dismissed', es: 'Terminó la clase' };
    this.result = { won: true, title, score: this.total };
  }

  private pose(dt: number) {
    const { camera } = this.context.stage;
    const { x, z, vx, vz } = this.state;
    const dropping = this.phase === 'sunk' ? Math.min(1.6, this.wait * 6) : 0;
    this.ball.position.set(x, BALL - 0.3 - dropping, z);
    this.ball.rotation.x += vz * dt;
    this.ball.rotation.z -= vx * dt;
    const aiming = (this.phase === 'aim' || this.phase === 'load') && !this.autopilot;
    this.dots.forEach((dot, i) => {
      dot.visible = aiming && (this.power > 0 ? i < Math.ceil(this.power * 9) : i < 4);
      dot.position.set(x - Math.sin(this.angle) * (2 + i * 1.5), 0.5, z - Math.cos(this.angle) * (2 + i * 1.5));
      dot.rotation.y = this.angle;
    });
    this.view += wrapAngle(this.angle - this.view) * ease(this.phase === 'roll' ? 0.4 : 4, dt);
    const lag = this.snap ? 1 : ease(4.5, dt);
    this.goal.set(x + Math.sin(this.view) * 17, 14, z + Math.cos(this.view) * 17);
    camera.position.lerp(this.goal, lag);
    this.look.lerp(this.goal.set(x - Math.sin(this.view) * 9, 0, z - Math.cos(this.view) * 9), lag);
    camera.lookAt(this.look);
    this.snap = false;
  }
}

const game: GameModule = { create: (context) => new Golf(context) };
export const create = game.create;
