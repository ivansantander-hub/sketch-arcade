import { ConeGeometry, Group, type Mesh, SphereGeometry } from 'three';
import type { Context, Selection } from '../../engine/game';
import { integer } from '../../engine/i18n';
import { Kit, light, LOUD } from '../../engine/kit';
import { ease, random, TAU } from '../../engine/math';
import { type Flick, FLICKS, type Hand, Play, STILL } from '../../engine/play';
import { css, ground } from '../../engine/shapes';

const TURNS = [12, 16, 20];
const TIME = [2.6, 2, 1.55]; // seconds to copy the first pose; later ones are faster

/** How the neck, the wings and the legs stand in each pose. */
interface Stand {
  neck: number;
  curl: number;
  left: number;
  right: number;
  knee: number;
  lean: number;
}
const POSES: Record<Flick, Stand> = {
  up: { neck: 0, curl: 0, left: 1.9, right: 1.9, knee: 0, lean: 0 },
  down: { neck: 2.5, curl: 0.12, left: 0, right: 0, knee: 0, lean: 0.35 },
  left: { neck: 0.4, curl: 0.5, left: 1.5, right: 0, knee: 1, lean: 0 },
  right: { neck: 0.4, curl: 0.5, left: 0, right: 1.5, knee: -1, lean: 0 },
};
const IDLE: Stand = { neck: 0.3, curl: 0.45, left: 0, right: 0, knee: 0, lean: 0 };

class Flamingo {
  readonly group = new Group();
  private readonly body = new Group();
  private readonly beads: Mesh[] = [];
  private readonly wings: Mesh[] = [];
  private readonly legs: Mesh[] = [];
  private readonly head: Mesh;
  private now = { ...IDLE };

  constructor(color: number, dark: number, disguise = false) {
    const torso = new Kit()
      .add(new SphereGeometry(1.5, 18, 12).scale(0.85, 0.85, 1.25), color)
      .add(new ConeGeometry(0.8, 1.6, 7).rotateX(-2).translate(0, 0.3, -1.9), dark);
    // the player is a fox dressed up as a flamingo: the tail gives it away
    if (disguise)
      torso
        .add(new SphereGeometry(0.6, 12, 8).scale(1, 1, 2.6).rotateX(0.5).translate(0, 0.5, -2.8), 0xe8762c)
        .ball(0, 1.2, -4, 0.5, 0xfff6e8);
    this.body.add(torso.build(LOUD));
    for (let i = 0; i < 8; i++) {
      const bead = new Kit().ball(0, 0, 0, 0.42 - i * 0.02, color).build(LOUD);
      this.beads.push(bead);
      this.body.add(bead);
    }
    const head = new Kit().ball(0, 0, 0, 0.62, disguise ? 0xe8762c : color);
    head
      .add(new ConeGeometry(0.3, 1.3, 8).rotateX(2.1).translate(0, -0.28, 0.85), 0xfff0dc)
      .add(new ConeGeometry(0.2, 0.6, 8).rotateX(2.5).translate(0, -0.62, 1.22), 0x2a1a26);
    for (const s of [-1, 1]) {
      head.ball(s * 0.42, 0.16, 0.36, 0.17, 0xffffff).ball(s * 0.48, 0.16, 0.47, 0.09, 0x2a1a26);
      if (disguise) head.add(new ConeGeometry(0.26, 0.8, 5).rotateZ(-s * 0.3).translate(s * 0.36, 0.72, 0), 0xe8762c);
    }
    this.head = head.build(LOUD);
    this.body.add(this.head);
    for (const s of [-1, 1]) {
      const wing = new Kit()
        .add(new SphereGeometry(1, 12, 8).scale(1.5, 0.2, 0.9).translate(s * 1.3, 0, 0), dark)
        .add(new SphereGeometry(1, 12, 8).scale(0.9, 0.17, 0.62).translate(s * 2.3, 0, -0.2), color)
        .build(LOUD);
      wing.position.set(s * 0.9, 0.5, 0);
      this.wings.push(wing);
      const leg = new Kit().tube(0, -3.4, 0, 0.13, 0.13, 3.4, dark, 7).ball(0, -1.7, 0, 0.22, dark).build(LOUD);
      leg.position.set(s * 0.42, -0.9, 0);
      this.legs.push(leg);
      this.body.add(wing, leg);
    }
    this.body.position.y = 4.2;
    this.group.add(this.body);
  }

  take(goal: Stand, dt: number, sway: number, rate = 11) {
    const k = ease(rate, dt);
    const { now } = this;
    const mix = (a: number, b: number) => a + (b - a) * k;
    this.now = {
      neck: mix(now.neck, goal.neck),
      curl: mix(now.curl, goal.curl),
      left: mix(now.left, goal.left),
      right: mix(now.right, goal.right),
      knee: mix(now.knee, goal.knee),
      lean: mix(now.lean, goal.lean),
    };
    const p = this.now;
    let [y, z, a] = [0.7, 1.35, p.neck - p.curl * 2];
    for (const bead of this.beads) {
      bead.position.set(0, y, z);
      y += Math.cos(a) * 0.52;
      z += Math.sin(a) * 0.52;
      a += p.curl * 0.55;
    }
    this.head.position.set(0, y, z);
    this.head.rotation.x = p.neck > 1.4 ? 0.9 : 0;
    // its left wing is on the right of whoever looks at it, so mirror the pose
    this.wings[0].rotation.z = -p.left * 0.6;
    this.wings[1].rotation.z = p.right * 0.6;
    this.legs[0].rotation.x = p.knee > 0.3 ? -p.knee * 1.7 : 0;
    this.legs[1].rotation.x = p.knee < -0.3 ? p.knee * 1.7 : 0;
    this.body.rotation.set(p.lean, 0, sway * 0.05);
  }
}

/** A fox hides among the flamingos: copy their pose before the crocodile looks. */
class Lagoon extends Play {
  private readonly flock: { bird: Flamingo; delay: number }[] = [];
  private readonly me = new Flamingo(0xffb3c4, 0xf0708f, true);
  private readonly crocodile = new Group();
  private readonly jaw: Mesh;
  private wanted: Flick = 'up';
  private mine: Flick | undefined;
  private turn = 0;
  private left = 0;
  private stage: 'wait' | 'copy' | 'look' = 'wait';
  private good = false;
  private streak = 0;
  private total = 1;
  private think = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    const rnd = random(14);
    this.scene.add(
      ground(300, (c) => {
        c.fillStyle = '#8fd6d8';
        c.fillRect(-150, -150, 300, 300);
        for (let i = 0; i < 700; i++) {
          c.fillStyle = css(rnd.pick([0xa8e4e0, 0x7cc8d4, 0xf9cfd0, 0xffe3cf]));
          c.beginPath();
          c.ellipse(rnd.between(-150, 150), rnd.between(-150, 60), rnd.between(2, 9), rnd.between(0.3, 0.9), 0, 0, TAU);
          c.fill();
        }
      }),
    );
    const kit = new Kit();
    for (let i = 0; i < 17; i++)
      kit.add(
        new SphereGeometry(rnd.between(13, 26), 12, 7)
          .scale(1.7, rnd.between(0.35, 0.7), 0.7)
          .translate(-150 + i * 19, -2, -112),
        rnd.pick([0xb68fc9, 0xe59ab0, 0x9a86c4]),
      );
    for (let i = 0; i < 90; i++) {
      const x = rnd.pick([-1, 1]) * rnd.between(20, 62);
      const z = rnd.between(-50, 6);
      kit.add(
        new ConeGeometry(0.3, rnd.between(5, 11), 5).rotateZ(rnd.between(-0.2, 0.2)).translate(x, 3.5, z),
        rnd.pick([0x5fa86a, 0x7fbf6a, 0x4f9470]),
      );
      if (i % 3 === 0) kit.add(new SphereGeometry(0.42, 8, 6).scale(1, 2.6, 1).translate(x, 8.5, z), 0x9c5a3c);
    }
    for (let i = 0; i < 26; i++) {
      const x = rnd.between(-46, 46);
      const z = rnd.between(-44, -12);
      kit.tube(x, 0, z, 1.8, 1.8, 0.2, 0x4f9470, 14);
      if (i % 2)
        for (let p = 0; p < 7; p++)
          kit.add(
            new SphereGeometry(0.6, 8, 6)
              .scale(0.6, 1.4, 0.4)
              .rotateZ(0.6)
              .rotateY(p * 0.9)
              .translate(x, 0.8, z),
            0xffffff,
          );
    }
    kit.ball(34, 38, -140, 13, 0xffd98a);
    this.scene.add(kit.build());
    const spots = [
      [-15, -5],
      [-10, 1],
      [-5.4, -6],
      [5.4, -6],
      [10, 1],
      [15, -5],
      [-20, 2],
      [20, 2],
      [0, -11],
    ] as const;
    spots.forEach(([x, z], i) => {
      const bird = new Flamingo(i % 2 ? 0xff7f9f : 0xff94a8, 0xe0466f);
      bird.group.position.set(x, 0, z);
      this.flock.push({ bird, delay: 0.05 + i * 0.03 });
      this.scene.add(bird.group);
    });
    this.me.group.position.set(0, 0, 2.5);
    const croc = new Kit();
    croc.add(new SphereGeometry(3, 16, 10).scale(1.2, 0.55, 1.7), 0x4f9a55).box(0, 0.1, -5.6, 3.4, 0.9, 6.4, 0x4f9a55);
    for (const s of [-1, 1]) {
      croc
        .ball(s * 1.5, 1.7, 1, 1.1, 0x4f9a55)
        .ball(s * 1.5, 2, 0.25, 0.75, 0xfff6c8)
        .ball(s * 1.5, 2.05, -0.4, 0.33, 0x1d1722)
        .ball(s * 0.8, 1.1, -8.4, 0.35, 0x2f6a3a);
      for (let i = 0; i < 6; i++)
        croc.add(new ConeGeometry(0.22, 0.6, 5).rotateX(Math.PI).translate(s * 1.6, 0, -3.2 - i), 0xffffff);
    }
    this.crocodile.add(croc.build(LOUD));
    this.jaw = new Kit().box(0, -0.6, -3, 3, 0.6, 6, 0x3f8248).box(0, -0.1, -3, 2.4, 0.2, 5.4, 0xf0708f).build(LOUD);
    this.jaw.position.set(0, 0, -2.6);
    this.crocodile.add(this.jaw);
    this.crocodile.position.set(0, -5, 13);
    this.scene.add(this.me.group, this.crocodile);
    light(this.scene, 70, { sun: 0xffe0b0, power: 2, sky: 0xfff0f4, ground: 0xc9a0b8, fill: 2, detail: 2048 });
    context.stage.begin({
      width: 300,
      sky: { top: 0x9fc6ea, low: 0xffc9b0, cloud: 0xfff1e0, haze: 260 },
      reveal: false,
      seed: 5,
    });
    this.reset();
  }

  protected begin() {
    this.turn = this.streak = this.think = 0;
    this.stage = 'wait';
    this.left = 1.2;
    this.mine = undefined;
  }

  hud() {
    return [
      integer(this.points),
      `${Math.min(this.turn + 1, TURNS[this.level])}/${TURNS[this.level]}`,
      this.streak > 1 ? `×${this.streak}` : '×1',
      this.hearts(),
    ];
  }

  protected pilot(dt: number): Hand {
    if (this.stage !== 'copy' || this.mine === this.wanted) return STILL;
    this.think += dt;
    if (this.think < 0.55) return STILL;
    this.think = 0;
    return { ...STILL, flick: this.wanted };
  }

  protected step(dt: number) {
    this.left -= dt;
    if (this.hand.flick && this.stage !== 'look') {
      this.mine = this.hand.flick;
      this.tone(440, 0.09, 0.09, 'sine', 560);
    }
    if (this.left < 0 && !this.outcome) this.advance();
    this.pose(dt);
  }

  private advance() {
    if (this.stage === 'wait') {
      const others = FLICKS.filter((f) => f !== this.wanted);
      this.wanted = others[Math.floor(Math.random() * others.length)];
      this.stage = 'copy';
      this.total = this.left = TIME[this.level] * (1 - 0.4 * (this.turn / TURNS[this.level]));
      this.think = 0;
      this.tone(620, 0.14, 0.12, 'triangle', 760);
      return;
    }
    if (this.stage === 'copy') {
      this.stage = 'look';
      this.left = 1.15;
      this.good = this.mine === this.wanted;
      if (this.good) {
        this.streak++;
        this.points += 10 * Math.min(5, this.streak);
        this.ding(this.streak);
        this.say(
          this.streak % 5 === 0 ? { en: 'Pure flamingo!', es: '¡Puro flamenco!' } : { en: 'Good!', es: '¡Bien!' },
        );
      } else {
        this.streak = 0;
        this.say({ en: 'A fox!', es: '¡Un zorro!' });
        this.noise(0.4, 0.16, 600);
        if (this.hurt()) this.finish(false, { en: 'The crocodile laughed', es: 'El cocodrilo se rió' }, this.points);
      }
      return;
    }
    this.turn++;
    if (this.turn >= TURNS[this.level])
      return this.finish(true, { en: 'One of the flock!', es: '¡Uno más de la bandada!' }, this.points);
    this.stage = 'wait';
    this.left = 0.55;
  }

  private pose(dt: number) {
    const sway = Math.sin(this.clock * 2);
    const show = this.stage === 'wait' && this.turn === 0 ? IDLE : POSES[this.wanted];
    this.flock.forEach(({ bird, delay }, i) => bird.take(show, dt, Math.sin(this.clock * 2 + i), 9 / (1 + delay * 3)));
    const oops = this.stage === 'look' && !this.good;
    this.me.take(this.mine ? POSES[this.mine] : IDLE, dt, oops ? Math.sin(this.clock * 40) * 3 : sway, 15);
    const near = this.stage === 'copy' ? 1 - this.left / this.total : this.stage === 'look' ? 1 : 0;
    const y = -4.6 + Math.min(1, near * 1.25) * 4.8;
    this.crocodile.position.y += (y - this.crocodile.position.y) * ease(6, dt);
    this.crocodile.position.z = 14 - near * 2;
    this.jaw.rotation.x = oops ? -0.5 + Math.sin(this.clock * 25) * 0.2 : -0.05;
    this.film(dt, [Math.sin(this.clock * 0.3) * 1.5, 10.5, 29], [0, 4.6, -2], 4);
  }
}

export const create = (context: Context, selection: Selection) => new Lagoon(context, selection);
