import { type Mesh, SphereGeometry } from 'three';
import { Buddy, FRIENDS, pose } from '../../engine/buddy';
import type { Context, Selection } from '../../engine/game';
import { integer } from '../../engine/i18n';
import { Groove, SCALES } from '../../engine/groove';
import { Kit, light, LOUD } from '../../engine/kit';
import { clamp, random, TAU } from '../../engine/math';
import { type Hand, Play, STILL } from '../../engine/play';
import { css, figures, ground, plate } from '../../engine/shapes';

const FLOOR = 15;
const ROUNDS = [7, 9, 12];
const GRACE = [0.7, 0.55, 0.42]; // seconds to stop after the music
const COLORS = [0xff3fa4, 0x23d5c5, 0xffd23f, 0x7b5bff, 0xff7a2e, 0x3fa0ff];

/** Dance and pick up stars while there is music; become a statue the moment it stops. */
class Party extends Play {
  private readonly groove: Groove;
  private readonly me = new Buddy({
    skin: 0xffb45e,
    shirt: 0xffffff,
    trousers: 0xffffff,
    ears: 'cat',
    extra: 0xff7a9a,
    tail: true,
    hat: 'crown',
    hatColor: 0xffd23f,
  });
  private readonly friends: { buddy: Buddy; x: number; z: number; step: number; clumsy: number }[];
  private readonly stars: { mesh: Mesh; x: number; z: number; age: number }[] = [];
  private readonly ball: Mesh;
  private readonly cone: Mesh;
  private readonly tiles: Mesh[] = [];
  private x = 0;
  private z = 0;
  private yaw = 0;
  private move = 0;
  private round = 0;
  private music = true;
  private left = 0;
  private since = 0;
  private caught = false;
  private spin = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    const rnd = random(9);
    this.groove = new Groove(context.sound, {
      tempo: 116 + level * 10,
      root: 196,
      scale: SCALES.happy,
      lead: 'square',
      seed: 311,
      kick: 'x...x...x...x...',
      snare: '....x.......x..x',
    });
    this.scene.add(
      ground(120, (c) => {
        c.fillStyle = '#2a1650';
        c.fillRect(-60, -60, 120, 120);
        for (let i = 0; i < 60; i++) {
          c.fillStyle = css(rnd.pick(COLORS));
          c.globalAlpha = 0.35;
          c.beginPath();
          c.arc(rnd.between(-60, 60), rnd.between(-60, 60), rnd.between(1, 3), 0, TAU);
          c.fill();
        }
      }),
    );
    for (let i = 0; i < 6; i++) {
      const kit = new Kit();
      for (let a = 0; a < 6; a++)
        for (let b = 0; b < 6; b++)
          if ((a * 2 + b * 3) % 6 === i) kit.box((a - 2.5) * 6, 0, (b - 2.5) * 6, 5.7, 0.4, 5.7, COLORS[i]);
      const mesh = kit.build();
      this.tiles.push(mesh);
      this.scene.add(mesh);
    }
    const kit = new Kit();
    for (let i = 0; i < 15; i++) kit.box(-42 + i * 6, 0, -30, 5.6, 30 + (i % 2) * 5, 2, i % 2 ? 0x8a2be2 : 0x5a1fb0);
    kit.box(0, 0, -25, 22, 3, 7, 0x3a1f70).box(0, 3, -25, 14, 3, 4, 0xff3fa4);
    for (const s of [-1, 1]) {
      kit.box(s * 17, 0, -25, 8, 15, 6, 0x241046);
      for (const y of [4, 11])
        kit
          .add(new SphereGeometry(2.6, 18, 10).scale(1, 1, 0.3).translate(s * 17, y, -22), 0x23d5c5)
          .add(new SphereGeometry(1.1, 12, 8).scale(1, 1, 0.5).translate(s * 17, y, -21.4), 0xffffff);
      for (let i = 0; i < 7; i++) kit.ball(s * (24 + (i % 2) * 4), 8 + i * 3.4, -14 + i * 2, 2.5, COLORS[i % 6], 1.15);
      kit.tube(s * 4, 6, -25, 2.4, 2.4, 0.5, 0xffd23f);
    }
    this.scene.add(kit.build());
    const ball = new Kit().ball(0, 0, 0, 3.4, 0xe8f4ff).tube(0, 3, 0, 0.12, 0.12, 24, 0x9a8ad0, 6);
    for (let i = 0; i < 60; i++) {
      const a = i * 2.4;
      const h = 1 - (i / 59) * 2;
      const r = Math.sqrt(1 - h * h) * 3.35;
      ball.box(Math.cos(a) * r, h * 3.35 - 0.4, Math.sin(a) * r, 0.8, 0.8, 0.8, rnd.pick(COLORS), -a);
    }
    this.ball = ball.build(LOUD);
    this.ball.position.set(0, 22, -9);
    this.cone = new Kit().ring(0, 0.6, 0, 3, 0.28, 0xffffff).ring(0, 0.6, 0, 2.3, 0.12, 0xffffff).build(LOUD);
    this.friends = FRIENDS.slice(1).map((look, i) => {
      const a = (i / 5) * TAU + 0.5;
      return { buddy: new Buddy(look), x: Math.cos(a) * 10.5, z: Math.sin(a) * 9 - 2, step: i, clumsy: 0 };
    });
    for (let i = 0; i < 4; i++) {
      const mesh = new Kit().add(plate(figures.star, 1.1, 0.5), 0xffe45c).build(LOUD);
      this.stars.push({ mesh, x: 0, z: 0, age: 0 });
      this.scene.add(mesh);
    }
    this.me.group.scale.setScalar(1.25);
    this.scene.add(this.ball, this.cone, this.me.group, ...this.friends.map((f) => f.buddy.group));
    light(this.scene, 46, { sun: 0xffe0ff, power: 2.2, sky: 0xd8c8ff, ground: 0x8a50c0, fill: 2.3, detail: 2048 });
    context.stage.begin({
      width: 200,
      sky: { top: 0x1a0b38, low: 0x4a1f80, cloud: 0x7b3fc0, haze: 260 },
      reveal: false,
      seed: 2,
    });
    this.reset();
  }

  protected begin() {
    this.groove.reset();
    this.x = this.z = this.yaw = this.move = this.round = this.since = this.spin = 0;
    this.music = true;
    this.caught = false;
    this.left = 5;
    this.stars.forEach((star) => this.put(star));
  }
  private put(star: { x: number; z: number; age: number }) {
    star.x = (Math.random() * 2 - 1) * FLOOR;
    star.z = (Math.random() * 2 - 1) * FLOOR;
    star.age = 0;
  }

  hud() {
    return [
      `★ ${integer(this.points)}`,
      `${this.label('Round', 'Ronda')} ${Math.min(this.round + 1, ROUNDS[this.level])}/${ROUNDS[this.level]}`,
      this.hearts(),
    ];
  }

  protected pilot(): Hand {
    if (!this.music) return STILL;
    const star = this.stars.reduce((a, b) =>
      Math.hypot(a.x - this.x, a.z - this.z) < Math.hypot(b.x - this.x, b.z - this.z) ? a : b,
    );
    const d = Math.hypot(star.x - this.x, star.z - this.z) || 1;
    return { x: (star.x - this.x) / d, y: -(star.z - this.z) / d, press: false, hold: false };
  }

  protected step(dt: number) {
    this.left -= dt;
    this.since += dt;
    this.groove.playing = this.music && !this.outcome;
    this.groove.update(dt, this.demo);
    const { x, y, press } = this.hand;
    const moving = Math.hypot(x, y) > 0.2 || press || this.hand.hold;
    if (this.music) {
      if (press) {
        this.move++;
        this.spin = 0.5;
      }
      if (this.left < 0 && !this.outcome) this.stop();
    } else if (!this.outcome) {
      if (moving && this.since > GRACE[this.level] && !this.caught) {
        this.caught = true;
        this.say({ en: 'You moved!', es: '¡Te moviste!' }, 1.2);
        if (this.hurt())
          this.finish(false, { en: 'Statues do not wiggle', es: 'Las estatuas no se menean' }, this.points);
      }
      if (this.left < 0) this.go();
    }
    if (this.music) this.wander(dt, x, -y);
    this.spin = Math.max(0, this.spin - dt);
    this.pose(dt);
  }

  private stop() {
    this.music = false;
    this.since = 0;
    this.caught = false;
    this.left = 2.6 + Math.random() * 1.2;
    this.say({ en: 'FREEZE!', es: '¡ESTATUA!' }, 1.1);
    this.noise(0.18, 0.2, 2600);
    this.friends.forEach((f) => (f.clumsy = Math.random()));
  }

  private go() {
    if (!this.caught) {
      this.points += 5;
      this.ding(this.round);
    }
    this.round++;
    if (this.round >= ROUNDS[this.level])
      return this.finish(true, { en: 'Champion statue!', es: '¡Estatua campeona!' }, this.points);
    this.music = true;
    this.left = 3 + Math.random() * (4 - this.level * 0.7);
    this.say({ en: 'Dance!', es: '¡A bailar!' }, 0.7);
  }

  private wander(dt: number, x: number, z: number) {
    if (this.outcome) return;
    this.x = clamp(this.x + x * 13 * dt, -FLOOR, FLOOR);
    this.z = clamp(this.z + z * 13 * dt, -FLOOR, FLOOR);
    if (Math.hypot(x, z) > 0.2) this.yaw = Math.atan2(x, z) * 0.7;
    for (const star of this.stars) {
      star.age += dt;
      if (Math.hypot(star.x - this.x, star.z - this.z) > 2.2) continue;
      this.points++;
      this.ding(this.points);
      this.put(star);
    }
  }

  private pose(dt: number) {
    const { beat } = this.groove;
    this.me.group.position.set(this.x, 0.4, this.z);
    this.me.yaw = this.yaw + (this.spin > 0 ? this.spin * 2 * TAU : 0);
    if (this.outcome?.won) this.me.dance(4, this.ending * 2.4, dt);
    else if (this.music) this.me.dance(this.move, beat, dt);
    else if (this.caught)
      this.me.take(pose({ leftOut: 1.4, rightOut: 1.4, tall: 0.85, head: Math.sin(this.clock * 20) * 0.2 }), dt);
    for (const f of this.friends) {
      f.buddy.group.position.set(f.x, 0.4, f.z);
      if (this.music) f.buddy.dance(f.step + Math.floor(beat / 16), beat, dt);
      else if (f.clumsy > 0.75)
        f.buddy.take(pose({ leftOut: 1.5, rightOut: 1.7, lean: Math.sin(this.clock * 9) * 0.12, leftLeg: 0.9 }), dt, 5);
    }
    this.tiles.forEach((tile, i) => (tile.position.y = this.music && Math.floor(beat) % 6 === i ? 0.18 : -0.12));
    for (const star of this.stars) {
      star.mesh.visible = this.music;
      star.mesh.position.set(star.x, 2 + Math.sin(this.clock * 3 + star.x) * 0.3, star.z);
      star.mesh.rotation.y += dt * 3;
      star.mesh.scale.setScalar(Math.min(1, star.age * 4));
    }
    this.ball.rotation.y += this.music ? dt * 0.9 : 0;
    this.cone.position.set(this.x, 0, this.z);
    this.cone.visible = !this.music || this.demo;
    this.film(dt, [this.x * 0.45, 14.5, 21 + this.z * 0.45], [this.x * 0.5, 3.2, -5 + this.z * 0.45], 3);
  }
}

export const create = (context: Context, selection: Selection) => new Party(context, selection);
