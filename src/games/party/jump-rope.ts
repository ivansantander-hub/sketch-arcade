import { CatmullRomCurve3, Group, Mesh, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { Buddy, FRIENDS, pose } from '../../engine/buddy';
import type { Context, Selection } from '../../engine/game';
import { Groove, SCALES } from '../../engine/groove';
import { integer } from '../../engine/i18n';
import { Kit, light, loud } from '../../engine/kit';
import { mod, random, TAU } from '../../engine/math';
import { type Flick, type Hand, Play, STILL } from '../../engine/play';
import { css, ground } from '../../engine/shapes';

const GOAL = [30, 45, 60];
const TEMPO = [92, 104, 118];
const REACH = 11;
const HEIGHT = 4.2; // of the hands that swing the rope

/** Jump each time the rope passes under your feet; do a trick in the air for more points. */
class Rope extends Play {
  private readonly groove: Groove;
  private readonly me = new Buddy({
    skin: 0xffd9b8,
    shirt: 0xff5a36,
    trousers: 0x2f6fe0,
    ears: 'hair',
    extra: 0xff9a2e,
  });
  private readonly friends: Buddy[];
  private readonly turners: Buddy[];
  private readonly crowd: { buddy: Buddy; step: number }[] = [];
  private readonly rope = new Group();
  private jumps = 0;
  private turn = 0;
  private speed = 1;
  private y = 0;
  private vy = 0;
  private trick: Flick | undefined;
  private tangled = 0;
  private streak = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    this.groove = new Groove(context.sound, {
      tempo: TEMPO[level],
      root: 220,
      scale: SCALES.sunny,
      lead: 'triangle',
      seed: 402,
      kick: 'x...x...x...x.x.',
      snare: '..x...x...x...x.',
    });
    const rnd = random(12);
    this.scene.add(
      ground(200, (c) => {
        c.fillStyle = '#ffd98f';
        c.fillRect(-100, -100, 200, 200);
        c.lineWidth = 0.7;
        c.strokeStyle = '#ffffff';
        for (let i = 0; i < 7; i++) c.strokeRect(-26, -32 + i * 4, 4, 4);
        for (const [r, color] of [
          [16, 0xff8f6a],
          [12, 0x6fc8f0],
          [8, 0xffe45c],
          [4, 0xff8fc0],
        ] as const) {
          c.fillStyle = css(color);
          c.beginPath();
          c.ellipse(0, 0, r * 1.1, r * 0.72, 0, 0, TAU);
          c.fill();
        }
      }),
    );
    const kit = new Kit();
    // a school yard with a rainbow, a slide and a fence
    [0xff4f5a, 0xff9a2e, 0xffe03c, 0x5cd06a, 0x3fa0ff, 0xa56bf0].forEach((color, i) => {
      kit.add(new TorusGeometry(38 - i * 2.1, 1.1, 6, 60, Math.PI).translate(0, -4, -52), color);
    });
    for (let i = 0; i < 34; i++)
      kit.box(-66 + i * 4, 0, -34, 2.6, 7 + (i % 2), 0.8, [0x6fc8f0, 0xffffff, 0xff8fc0][i % 3]);
    kit
      .box(27, 0, -19, 4, 11, 4, 0xa56bf0)
      .box(27, 11, -19, 6, 0.6, 6, 0xffe03c)
      .box(20, 5, -19, 13.5, 0.7, 3.4, 0xff4f5a, 0, 0.78);
    for (const s of [-1, 1])
      kit.tube(-27 + s * 6, 0, -20, 0.4, 0.4, 13, 0x3fa0ff, 8).tube(-27 + s * 2, 4, -20, 0.1, 0.1, 9, 0x5a5a7a, 4);
    kit.box(-27, 13, -20, 13, 0.7, 0.7, 0x3fa0ff).box(-27, 3.6, -20, 5, 0.5, 2, 0xffe03c);
    for (let i = 0; i < 18; i++) {
      const x = -70 + i * 8.4;
      kit
        .tube(x, 0, -42, 0.8, 1, 7, 0xb8703c, 7)
        .ball(x, 11, -42, rnd.between(4.4, 6.4), rnd.pick([0x5cd06a, 0x35b86a, 0x9be05a]));
    }
    this.scene.add(kit.build());
    this.turners = [2, 4].map((i, k) => {
      const buddy = new Buddy({ ...FRIENDS[i], shirt: k ? 0x35b86a : 0xa56bf0 });
      buddy.group.scale.setScalar(1.35);
      buddy.group.position.set(k ? REACH + 0.4 : -REACH - 0.4, 0, 0);
      this.scene.add(buddy.group);
      return buddy;
    });
    this.friends = [1, 3, 0, 5].map((i, k) => {
      const buddy = new Buddy(FRIENDS[i]);
      buddy.group.position.set([-3.6, 3.6, -6.6, 6.6][k], 0, 0);
      this.scene.add(buddy.group);
      return buddy;
    });
    for (let i = 0; i < 6; i++) {
      const buddy = new Buddy({
        ...FRIENDS[(i * 5 + 1) % 6],
        shirt: rnd.pick([0xffe03c, 0x3fa0ff, 0xff4f5a, 0xffffff]),
      });
      buddy.group.position.set(-16 + i * 6.4, 0, -12 - (i % 2) * 2);
      buddy.group.scale.setScalar(0.9);
      this.crowd.push({ buddy, step: i });
      this.scene.add(buddy.group);
    }
    const points = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      return new Vector3(
        (t - 0.5) * 2 * (REACH - 1),
        -(Math.max(0, Math.sin(t * Math.PI)) ** 0.7) * (HEIGHT - 0.25),
        0,
      );
    });
    this.rope.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(points), 50, 0.2, 7), loud(0xff2e6a)));
    this.rope.position.set(0, HEIGHT, 1.2);
    this.scene.add(this.rope, this.me.group);
    light(this.scene, 52, { sun: 0xfff6e0, power: 2, sky: 0xffffff, ground: 0xffd98f, fill: 2.2, detail: 2048 });
    context.stage.begin({
      width: 200,
      sky: { top: 0x6fc8f8, low: 0xe8f8ff, cloud: 0xffffff, haze: 400 },
      reveal: false,
      seed: 3,
    });
    this.reset();
  }

  protected begin() {
    this.groove.reset();
    this.jumps = this.streak = this.y = this.vy = this.tangled = 0;
    this.turn = -3; // turns until the rope reaches the feet for the first time
    this.speed = 1;
    this.trick = undefined;
  }

  hud() {
    return [
      `${this.label('Jumps', 'Saltos')} ${this.jumps}/${GOAL[this.level]}`,
      integer(this.points),
      this.speed > 1 ? this.label('Fast!', '¡Rápido!') : `×${1 + Math.floor(this.streak / 10)}`,
      this.hearts(),
    ];
  }

  /** Seconds until the rope is under the feet. */
  private get due() {
    return ((1 - mod(this.turn, 1)) * this.groove.length * 2) / this.speed;
  }

  protected pilot(): Hand {
    if (this.y === 0 && this.due < 0.26 && this.due > 0.1 && this.turn > -1.2) return { ...STILL, press: true };
    return this.y > 1.2 && !this.trick && this.jumps % 3 === 1
      ? { ...STILL, flick: this.jumps % 2 ? 'left' : 'up' }
      : STILL;
  }

  protected step(dt: number) {
    const { press, flick } = this.hand;
    this.groove.update(dt, this.demo);
    if ((press || (flick === 'up' && this.y === 0)) && this.y === 0 && this.tangled <= 0) {
      this.vy = 14.5;
      this.trick = undefined;
      this.tone(300, 0.18, 0.1, 'sine', 640);
    } else if (flick && this.y > 0 && !this.trick) {
      this.trick = flick;
      this.points += 5;
      this.tone(700, 0.15, 0.08, 'triangle', 1100);
    }
    if (this.y > 0 || this.vy > 0) {
      this.vy -= 44 * dt;
      this.y = Math.max(0, this.y + this.vy * dt);
      if (this.y === 0) {
        this.vy = 0;
        this.noise(0.05, 0.06, 500);
      }
    }
    if (this.tangled > 0) {
      this.tangled -= dt;
      if (this.tangled <= 0) this.turn = -1.6;
    } else if (!this.outcome) {
      const before = Math.floor(this.turn);
      this.turn += (dt / (this.groove.length * 2)) * this.speed;
      if (Math.floor(this.turn) !== before && this.turn >= 0) this.pass();
    } else this.turn += dt * 0.8;
    this.pose(dt);
  }

  private pass() {
    if (this.y < 0.35) {
      this.tangled = 1.3;
      this.streak = 0;
      this.speed = 1;
      this.say({ en: 'Tangled!', es: '¡Enredo!' });
      if (this.hurt()) this.finish(false, { en: 'All tied up', es: 'Todo un nudo' }, this.points);
      return;
    }
    this.jumps++;
    this.streak++;
    this.points += 10 * (1 + Math.floor(this.streak / 10));
    this.ding(this.streak);
    if (this.jumps >= GOAL[this.level])
      return this.finish(true, { en: 'What legs!', es: '¡Qué piernas!' }, this.points, 2.4);
    // after a while the rope runs for eight jumps and rests again
    const fast = this.jumps % 20 >= 12;
    if (fast && this.speed === 1) this.say({ en: 'Faster!', es: '¡Más rápido!' });
    this.speed = fast ? 1.3 + this.level * 0.12 : 1;
    if (this.jumps % 10 === 0) this.say(`${this.jumps}!`);
  }

  private pose(dt: number) {
    const angle = this.tangled > 0 ? 0 : this.turn * TAU;
    this.rope.rotation.x = -angle;
    this.rope.position.z = 1.2;
    this.turners.forEach((buddy, i) => {
      buddy.yaw = i ? -1.35 : 1.35;
      const [out, front] = [0.35 * Math.cos(angle), 1.35 + 0.35 * Math.sin(angle)];
      buddy.take(
        pose({
          leftFront: front,
          rightFront: front,
          leftOut: 0.2 + out,
          rightOut: 0.2 + out,
          bend: 0.08 * Math.cos(angle),
        }),
        dt,
        30,
      );
    });
    const up = this.y > 0.05;
    this.me.group.position.set(0, this.y, 1.2);
    if (this.outcome?.won) this.me.dance(4, this.ending * 2.4, dt);
    else if (this.tangled > 0)
      this.me.take(pose({ leftOut: 1.5, rightOut: 1.5, lean: Math.sin(this.clock * 20) * 0.25, tall: 0.9 }), dt);
    else if (up && this.trick === 'up') this.me.take(pose({ leftOut: 2.4, rightOut: 2.4, apart: 1.1 }), dt, 26);
    else if (up && this.trick === 'down')
      this.me.take(pose({ leftFront: 1.5, rightFront: 1.5, leftLeg: 1.5, rightLeg: 1.5 }), dt, 26);
    else if (up && this.trick)
      this.me.take(
        pose({ leftOut: 1.5, rightOut: 1.5, turn: (this.trick === 'left' ? -1 : 1) * TAU * (this.vy > 0 ? 0.5 : 1) }),
        dt,
        9,
      );
    else
      this.me.take(
        up
          ? pose({ leftOut: 1.2, rightOut: 1.2, leftLeg: 0.5, rightLeg: 0.5 })
          : pose({ tall: 0.92, leftOut: 0.5, rightOut: 0.5 }),
        dt,
        24,
      );
    // the friends always jump on time
    const joined = Math.min(4, 1 + Math.floor(this.jumps / 8));
    const lift = Math.max(0, Math.cos(angle)) ** 0.8 * 2.2;
    this.friends.forEach((buddy, i) => {
      const inside = i < joined;
      buddy.group.position.y = inside && this.tangled <= 0 ? lift : 0;
      buddy.group.position.z += ((inside ? 1.2 : 9.5) - buddy.group.position.z) * Math.min(1, dt * 3);
      buddy.group.visible = inside || this.demo;
      buddy.take(
        pose({ leftOut: 0.6 + lift * 0.5, rightOut: 0.6 + lift * 0.5, leftLeg: lift * 0.25, rightLeg: lift * 0.25 }),
        dt,
      );
    });
    for (const { buddy, step } of this.crowd)
      buddy.dance(step + Math.floor(this.groove.beat / 8), this.groove.beat, dt);
    this.film(dt, [Math.sin(this.clock * 0.2) * 3, 9.5, 24.5], [0, 4, 0], 4);
  }
}

export const create = (context: Context, selection: Selection) => new Rope(context, selection);
