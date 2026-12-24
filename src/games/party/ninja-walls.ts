import { ConeGeometry, CylinderGeometry, Group, type Mesh, SphereGeometry, TorusGeometry } from 'three';
import { Buddy, pose } from '../../engine/buddy';
import type { Context, Selection } from '../../engine/game';
import { Groove, SCALES } from '../../engine/groove';
import { integer } from '../../engine/i18n';
import { dispose, Kit, light, LOUD } from '../../engine/kit';
import { clamp, ease, mod, random } from '../../engine/math';
import { type Flick, type Hand, Play, STILL } from '../../engine/play';
import { ground } from '../../engine/shapes';

const LANE = 5.2;
const GOAL = [26, 36, 48];
const SPEED = [22, 26, 31];
const PIECE = 60;

/** jump over it, slide under it, cut it, or go to the lane that is free. */
type Kind = 'low' | 'high' | 'paper' | 'gate';
interface Wall {
  kind: Kind;
  free: number;
  at: number;
  mesh: Group;
  halves: Mesh[];
  state: 'coming' | 'passed' | 'hit' | 'cut';
  age: number;
}

/** The dojo path: jump, slide, dodge and cut paper doors to the beat of the drums. */
class Dojo extends Play {
  private readonly groove: Groove;
  private readonly ninja = new Buddy({
    skin: 0xffd2a8,
    shirt: 0x26406e,
    trousers: 0x26406e,
    ears: 'none',
    extra: 0x1a2a48,
    hat: 'band',
    hatColor: 0xd8362e,
  });
  private readonly sword: Mesh;
  private readonly world = new Group();
  private readonly pieces: Mesh[] = [];
  private readonly petals: Mesh[] = [];
  private walls: Wall[] = [];
  private d = 0;
  private lane = 0;
  private x = 0;
  private y = 0;
  private vy = 0;
  private slide = 0;
  private slash = 0;
  private next = 0;
  private made = 0;
  private passed = 0;
  private streak = 0;
  private dizzy = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    this.groove = new Groove(context.sound, {
      tempo: 104 + level * 12,
      root: 146.8,
      scale: SCALES.east,
      lead: 'triangle',
      seed: 77,
      kick: 'x..x..x.x..x....',
      snare: '......x.......x.',
    });
    this.scene.add(
      ground(320, (c) => {
        c.fillStyle = '#9db27a';
        c.fillRect(-160, -160, 320, 320);
        c.fillStyle = '#e0cfa4';
        c.fillRect(-9.5, -160, 19, 320);
      }),
      this.world,
    );
    for (let i = 0; i < 4; i++) {
      const mesh = this.scenery(random(300 + i));
      this.pieces.push(mesh);
      this.world.add(mesh);
    }
    const far = new Kit()
      .add(new ConeGeometry(74, 62, 30).translate(-14, 24, -230), 0x5f7fa8)
      .add(new ConeGeometry(27, 22.6, 30).translate(-14, 44.2, -229.6), 0xffffff)
      .add(new SphereGeometry(17, 26, 14).scale(1, 1, 0.1).translate(52, 66, -236), 0xd8362e);
    for (let i = 0; i < 9; i++)
      far.add(
        new SphereGeometry(26, 12, 7).scale(1.4, 0.6, 0.5).translate(-120 + i * 30, -4, -190),
        i % 2 ? 0x7f9f8a : 0x93ad8c,
      );
    this.scene.add(far.build());
    for (let i = 0; i < 26; i++) {
      const petal = new Kit().add(new SphereGeometry(0.34, 6, 4).scale(1, 0.25, 0.7), 0xf4a0b4).build(LOUD);
      this.petals.push(petal);
      this.scene.add(petal);
    }
    this.sword = new Kit()
      .box(0, 0, 0, 0.16, 3.4, 0.3, 0xf4f4f8)
      .box(0, -0.2, 0, 0.7, 0.2, 0.7, 0xe8b84a)
      .box(0, -1.1, 0, 0.22, 1, 0.3, 0xd8362e)
      .build(LOUD);
    this.scene.add(this.ninja.group, this.sword);
    light(this.scene, 80, { sun: 0xfff0d0, power: 2.2, sky: 0xeef4ff, ground: 0xa8a070, fill: 1.9, detail: 2048 });
    context.stage.begin({
      width: 320,
      sky: { top: 0x4a86b8, low: 0xf6d8a8, cloud: 0xfff6e4, haze: 260 },
      reveal: false,
      seed: 9,
    });
    this.reset();
  }

  private scenery(rnd: ReturnType<typeof random>) {
    const kit = new Kit();
    for (const s of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const x = s * rnd.between(17, 42);
        const z = -rnd() * PIECE;
        for (let k = 0; k < 3; k++) {
          const h = rnd.between(20, 34);
          const bx = x + rnd.between(-3, 3);
          kit.add(
            new CylinderGeometry(0.36, 0.5, h, 7).translate(bx, h / 2, z + k),
            rnd.pick([0x5f9a5a, 0x7fae5a, 0x4f8a62]),
          );
          for (let l = 0; l < 5; l++)
            kit.add(
              new ConeGeometry(0.7, 4.6, 4)
                .scale(1, 1, 0.2)
                .rotateZ(rnd.between(1.4, 2.3) * rnd.pick([-1, 1]))
                .translate(bx + rnd.between(-1.5, 1.5), h * rnd.between(0.6, 1), z + k),
              0x6fa45a,
            );
        }
      }
      for (let i = 0; i < 4; i++) {
        const z = -7 - i * 15;
        kit
          .box(s * 11.4, 0, z, 1.6, 1.6, 1.6, 0x9a9a92)
          .box(s * 11.4, 1.6, z, 1.1, 1.5, 1.1, 0xf6e2a4)
          .add(new ConeGeometry(1.8, 1.1, 4).rotateY(Math.PI / 4).translate(s * 11.4, 3.7, z), 0x6a6a68);
        kit.box(s * 10.4, 0, z - 7.5, 0.4, 1.1, 13, 0xb0603c);
      }
      const z = -rnd.between(10, 50);
      kit.tube(s * 20, 0, z, 0.8, 1.3, 7, 0x6a4636, 7);
      for (let k = 0; k < 6; k++)
        kit.ball(
          s * 20 + rnd.between(-4, 4),
          8.6 + rnd.between(-1, 3),
          z + rnd.between(-3, 3),
          rnd.between(2, 3.4),
          rnd.pick([0xf4a0b4, 0xf8c0cc, 0xe88aa4]),
          0.8,
        );
    }
    for (const x of [-10.4, 10.4]) kit.tube(x, 0, -3, 0.8, 0.9, 15, 0xd8362e, 12);
    kit
      .box(0, 15, -3, 27, 1.3, 1.6, 0xd8362e)
      .box(0, 16.3, -3, 30, 0.8, 2.2, 0x2a3450)
      .box(0, 11.6, -3, 22, 1, 1.1, 0xd8362e);
    return kit.build();
  }

  private wall(kind: Kind, free: number, at: number): Wall {
    const mesh = new Group();
    const halves: Mesh[] = [];
    const kit = new Kit();
    if (kind === 'low') {
      for (let i = 0; i < 3; i++)
        kit.add(
          new CylinderGeometry(0.55, 0.55, 17.6, 9).rotateZ(Math.PI / 2).translate(0, 0.6 + i * 0.6, (i % 2) * 0.5),
          0x7fae5a,
        );
      for (const x of [-7, 0, 7]) kit.box(x, 0, 0.2, 0.6, 2.6, 1.7, 0xd8362e);
    } else if (kind === 'high') {
      kit.box(0, 3, 0, 17.6, 5.4, 0.9, 0xe8b84a).box(0, 2.7, 0, 18, 0.7, 1.4, 0xd8362e);
      for (const x of [-8.4, 8.4]) kit.box(x, 0, 0, 0.9, 9, 0.9, 0x7a4a34);
      for (let i = 0; i < 5; i++)
        kit.add(new TorusGeometry(0.9, 0.26, 6, 16).translate(-6.4 + i * 3.2, 5.8, 0.6), 0xd8362e);
    } else if (kind === 'gate') {
      for (const lane of [-1, 0, 1]) {
        if (lane === free) continue;
        kit
          .box(lane * LANE, 0, 0, LANE - 0.3, 6.2, 1, 0x26406e)
          .box(lane * LANE, 5.8, 0, LANE + 0.2, 0.7, 1.4, 0x7a4a34)
          .add(new TorusGeometry(1.2, 0.3, 6, 18).translate(lane * LANE, 3.2, 0.6), 0xffffff);
      }
      kit.ring(free * LANE, 0.15, 0, 1.6, 0.18, 0xffffff);
    } else {
      for (const s of [-1, 1]) {
        const half = new Kit()
          .box(s * 4.4, 0, 0, 8.6, 7, 0.3, 0xfff6e0)
          .box(s * 4.4, 6.7, 0, 8.8, 0.5, 0.7, 0x7a4a34)
          .box(s * 4.4, 0, 0, 8.8, 0.5, 0.7, 0x7a4a34);
        for (let i = 0; i < 4; i++) half.box(s * (0.4 + i * 2.75), 0, 0, 0.3, 7, 0.6, 0x7a4a34);
        half
          .box(s * 4.4, 3.4, 0, 8.6, 0.3, 0.6, 0x7a4a34)
          .add(
            new SphereGeometry(1.5, 14, 8, s < 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI)
              .scale(1, 1, 0.3)
              .translate(0, 3.6, 0.2),
            0xd8362e,
          );
        const built = half.build(LOUD);
        halves.push(built);
        mesh.add(built);
      }
    }
    if (kind !== 'paper') mesh.add(kit.build(LOUD));
    mesh.position.z = -at;
    this.world.add(mesh);
    return { kind, free, at, mesh, halves, state: 'coming', age: 0 };
  }

  protected begin() {
    for (const wall of this.walls) this.drop(wall);
    this.walls = [];
    this.groove.reset();
    this.d =
      this.lane =
      this.x =
      this.y =
      this.vy =
      this.slide =
      this.slash =
      this.made =
      this.passed =
      this.streak =
      this.dizzy =
        0;
    this.next = 60;
  }
  private drop(wall: Wall) {
    this.world.remove(wall.mesh);
    dispose(wall.mesh);
  }

  hud() {
    return [
      `${this.passed}/${GOAL[this.level]}`,
      integer(this.points),
      `×${1 + Math.floor(this.streak / 6)}`,
      this.hearts(),
    ];
  }

  protected pilot(): Hand {
    const wall = this.walls.find((w) => w.state === 'coming');
    if (!wall) return STILL;
    const time = (wall.at - this.d) / SPEED[this.level];
    if (wall.kind === 'gate') {
      if (this.lane === wall.free || time > 0.75) return STILL;
      return { ...STILL, flick: this.lane < wall.free ? 'right' : 'left' };
    }
    if (wall.kind === 'paper') return { ...STILL, press: time < 0.3 && this.slash <= 0 };
    const flick: Flick = wall.kind === 'low' ? 'up' : 'down';
    return time < 0.3 && this.y === 0 && this.slide <= 0 ? { ...STILL, flick } : STILL;
  }

  protected step(dt: number) {
    if (!this.outcome) this.groove.update(dt, this.demo);
    const { flick, press } = this.hand;
    this.slide -= dt;
    this.slash -= dt;
    this.dizzy -= dt;
    if (flick === 'left' || flick === 'right') {
      this.lane = clamp(this.lane + (flick === 'left' ? -1 : 1), -1, 1);
      this.tone(420, 0.08, 0.07, 'sine', 520);
    }
    if (flick === 'up' && this.y === 0) {
      this.vy = 16.5;
      this.slide = 0;
      this.tone(280, 0.2, 0.1, 'sine', 600);
    }
    if (flick === 'down') {
      this.slide = 0.62;
      this.vy = Math.min(this.vy, -18);
      this.noise(0.2, 0.06, 800);
    }
    if (press && this.slash <= 0) {
      this.slash = 0.42;
      this.noise(0.14, 0.12, 5200);
    }
    if (this.y > 0 || this.vy > 0) {
      this.vy -= 46 * dt;
      this.y = Math.max(0, this.y + this.vy * dt);
      if (this.y === 0) this.vy = 0;
    }
    this.x += (this.lane * LANE - this.x) * ease(13, dt);
    const speed = SPEED[this.level] * (this.outcome ? Math.max(0, 1 - this.ending) : this.dizzy > 0 ? 0.55 : 1);
    this.d += speed * dt;
    this.build();
    for (const wall of this.walls) this.meet(wall, dt);
    this.walls = this.walls.filter((wall) => {
      if (wall.at > this.d - 24) return true;
      this.drop(wall);
      return false;
    });
    this.pose(dt);
  }

  private build() {
    while (this.made < GOAL[this.level] && this.next < this.d + 150) {
      const kinds: readonly Kind[] =
        this.made < 4
          ? (['low', 'high', 'gate', 'paper'] as const)
          : (['low', 'high', 'gate', 'gate', 'paper'] as const);
      const kind = this.made < 4 ? kinds[this.made] : kinds[Math.floor(Math.random() * kinds.length)];
      this.walls.push(this.wall(kind, Math.floor(Math.random() * 3) - 1, this.next));
      this.made++;
      this.next += SPEED[this.level] * (1.5 - Math.min(0.45, this.made * 0.014));
    }
  }

  private meet(wall: Wall, dt: number) {
    if (wall.state === 'cut' || wall.state === 'hit') {
      wall.age += dt;
      if (wall.state === 'cut')
        wall.halves.forEach((half, i) => half.position.set((i ? 1 : -1) * wall.age * 14, wall.age * 3, -wall.age * 6));
      else wall.mesh.rotation.x = -Math.min(1.4, wall.age * 6);
      return;
    }
    if (
      wall.state !== 'coming' ||
      wall.at - this.d > (wall.kind === 'paper' && this.slash > 0 ? 6 : 0.8) ||
      this.outcome
    )
      return;
    const good =
      wall.kind === 'low'
        ? this.y > 1.4
        : wall.kind === 'high'
          ? this.slide > 0
          : wall.kind === 'gate'
            ? Math.abs(this.x - wall.free * LANE) < 2
            : this.slash > 0;
    if (!good) {
      wall.state = 'hit';
      this.streak = 0;
      this.dizzy = 0.8;
      this.say({ en: 'Oof!', es: '¡Uf!' }, 0.6);
      if (this.hurt()) this.finish(false, { en: 'The dojo wins today', es: 'Hoy ganó el dojo' }, this.points);
    } else {
      wall.state = wall.kind === 'paper' ? 'cut' : 'passed';
      this.streak++;
      this.points += 10 * (1 + Math.floor(this.streak / 6));
      this.ding(this.streak);
    }
    this.passed++;
    if (this.passed >= GOAL[this.level] && !this.outcome)
      this.finish(true, { en: 'Black belt!', es: '¡Cinturón negro!' }, this.points, 2.4);
  }

  private pose(dt: number) {
    this.world.position.z = this.d;
    const first = Math.floor((this.d - 20) / PIECE);
    this.pieces.forEach((piece, i) => (piece.position.z = -(first + mod(i - first, this.pieces.length)) * PIECE));
    const { group } = this.ninja;
    group.position.set(this.x, this.y, 0);
    group.rotation.x = 0;
    this.ninja.yaw = this.outcome?.won ? 0 : Math.PI;
    const run = this.d * 0.55;
    if (this.outcome?.won)
      this.ninja.take(
        pose({ leftFront: 1.5, rightFront: 1.5, bend: Math.max(0, Math.sin(this.ending * 3)) * 0.6 }),
        dt,
      );
    else if (this.slide > 0) {
      group.rotation.x = 1.15;
      this.ninja.take(pose({ leftOut: 1.2, rightOut: 1.2, leftLeg: 0.4, rightLeg: -0.1 }), dt, 28);
    } else if (this.slash > 0)
      this.ninja.take(
        pose({
          leftFront: 2.6 - (0.42 - this.slash) * 6,
          rightFront: 2.6 - (0.42 - this.slash) * 6,
          leftLeg: 0.7,
          rightLeg: -0.7,
        }),
        dt,
        40,
      );
    else if (this.y > 0) this.ninja.take(pose({ leftOut: 1.9, rightOut: 1.9, leftLeg: 1.2, rightLeg: -0.9 }), dt, 24);
    else if (this.dizzy > 0)
      this.ninja.take(pose({ leftOut: 1.6, rightOut: 1.6, lean: Math.sin(this.clock * 22) * 0.3 }), dt);
    else
      this.ninja.take(
        pose({
          leftOut: 0.3,
          rightOut: 0.3,
          leftFront: -1.2,
          rightFront: -1.2,
          bend: 0.38,
          leftLeg: Math.sin(run) * 1.1,
          rightLeg: -Math.sin(run) * 1.1,
          y: Math.abs(Math.cos(run)) * 0.3,
        }),
        dt,
        30,
      );
    const cut = this.slash > 0 ? (0.42 - this.slash) / 0.42 : 0;
    this.sword.visible = true;
    if (this.slash > 0) {
      this.sword.position.set(this.x + 1.6 - cut * 3.2, this.y + 3.4, -2.2);
      this.sword.rotation.set(-1, 0, 1.2 - cut * 3.4);
    } else {
      this.sword.position.set(this.x - 0.3, this.y + (this.slide > 0 ? 1 : 2.6), this.slide > 0 ? 1 : 1.1);
      this.sword.rotation.set(0.1, 0, 0.8);
    }
    this.petals.forEach((petal, i) => {
      const t = mod(this.clock * 0.13 + i * 0.137, 1);
      petal.position.set(Math.sin(i * 7.3 + this.clock * 0.8) * 15, 15 - t * 15, mod(i * 13.7 + this.d, 60) - 48);
      petal.rotation.set(this.clock * 2 + i, i, this.clock + i);
    });
    this.film(dt, [this.x * 0.55, 8.4, 13.5], [this.x * 0.6, 3.2, -11], 7);
  }
}

export const create = (context: Context, selection: Selection) => new Dojo(context, selection);
