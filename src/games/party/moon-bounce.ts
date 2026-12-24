import { ConeGeometry, type Mesh, SphereGeometry, TorusGeometry } from 'three';
import { Buddy, pose } from '../../engine/buddy';
import type { Context, Selection } from '../../engine/game';
import { seconds } from '../../engine/i18n';
import { Kit, light, LOUD } from '../../engine/kit';
import { clamp, ease, random, TAU } from '../../engine/math';
import { type Hand, Play } from '../../engine/play';

const GOAL = [150, 210, 280];
const WIDE = 17;
const GRAVITY = 26;
const BOUNCE = 23.5; // rises about 10.6
const COLORS = [0xff4fd8, 0x3df0c8, 0xffe03c, 0x7b7bff, 0xff7a3c];

type Kind = 'rock' | 'spring' | 'crumb' | 'slide';
interface Step {
  mesh: Mesh;
  kind: Kind;
  x: number;
  y: number;
  home: number;
  dent: number;
  gone: number;
}

/** Bounce from asteroid to asteroid, almost without weight, until you reach the space station. */
class Bounce extends Play {
  private readonly top: number;
  private readonly astronaut = new Buddy({
    skin: 0xffd2a8,
    shirt: 0xf4f4ff,
    trousers: 0xe4e4f8,
    ears: 'hair',
    extra: 0xff7a3c,
    hat: 'helmet',
    hatColor: 0xffffff,
  });
  private readonly steps: Step[] = [];
  private readonly stars: { mesh: Mesh; x: number; y: number; taken: boolean }[] = [];
  private readonly station: Mesh;
  private x = 0;
  private y = 0;
  private vx = 0;
  private vy = 0;
  private high = 0;
  private last = 0;
  private spin = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    this.top = GOAL[level];
    const rnd = random(200 + level);
    let x = 0;
    let y = 0;
    let count = 0;
    while (y < this.top - 4) {
      const kind: Kind =
        count < 3
          ? 'rock'
          : rnd() < 0.14
            ? 'spring'
            : rnd() < 0.12 + level * 0.1
              ? 'crumb'
              : rnd() < 0.14 + level * 0.1
                ? 'slide'
                : 'rock';
      this.add(kind, x, y, rnd);
      if (rnd() > 0.5) this.star(clamp(x + rnd.between(-5, 5), -WIDE, WIDE), y + 5.4);
      y += rnd.between(5.6, 7 + level * 0.8);
      x = clamp(x + rnd.pick([-1, 1]) * rnd.between(4, 11), -WIDE + 2, WIDE - 2);
      count++;
    }
    // the last one throws you up to the station
    this.add('spring', clamp(x, -8, 8), Math.min(y, this.top - 2), rnd);
    const kit = new Kit();
    // spray cans painted the sky: planets, rings and rockets on a huge wall
    for (let i = 0; i < 34; i++) {
      const px = (i % 2 ? 1 : -1) * rnd.between(16, 44);
      const py = i * (this.top / 30) + rnd.between(-4, 4);
      const color = rnd.pick([0x5a3aa8, 0x43389c, 0x6a3a9c, 0x3a4aa8]); // dark: only what you can touch is bright
      if (i % 3 === 0) {
        const r = rnd.between(5, 9);
        kit
          .add(new SphereGeometry(r, 20, 14).translate(px, py, -34), color)
          .add(new TorusGeometry(r * 1.6, r * 0.14, 6, 36).rotateX(1.25).rotateZ(0.4).translate(px, py, -34), 0x7a5cc0);
        for (let k = 0; k < 4; k++)
          kit.ball(
            px + Math.cos(k * 1.8) * r * 0.6,
            py + Math.sin(k * 1.8) * r * 0.6,
            -34 + r * 0.72,
            r * 0.2,
            0x7a5cc0,
            0.8,
          );
      } else if (i % 3 === 1) {
        kit.place(px, py, -26, 0, 1, (k) =>
          k
            .tube(0, 0, 0, 1.6, 1.8, 6, 0x6a58b8)
            .cone(0, 6, 0, 1.7, 3, color)
            .ball(0, 4, 1.4, 0.8, 0x8a78d8)
            .cone(0, -2.6, 0, 1, 2.6, 0x8a4a9c, 8)
            .box(0, 0, 0, 5.4, 2, 0.5, color),
        );
      } else
        for (let k = 0; k < 5; k++)
          kit.ball(px + rnd.between(-7, 7), py + rnd.between(-6, 6), -40, rnd.between(0.4, 1.2), 0xffffff);
    }
    kit.add(new SphereGeometry(60, 30, 16).translate(0, -63.5, -6), 0xc8c0e0);
    for (let i = 0; i < 24; i++) {
      const a = rnd.between(-0.6, 0.6);
      kit.add(
        new TorusGeometry(rnd.between(1, 3), 0.5, 6, 18)
          .rotateX(Math.PI / 2)
          .translate(Math.sin(a) * 60, -63.5 + Math.cos(a) * 60, rnd.between(-20, 2)),
        0xa89cc8,
      );
    }
    this.scene.add(kit.build());
    const station = new Kit()
      .tube(0, -1, 0, 9, 7, 1.6, 0xf4f4ff, 30)
      .ring(0, 0.6, 0, 8.8, 0.5, 0xff4fd8)
      .add(new SphereGeometry(5, 22, 12, 0, TAU, 0, Math.PI / 2).translate(0, 0.6, -4), 0x3df0c8);
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) station.box(s * (12 + i * 5), -0.6, 0, 4.5, 0.3, 6, i % 2 ? 0x3d6bff : 0x5a8bff);
    station.tube(6, 0.6, 0, 0.16, 0.16, 8, 0xf4f4ff, 6).add(
      new ConeGeometry(1.6, 3.6, 3)
        .rotateZ(-Math.PI / 2)
        .scale(1, 1, 0.1)
        .translate(7.8, 7.4, 0),
      0xffe03c,
    );
    this.station = station.build(LOUD);
    this.station.position.set(0, this.top + 5, 0);
    this.astronaut.group.scale.setScalar(1.35);
    this.scene.add(this.station, this.astronaut.group);
    light(this.scene, 60, { sun: 0xffffff, power: 2.3, sky: 0xd8d8ff, ground: 0x6a4fa8, fill: 1.8, detail: 1024 });
    context.stage.begin({
      width: 200,
      sky: { top: 0x2a1a5e, low: 0x4a2f8a, cloud: 0x7a3fa8, haze: 300 },
      reveal: false,
      seed: 4,
    });
    this.reset();
  }

  private add(kind: Kind, x: number, y: number, rnd: ReturnType<typeof random>) {
    const color = rnd.pick(COLORS);
    const kit = new Kit();
    if (kind === 'spring') {
      kit.ring(0, 0, 0, 2.6, 0.42, 0xffe03c).tube(0, -0.1, 0, 2.4, 2.4, 0.2, 0x2a1a5e);
      for (let i = 0; i < 6; i++)
        kit.tube(Math.cos(i * 1.05) * 2.2, -1.6, Math.sin(i * 1.05) * 2.2, 0.16, 0.16, 1.6, 0xffffff, 5);
    } else if (kind === 'slide') {
      kit
        .add(new SphereGeometry(2.9, 18, 10).scale(1, 0.32, 0.8), 0xe8e8ff)
        .add(new SphereGeometry(1.3, 14, 8).scale(1, 0.8, 1).translate(0, -0.7, 0), 0x3df0c8);
      for (let i = 0; i < 7; i++) kit.ball(Math.cos(i * 0.9) * 2.4, -0.1, Math.sin(i * 0.9) * 2, 0.32, color);
    } else {
      kit.add(
        new SphereGeometry(2.7, 9, 7).scale(1, 0.5, 0.85).translate(0, -1, 0),
        kind === 'crumb' ? 0xb8a0d8 : color,
      );
      for (let i = 0; i < 4; i++) kit.ball(Math.cos(i * 1.7) * 1.4, -0.35, Math.sin(i * 1.7) * 1, 0.5, 0xffffff, 0.4);
      if (kind === 'crumb')
        for (let i = -1; i <= 1; i++) kit.box(i * 1.2, -1.4, 1.8, 0.24, 1.6, 0.9, 0x2a1a5e, 0, i * 0.4 + 0.2);
    }
    const mesh = kit.build(LOUD);
    this.scene.add(mesh);
    this.steps.push({ mesh, kind, x, y, home: x, dent: 0, gone: 0 });
  }
  private star(x: number, y: number) {
    const kit = new Kit().ball(0, 0, 0, 0.55, 0xffffff);
    for (let i = 0; i < 4; i++)
      kit.add(new ConeGeometry(0.3, 1.5, 4).translate(0, 0.8, 0).rotateZ((i * Math.PI) / 2), 0xffe03c);
    const mesh = kit.build(LOUD);
    mesh.position.set(x, y, 0);
    this.stars.push({ mesh, x, y, taken: false });
    this.scene.add(mesh);
  }

  protected begin() {
    this.x = this.vx = this.high = this.last = this.spin = 0;
    this.y = 1;
    this.vy = BOUNCE;
    for (const step of this.steps) step.gone = step.dent = 0;
    for (const star of this.stars) star.taken = false;
  }

  hud() {
    return [
      `${Math.min(this.top, Math.max(0, Math.floor(this.high)))}/${this.top} m`,
      `★ ${this.points}`,
      this.hearts(),
      seconds(this.clock),
    ];
  }

  protected pilot(): Hand {
    // the highest place that it can still land on from here
    let goal: Step | undefined;
    for (const step of this.steps) {
      if (step.gone > 0) continue;
      const drop = (this.vy * this.vy) / (2 * GRAVITY) + this.y - step.y;
      if (drop < 0.6) continue;
      const time = this.vy / GRAVITY + Math.sqrt((2 * drop) / GRAVITY);
      if (time > 0 && Math.abs(step.x - this.x) / Math.max(0.05, time) < 14 && (!goal || step.y > goal.y)) goal = step;
    }
    const gx = this.y > this.top && this.vy > 0 ? 0 : (goal?.x ?? this.x);
    return { x: clamp((gx - this.x) * 0.5 - this.vx * 0.06, -1, 1), y: 0, press: false, hold: false };
  }

  protected step(dt: number) {
    this.spin = Math.max(0, this.spin - dt);
    for (const step of this.steps) {
      if (step.kind === 'slide') step.x = step.home + Math.sin(this.clock * 1.1 + step.y) * (3 + this.level);
      if (step.gone > 0) step.gone += dt;
      step.dent = Math.max(0, step.dent - dt * 4);
      step.mesh.visible = Math.abs(step.y - this.high) < 45 && step.gone < 1;
      step.mesh.position.set(step.x, step.y - step.dent * 0.7 - step.gone * step.gone * 22, 0);
      step.mesh.rotation.z = step.gone * 2 + Math.sin(this.clock + step.y) * 0.04;
    }
    if (!this.outcome) this.fly(dt);
    else if (this.outcome.won) {
      this.y += (this.top + 5.8 - this.y) * ease(8, dt);
      this.x += (0 - this.x) * ease(4, dt);
    }
    for (const star of this.stars) {
      star.mesh.visible = !star.taken && Math.abs(star.y - this.high) < 45;
      star.mesh.rotation.y += dt * 2.4;
      if (star.taken || this.outcome || Math.hypot(star.x - this.x, star.y - this.y - 2) > 2.8) continue;
      star.taken = true;
      this.points++;
      this.ding(this.points);
    }
    this.pose(dt);
  }

  private fly(dt: number) {
    this.vx += (this.hand.x * 16 - this.vx) * ease(4.5, dt);
    this.x = clamp(this.x + this.vx * dt, -WIDE - 2, WIDE + 2);
    this.vy -= GRAVITY * dt;
    const before = this.y;
    this.y += this.vy * dt;
    this.high = Math.max(this.high, this.y);
    if (this.vy < 0) {
      const step = this.steps.find(
        (s) => s.gone === 0 && before >= s.y - 0.05 && this.y <= s.y && Math.abs(s.x - this.x) < 3.3,
      );
      if (step) {
        this.y = step.y;
        const spring = step.kind === 'spring';
        this.vy = spring ? BOUNCE * 1.42 : BOUNCE;
        step.dent = 1;
        if (step.kind === 'crumb') step.gone = 0.01;
        else this.last = this.steps.indexOf(step);
        if (spring) this.spin = 0.9;
        this.tone(spring ? 260 : 200, 0.28, 0.13, 'sine', spring ? 900 : 480);
        this.rumble(spring ? 160 : 60, spring ? 0.7 : 0.35);
      }
      if (this.y > this.top + 4 && before >= this.top + 5 && this.y <= this.top + 5.8) this.arrive();
    }
    if (this.y >= this.top + 6.5 && Math.abs(this.x) < 10) this.arrive();
    if (this.y < this.high - 25 || this.y < -9) this.lose();
  }

  private arrive() {
    this.finish(true, { en: 'Welcome to the station!', es: '¡Bienvenido a la estación!' }, this.clock, 2.4);
  }

  private lose() {
    if (this.hurt()) return this.finish(false, { en: 'Back to the moon', es: 'De vuelta a la luna' }, this.clock);
    const step = this.steps[this.last];
    for (const s of this.steps) if (s.y > step.y - 1) s.gone = 0;
    this.x = step.x;
    this.y = step.y + 0.5;
    this.vx = 0;
    this.vy = BOUNCE;
    this.high = this.y;
    this.say({ en: 'Up again!', es: '¡Arriba otra vez!' });
  }

  private pose(dt: number) {
    const { group } = this.astronaut;
    group.position.set(this.x, this.y, 0);
    group.rotation.z = -this.vx * 0.02 + (this.spin > 0 ? (this.spin / 0.9) * TAU : 0);
    this.astronaut.yaw = clamp(this.vx * 0.05, -0.8, 0.8);
    if (this.outcome?.won) this.astronaut.dance(1, this.ending * 2.2, dt);
    else if (this.vy > 6)
      this.astronaut.take(pose({ leftOut: 2.5, rightOut: 2.5, leftLeg: -0.2, rightLeg: 0.3, tall: 1.08 }), dt, 9);
    else
      this.astronaut.take(
        pose({
          leftOut: 1.5 + Math.sin(this.clock * 5) * 0.3,
          rightOut: 1.5 - Math.sin(this.clock * 5) * 0.3,
          leftLeg: 0.8,
          rightLeg: 0.8,
          apart: 0.25,
        }),
        dt,
        7,
      );
    this.station.position.y = this.top + 5 + Math.sin(this.clock) * 0.15;
    const eye = Math.max(6, this.high - 1.5);
    this.film(dt, [this.x * 0.15, eye + 1, 31], [this.x * 0.15, eye, 0], 4.5);
  }
}

export const create = (context: Context, selection: Selection) => new Bounce(context, selection);
