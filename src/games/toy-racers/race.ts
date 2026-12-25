import {
  CircleGeometry,
  type Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Scene,
  Shape,
  ShapeGeometry,
  Vector3,
} from 'three';
import type { Context, Result, Session } from '../../engine/game';
import { currentLanguage, integer, seconds } from '../../engine/i18n';
import { Groove, SCALES } from '../../engine/groove';
import { PAD } from '../../engine/input';
import { Kit, LOUD, loud } from '../../engine/kit';
import { clamp, ease, mod, smooth, TAU } from '../../engine/math';
import { buildCar, type Car } from './cars';
import type { Mode } from './career/events';
import { Chain, clockTargets, drifter, driftTargets, lapsOf, type Rival, type Targets } from './career/rules';
import { CIRCUITS } from './circuits';
import { collide, hurt, impaired, repair, wear, type Zone } from './crash';
import { massOf } from './career/garage';
import { autopilot, drive, driveRival, newRacer, type Pedals, type Racer, type Tune } from './driving';
import { buildPlace, WORLD } from './places';
import { buildRibbon } from './ribbon';
import { HALF, Track } from './track';
import { buildVacuum, type Vacuum } from './vacuum';
import { Bits, Bodywork } from './wreck';

const PUDDLES = [0xe0492f, 0x9464c2, 0x3b8fd0, 0xef8fae, 0x57a94f];

/** What is raced: a free race or an event of the career. */
export interface Setup {
  circuit: number;
  car: number;
  paint?: number;
  tune: Tune;
  mode: Mode;
  rivals: readonly Rival[];
  /** Shows the start from the front before the countdown. */
  intro: boolean;
  /** The event of the career, for its targets. */
  event?: number;
  music: boolean;
  /** The last boss pulls back the cars around him. */
  magnet?: boolean;
}

/** How the race ended for the player. */
export interface Outcome {
  place: number;
  stars: number;
  time: number;
  points: number;
  bumpers: number;
  /** 0 to 1. */
  damage: number;
}

const INTRO = 3.6;
const CAUGHT = 6.2;

interface Entry {
  car: Car;
  racer: Racer;
  shadow: Mesh;
  roll: number;
  pitch: number;
  out: boolean;
  bodywork: Bodywork;
  smoke: number;
}

export class Race implements Session {
  readonly scene = new Scene();
  autopilot = false;
  demo = false;
  result: Result | undefined;
  outcome: Outcome | undefined;
  readonly laps: number;
  readonly targets: Targets | undefined;
  private readonly track: Track;
  private readonly vacuum: Vacuum | undefined;
  private readonly groove: Groove | undefined;
  private chain = new Chain();
  /** Seconds of nitro left. */
  private nitro = 0;
  private burning = false;
  private bumpers = 3;
  private safe = 0;
  private intro = 0;
  private pull = 0;
  private close = 0;
  private shake = 0;
  private readonly bits: Bits;
  private readonly patches: { mesh: Mesh; distance: number; side: number; wait: number }[];
  private readonly flow = new Vector3();
  private readonly contact = new Vector3();
  private readonly entries: Entry[];
  private readonly puddles: { mesh: Mesh; distance: number; side: number; wait: number }[];
  private readonly outline: [number, number][];
  private clock = 0;
  private countdown = 0;
  private beat = 0;
  private ending = 0;
  private place = 0;
  private stamps = 0;
  private flash = '';
  private flashTime = 0;
  private snap = true;
  private readonly spot = new Vector3();
  private readonly look = new Vector3();
  private readonly forward = new Vector3();
  private readonly up = new Vector3();
  private readonly right = new Vector3();
  private readonly basis = new Matrix4();
  private readonly turn = new Quaternion();

  constructor(
    private readonly context: Context,
    readonly setup: Setup,
  ) {
    const circuit = CIRCUITS[setup.circuit];
    this.laps = lapsOf(setup.mode);
    this.track = new Track(circuit);
    if (setup.event !== undefined && setup.mode === 'clock') this.targets = clockTargets(this.track, setup.event);
    if (setup.event !== undefined && setup.mode === 'drift') this.targets = driftTargets(this.track, setup.event);
    const sky = buildPlace(this.scene, circuit.place, this.track, setup.circuit + 1);
    this.scene.add(buildRibbon(this.track, circuit.color), this.gate());
    context.stage.begin({ width: WORLD, sky, reveal: true, seed: setup.circuit });
    const chase = setup.mode === 'chase';
    const models = [{ car: setup.car, paint: setup.paint }, ...(chase ? [] : setup.rivals.map(({ car }) => ({ car })))];
    this.entries = models.map((model: { car: number; paint?: number }) => {
      const car = buildCar(model.car, model.paint);
      const shadow = new Mesh(
        new CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(1.35, 1, 2.6),
        new MeshBasicMaterial({ color: 0x3c3a40, ...LOUD }),
      );
      this.scene.add(car.group, shadow);
      return {
        car,
        shadow,
        racer: newRacer(0, 0),
        roll: 0,
        pitch: 0,
        out: false,
        bodywork: new Bodywork(car),
        smoke: 0,
      };
    });
    if (chase) {
      this.vacuum = buildVacuum(setup.rivals[0]);
      this.scene.add(this.vacuum.group);
    }
    if (setup.music)
      this.groove = new Groove(context.sound, {
        tempo: 138 + (setup.circuit % 5) * 5,
        root: 82.4 * 2 ** ((setup.circuit % 4) / 12),
        scale: setup.mode === 'duel' || chase ? SCALES.east : SCALES.sly,
        lead: 'sawtooth',
        seed: setup.circuit * 17 + 3,
        kick: 'x...x...x..xx...',
        snare: '....x.......x..x',
      });
    this.puddles = [0.09, 0.2, 0.34, 0.45, 0.58, 0.69, 0.81, 0.92].map((at, i) =>
      this.puddle(this.freeSpot(at * this.track.length), i),
    );
    this.bits = new Bits(this.scene);
    this.patches = [0.27, 0.76].map((at, i) => this.patch(this.freeSpot(at * this.track.length), i ? 3.4 : -3.4));
    this.outline = this.track.samples.filter((_, i) => i % 4 === 0).map((s) => [s.p.x, s.p.z]);
    this.reset();
  }

  /** Puddles stay off loops and ramps, where nobody could choose to take them. */
  private freeSpot(distance: number) {
    let d = distance;
    while (
      this.track.at(d).loop ||
      this.track.at(d - 8).loop ||
      this.track.at(d + 8).loop ||
      Math.abs(this.track.at(d).t.y) > 0.2
    )
      d += 6;
    return d;
  }

  private puddle(distance: number, i: number) {
    const side = [2.8, -2.8, 0, 2.6, -2.6, 0, 2.8, -2.8][i];
    const shape = new Shape();
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * TAU;
      const r = 1.9 + 0.34 * Math.sin(a * 5 + i) + 0.2 * Math.sin(a * 3);
      if (k) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const mesh = new Mesh(new ShapeGeometry(shape), loud(PUDDLES[i % PUDDLES.length]));
    this.stand(mesh, distance, side, 0.12, 0);
    mesh.rotateX(-Math.PI / 2);
    this.scene.add(mesh);
    return { mesh, distance, side, wait: 0 };
  }

  /** A sticking plaster on the road: it mends whoever drives over it. */
  private patch(distance: number, side: number) {
    const mesh = new Kit()
      .box(0, 0, 0, 1.5, 0.16, 4.2, 0xf0b58c)
      .ball(0, 0.08, -2.1, 0.75, 0xf0b58c, 0.11)
      .ball(0, 0.08, 2.1, 0.75, 0xf0b58c, 0.11)
      .box(0, 0.1, 0, 1.3, 0.12, 1.5, 0xfff6e6)
      .box(0, 0.2, 0, 0.32, 0.06, 1.1, 0xe0261c)
      .box(0, 0.2, 0, 1, 0.07, 0.34, 0xe0261c)
      .build(LOUD);
    this.stand(mesh, distance, side, 0.1, 0.35);
    this.scene.add(mesh);
    return { mesh, distance, side, wait: 0 };
  }

  private gate() {
    const kit = new Kit();
    const wide = HALF + 1.6;
    for (const s of [-1, 1])
      for (let i = 0; i < 5; i++) kit.tube(s * wide, i * 2.6, 0, 0.8, 0.8, 2.6, i % 2 ? 0xffffff : 0xe0492f, 14);
    for (let i = 0; i < 16; i++)
      for (const y of [0, 1])
        kit.box(
          -wide + (i + 0.5) * (wide / 8),
          10.2 + y * 1.5,
          0,
          wide / 8,
          1.5,
          0.7,
          (i + y) % 2 ? 0xffffff : 0x2c2c33,
        );
    const gate = kit.build();
    this.stand(gate, 1.5, 0, 0, 0);
    return gate;
  }

  /** Puts an object on the track with its front along the road. */
  private stand(object: Mesh | Group, distance: number, side: number, height: number, angle: number) {
    this.track.locate(distance, side, height, object.position);
    this.track.axes(distance, this.forward, this.up);
    this.right.crossVectors(this.forward, this.up).normalize();
    this.basis.makeBasis(this.right, this.up, this.forward.negate());
    object.quaternion.setFromRotationMatrix(this.basis);
    if (angle) object.quaternion.multiply(this.turn.setFromAxisAngle(new Vector3(0, 1, 0), -angle));
  }

  reset() {
    const { rivals } = this.setup;
    this.entries.forEach((entry, i) => {
      // the player starts last, like every new driver
      const slot = i === 0 ? this.entries.length - 1 : i - 1;
      const rival = i ? rivals[i - 1] : undefined;
      entry.out = false;
      entry.car.group.visible = entry.shadow.visible = true;
      entry.racer = newRacer(
        -5 - slot * 4.4,
        slot % 2 ? 2.7 : -2.7,
        [0, -3, 2.8, -1, 1.2, 3.4][i],
        rival?.pace,
        rival?.hold,
        massOf(i ? (rival?.car ?? 0) : this.setup.car),
      );
      entry.bodywork.show(entry.racer.damage);
    });
    if (this.vacuum) this.vacuum.racer = newRacer(-40, 0, 0, this.setup.rivals[0].pace, this.setup.rivals[0].hold);
    this.result = this.outcome = undefined;
    this.clock = this.ending = 0;
    this.intro = this.demo || !this.setup.intro ? 0 : INTRO;
    this.countdown = this.demo ? 0 : 3.4;
    this.beat = 4;
    this.place = this.entries.length;
    this.flash = '';
    this.flashTime = 0;
    this.snap = true;
    this.chain = new Chain();
    this.nitro = this.setup.tune.tank * 0.4;
    this.burning = false;
    this.bumpers = 3;
    this.safe = 0;
    this.groove?.reset();
    for (const p of [...this.puddles, ...this.patches]) p.wait = 0;
    this.bits.clear();
    this.shake = 0;
    this.context.stage.paint.clear();
    this.context.stage.setColor(0, 0);
  }

  private order() {
    return this.entries
      .filter((entry) => !entry.out)
      .map((entry) => entry.racer)
      .sort((a, b) =>
        a.finished && b.finished ? a.finished - b.finished : a.finished ? -1 : b.finished ? 1 : b.distance - a.distance,
      );
  }

  hud() {
    const racer = this.entries[0].racer;
    const { mode } = this.setup;
    const { targets } = this;
    const place = racer.finished ? this.place : this.order().indexOf(racer) + 1;
    const lap = clamp(Math.floor(racer.distance / this.track.length) + 1, 1, this.laps);
    const es = currentLanguage() === 'es';
    const time = racer.finished || this.clock;
    const facts = [`${es ? 'Vuelta' : 'Lap'} ${lap}/${this.laps}`, seconds(time)];
    if (mode === 'clock' && targets) {
      // the best one that is still within reach
      const stars = targets.findLastIndex((target) => time <= target) + 1;
      return [stars ? `${'★'.repeat(stars)} ${seconds(targets[stars - 1])}` : '—', ...facts];
    }
    if (mode === 'drift' && targets) {
      const next = targets.findIndex((target) => this.chain.points < target);
      const goal = next < 0 ? '★★★' : `${'★'.repeat(next + 1)} ${integer(targets[next])}`;
      return [integer(this.chain.points), goal, ...facts];
    }
    if (mode === 'chase')
      return [
        `${es ? 'Defensas' : 'Bumpers'} ${'●'.repeat(this.bumpers)}`,
        `${es ? 'Aspiradora' : 'Vacuum'} ${integer(Math.max(0, this.gap()))} m`,
        ...facts,
      ];
    return [`${Math.max(1, place)}/${this.entries.filter((e) => !e.out).length}`, ...facts];
  }

  message() {
    if (this.intro > 0) return '';
    if (this.countdown > 0) return this.countdown > 3 ? '' : String(Math.ceil(this.countdown));
    if (this.clock < 0.8) return currentLanguage() === 'es' ? '¡Ya!' : 'Go!';
    if (this.flashTime > 0) return this.flash;
    return this.setup.mode === 'drift' && this.entries[0].racer.drift && this.chain.factor > 1
      ? `×${new Intl.NumberFormat(currentLanguage()).format(this.chain.factor)}`
      : '';
  }

  /** Speed and nitro, drawn like a dial. */
  gauge(c: CanvasRenderingContext2D, accent: string) {
    const { speed, boost } = this.entries[0].racer;
    const from = Math.PI * 0.8;
    const sweep = Math.PI * 1.4;
    const ink = c.strokeStyle;
    c.lineCap = 'round';
    c.lineWidth = 5;
    for (let i = 0; i <= 14; i++) {
      const a = from + (i / 14) * sweep;
      const inner = i % 2 ? 92 : 84;
      c.beginPath();
      c.moveTo(130 + Math.cos(a) * inner, 130 + Math.sin(a) * inner);
      c.lineTo(130 + Math.cos(a) * 100, 130 + Math.sin(a) * 100);
      c.stroke();
    }
    const share = clamp(this.nitro / Math.max(0.1, this.setup.tune.tank), 0, 1);
    c.lineWidth = 14;
    c.globalAlpha = 0.22;
    c.beginPath();
    c.arc(130, 130, 116, from, from + sweep);
    c.stroke();
    c.globalAlpha = 1;
    if (share > 0.01) {
      c.strokeStyle = accent;
      c.beginPath();
      c.arc(130, 130, 116, from, from + sweep * share);
      c.stroke();
    }
    const a = from + clamp(Math.abs(speed) / 74, 0, 1) * sweep + (boost > 0 ? Math.sin(this.clock * 60) * 0.02 : 0);
    c.strokeStyle = accent;
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(130 - Math.cos(a) * 14, 130 - Math.sin(a) * 14);
    c.lineTo(130 + Math.cos(a) * 78, 130 + Math.sin(a) * 78);
    c.stroke();
    c.strokeStyle = ink;
    c.beginPath();
    c.arc(130, 130, 9, 0, TAU);
    c.fill();
    c.textAlign = 'center';
    c.fillText(integer(Math.abs(speed) * 5), 130, 206);
    this.drawDamage(c);
  }

  map(c: CanvasRenderingContext2D) {
    drawOutline(c, this.outline, 340, 292, 9, 0.93);
    for (const entry of [...this.entries].reverse()) {
      if (entry.out) continue;
      const { p } = this.track.at(entry.racer.distance);
      c.fillStyle = `#${entry.car.paint.toString(16).padStart(6, '0')}`;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(170 + p.x * 0.86, 146 + p.z * 0.86, entry === this.entries[0] ? 12 : 8, 0, TAU);
      c.fill();
      c.stroke();
    }
    if (this.vacuum) {
      const { p } = this.track.at(this.vacuum.racer.distance);
      c.fillStyle = Math.floor(this.clock * 6) % 2 ? '#e0261c' : '#2f6fe0';
      c.beginPath();
      c.arc(170 + p.x * 0.86, 146 + p.z * 0.86, 15, 0, TAU);
      c.fill();
      c.stroke();
    }
  }

  /** The car from above: each side goes from paper to red. */
  private drawDamage(c: CanvasRenderingContext2D) {
    const { damage } = this.entries[0].racer;
    c.save();
    c.translate(322, 128);
    c.lineWidth = 5;
    c.lineJoin = 'round';
    const zones: [Zone, [number, number][]][] = [
      [
        'front',
        [
          [-34, -52],
          [-24, -78],
          [24, -78],
          [34, -52],
          [18, -34],
          [-18, -34],
        ],
      ],
      [
        'rear',
        [
          [-34, 56],
          [-28, 78],
          [28, 78],
          [34, 56],
          [18, 40],
          [-18, 40],
        ],
      ],
      [
        'left',
        [
          [-34, -52],
          [-18, -34],
          [-18, 40],
          [-34, 56],
        ],
      ],
      [
        'right',
        [
          [34, -52],
          [18, -34],
          [18, 40],
          [34, 56],
        ],
      ],
    ];
    for (const [zone, line] of zones) {
      const amount = damage[zone];
      c.beginPath();
      for (const point of line) c.lineTo(...point);
      c.closePath();
      // from cream through yellow to red
      const hue = 48 - Math.min(1, amount * 1.2) * 44;
      c.fillStyle = `hsl(${hue} ${amount < 0.02 ? 40 : 88}% ${amount < 0.02 ? 93 : 66 - amount * 20}%)`;
      if (amount > 0.75 && Math.floor(this.clock * 5) % 2) c.fillStyle = '#fff';
      c.fill();
      c.stroke();
    }
    c.restore();
  }

  private pedals(): Pedals {
    const { input } = this.context;
    const me = this.entries[0].racer;
    if (this.autopilot && this.setup.mode === 'drift' && !this.demo) return drifter(me, this.track);
    if (this.autopilot || me.finished) return autopilot(me, this.track);
    const touch = input.device === 'touch';
    return {
      steer: input.x,
      gas: Math.max(input.key('ArrowUp', 'KeyW') || touch ? 1 : 0, input.button(PAD.RT), input.button(PAD.A)),
      brake: Math.max(input.key('ArrowDown', 'KeyS') ? 1 : 0, input.button(PAD.LT), input.button(PAD.B)),
      drift:
        input.key('Space') ||
        input.button(PAD.X) > 0 ||
        input.button(PAD.RB) > 0 ||
        (touch && Math.abs(input.x) > 0.96),
    };
  }

  private wantsNitro(me: Racer) {
    const { input } = this.context;
    if (this.demo || me.finished || me.speed < 8) return false;
    if (this.autopilot) return this.nitro > 0.9 || (this.burning && this.nitro > 0.1);
    if (input.tap) return !this.burning;
    if (input.device === 'touch') return this.burning;
    return input.key('ShiftLeft', 'ShiftRight', 'KeyN') || input.button(PAD.Y) > 0 || input.button(PAD.LB) > 0;
  }

  private burn(me: Racer, dt: number) {
    // a broken tank holds less
    const tank = impaired(this.setup.tune, me.damage).tank;
    if (!tank) return;
    if (me.drift) this.nitro += dt * 0.42;
    this.nitro = clamp(this.nitro, 0, tank);
    const wants = this.wantsNitro(me);
    // a drop is not enough to start, but it can be used up
    const on = wants && this.nitro > (this.burning ? 0 : 0.2);
    if (on && !this.burning) {
      this.context.sound.noise(0.5, 0.12, 900);
      this.context.input.rumble(260, 0.6);
    }
    this.burning = on;
    if (!on) return;
    this.nitro = Math.max(0, this.nitro - dt);
    me.boost = Math.max(me.boost, 0.12);
  }

  update(dt: number) {
    const { sound, input, stage } = this.context;
    if (!this.demo) this.groove?.update(dt, false);
    if (this.intro > 0) {
      this.intro -= dt;
      if (input.hitButton(PAD.A, PAD.B) || input.hitKey('Enter', 'Space') || input.tap) this.intro = 0;
      if (this.intro <= 0) this.snap = true;
    } else if (this.countdown > 0) {
      this.countdown -= dt;
      const beat = Math.ceil(this.countdown);
      if (beat < this.beat && beat < 4) {
        this.beat = beat;
        sound.tone(beat > 0 ? 440 : 880, 0.3);
      }
    } else {
      this.clock += dt;
      this.flashTime -= dt;
      this.race(dt);
    }
    const me = this.entries[0].racer;
    this.paint(me);
    for (const entry of this.entries) if (!entry.out) this.pose(entry, dt);
    if (this.vacuum) this.poseVacuum(this.vacuum, dt);
    for (const puddle of this.puddles) {
      puddle.wait -= dt;
      puddle.mesh.visible = puddle.wait <= 0;
    }
    for (const patch of this.patches) {
      patch.wait -= dt;
      patch.mesh.visible = patch.wait <= 0;
    }
    this.bits.update(dt);
    if (me.finished) {
      this.ending += dt;
      stage.setColor(smooth(0.2, 2.6, this.ending), 1);
      if (this.ending > 3.2 && !this.result) {
        this.outcome = this.judge(me);
        const title =
          this.outcome.stars === 3
            ? { en: 'You won!', es: '¡Ganaste!' }
            : {
                en: `You came ${this.place}${['st', 'nd', 'rd'][this.place - 1] ?? 'th'}`,
                es: `Llegaste ${this.place}.º`,
              };
        this.result = { won: this.outcome.stars > 0, title, score: me.finished };
      }
    } else stage.setColor(0, clamp(this.clock / 40, 0, 0.8));
    this.film(me, dt);
    if (!this.demo) sound.engine(56 + Math.abs(me.speed) * 3.4 + (me.boost > 0 ? 42 : 0) - this.cough(me), 0.034);
    if (input.hitKey('KeyR') && !me.finished) Object.assign(me, { side: 0, angle: 0 });
  }

  private judge(me: Racer): Outcome {
    const { mode } = this.setup;
    const { targets, place, bumpers } = this;
    const { points } = this.chain;
    const time = me.finished;
    const stars = {
      race: () => clamp(4 - place, 0, 3),
      knockout: () => clamp(4 - place, 0, 3),
      duel: () => (place === 1 ? 3 : 0),
      clock: () => (targets ? targets.filter((target) => time <= target).length : 0),
      drift: () => (targets ? targets.filter((target) => points >= target).length : 0),
      chase: () => bumpers,
    }[mode]();
    return { place, stars, time, points, bumpers, damage: wear(me.damage) };
  }

  private race(dt: number) {
    const { sound, input } = this.context;
    const me = this.entries[0].racer;
    const racers = this.entries.filter((entry) => !entry.out).map((entry) => entry.racer);
    this.burn(me, dt);
    const events = drive(me, this.track, this.pedals(), dt, this.setup.tune);
    if (!me.finished) this.chain.update(me, dt);
    for (const racer of racers.slice(1)) driveRival(racer, this.track, racers, me, this.clock, dt);
    if (this.demo) {
      if (me.distance > this.track.length * 30) this.reset();
    } else {
      if (events.scrape && Math.random() < 0.2) {
        sound.noise(0.1, 0.05, 2200);
        input.rumble(60, 0.25);
      }
      if (events.landed) {
        sound.tone(85, 0.18, 0.2, 'square', 0, 40);
        input.rumble(150, 0.6);
      }
      if (events.turbo) this.celebrate(events.turbo > 1 ? '★★' : '★');
    }
    if (events.crash) this.impact(me, events.crash);
    this.collisions(racers);
    this.mend(me);
    for (const puddle of this.puddles) {
      const away = mod(me.distance - puddle.distance + 6, this.track.length) - 6;
      if (puddle.wait > 0 || Math.abs(away) > 2.4 || Math.abs(me.side - puddle.side) > 2.4 || me.height > 1) continue;
      puddle.wait = 6;
      me.boost = Math.max(me.boost, 1.3);
      this.nitro += 0.5;
      this.context.stage.paint.burst(puddle.mesh.position.x, puddle.mesh.position.z, 74);
      if (!this.demo) this.celebrate('');
    }
    if (this.demo) return;
    if (this.setup.magnet) this.attract(me, racers[1], dt);
    if (this.vacuum) this.hunt(this.vacuum, me, dt);
    if (this.setup.mode === 'knockout') this.knockOut(me);
    for (const racer of racers) {
      if (racer.finished || racer.distance < this.laps * this.track.length) continue;
      racer.finished = this.clock;
      if (racer !== me) continue;
      this.stop(this.order().indexOf(me) + 1);
    }
  }

  /** The race is over for the player. */
  private stop(place: number) {
    const me = this.entries[0].racer;
    me.finished ||= this.clock;
    this.place = place;
    if (this.groove) this.groove.playing = false;
    if (place <= 3) this.context.sound.chord([523, 659, 784, 1046], 0.13);
    else this.context.sound.chord([392, 330, 262], 0.16);
    this.context.input.rumble(400, 0.8);
  }

  private say(en: string, es: string, time = 1.3) {
    this.flash = currentLanguage() === 'es' ? es : en;
    this.flashTime = time;
  }

  /** At the end of each lap the last two cars leave the race. */
  private knockOut(me: Racer) {
    if (me.finished) return;
    const alive = this.order();
    const rest = alive.length - 2;
    const lap = 4 - alive.length / 2;
    if (rest < 2 || alive[rest - 1].distance < lap * this.track.length) return;
    for (const racer of alive.slice(rest)) {
      const entry = this.entries.find((e) => e.racer === racer);
      if (racer === me) {
        this.say('Knocked out', 'Eliminado');
        this.stop(alive.indexOf(me) + 1);
      } else if (entry) {
        entry.out = true;
        entry.car.group.visible = entry.shadow.visible = false;
      }
    }
    if (!me.finished) this.say('Two out!', '¡Dos menos!');
  }

  /** The vacuum follows the noise; each time it arrives it eats a bumper. */
  private hunt(vacuum: Vacuum, me: Racer, dt: number) {
    const { racer } = vacuum;
    driveRival(racer, this.track, [racer], me, this.clock, dt);
    racer.side *= 0.97;
    this.safe -= dt;
    const gap = me.distance - racer.distance;
    const beat = Math.floor(this.clock * 2.4);
    if (beat !== Math.floor((this.clock - dt) * 2.4) && !me.finished)
      this.context.sound.tone(beat % 2 ? 620 : 480, 0.3, clamp(0.07 - gap / 1400, 0.012, 0.07), 'square');
    if (gap > CAUGHT || this.safe > 0 || me.finished) return;
    this.safe = 4;
    this.bumpers--;
    hurt(me, 'rear', 0.25);
    racer.speed *= 0.2;
    me.boost = Math.max(me.boost, 1.4);
    this.context.sound.noise(0.5, 0.3, 500);
    this.context.input.rumble(500, 1);
    if (this.bumpers > 0) return this.say('Ouch!', '¡Ay!');
    this.say('Vacuumed', 'Aspirado', 2);
    this.stop(4);
  }

  private gap() {
    return this.vacuum ? this.entries[0].racer.distance - this.vacuum.racer.distance - CAUGHT : Infinity;
  }

  /** Every few seconds the magnet slows down whoever is close to it. */
  private attract(me: Racer, boss: Racer, dt: number) {
    if (me.finished) return;
    this.pull += dt;
    const phase = this.pull % 5;
    const gap = Math.abs(me.distance - boss.distance);
    if (phase > 1.3 || gap > 11 || this.clock < 5) return;
    me.speed = Math.max(24, me.speed - 15 * dt);
    if (phase - dt <= 0 || this.flashTime <= 0) {
      this.say('Magnet!', '¡Imán!', 0.6);
      this.context.sound.tone(90, 0.5, 0.12, 'sawtooth', 0, 45);
    }
  }

  /** A broken engine loses the beat. */
  private cough(me: Racer) {
    return me.damage.front > 0.35 && Math.sin(this.clock * 23) + Math.sin(this.clock * 37) > 1.1 ? 45 : 0;
  }

  private collisions(racers: readonly Racer[]) {
    const kept = this.demo ? racers.map((racer) => ({ ...racer.damage })) : [];
    racers.forEach((a, i) => {
      for (const b of racers.slice(i + 1)) {
        const hit = collide(a, b, this.track.length);
        if (hit && hit.power > 3) this.impact(hit.a, hit.power, hit.b);
      }
    });
    // behind the menu nobody gets hurt
    kept.forEach((damage, i) => Object.assign(racers[i].damage, damage));
  }

  /** What is seen, heard and felt of a blow. */
  private impact(a: Racer, power: number, b?: Racer) {
    const { sound, input } = this.context;
    const me = this.entries[0].racer;
    if (b) {
      this.track.locate((a.distance + b.distance) / 2, (a.side + b.side) / 2, a.height + 0.9, this.contact);
    } else this.track.locate(a.distance, a.side + Math.sign(a.side) * 1.1, a.height + 0.9, this.contact);
    this.track.axes(a.distance, this.flow, this.up);
    this.flow.multiplyScalar(a.speed);
    const paint = this.entries.find((entry) => entry.racer === (b ?? a))?.car.paint ?? 0xdfe6ee;
    if (power > 5) this.bits.burst(this.contact, this.flow, power, paint);
    if (this.demo) return;
    const mine = a === me || b === me;
    const loud = clamp(power / 22, 0.1, 1) * (mine ? 1 : 0.25);
    sound.noise(0.12 + loud * 0.3, loud * 0.32, 700 + Math.random() * 900);
    sound.tone(150 - loud * 60, 0.12 + loud * 0.16, loud * 0.24, 'square', 0, 45);
    if (!mine) return;
    // metal that goes on ringing
    if (power > 9) sound.tone(1300 + Math.random() * 500, 0.35, 0.05, 'triangle', 0.03);
    this.shake = Math.max(this.shake, clamp(power / 26, 0, 0.9));
    input.rumble(90 + power * 14, clamp(power / 18, 0.2, 1));
    if (me.whirl) this.say('Crash!', '¡Trancazo!', 0.9);
  }

  private mend(me: Racer) {
    if (this.demo || me.finished || wear(me.damage) < 0.02) return;
    for (const patch of this.patches) {
      const away = mod(me.distance - patch.distance + 6, this.track.length) - 6;
      if (patch.wait > 0 || Math.abs(away) > 3 || Math.abs(me.side - patch.side) > 2 || me.height > 1) continue;
      patch.wait = 12;
      repair(me, 0.4);
      this.say('Mended!', '¡Arreglado!', 0.9);
      this.context.sound.chord([440, 554, 659], 0.07);
    }
  }

  private celebrate(text: string) {
    this.flash = text;
    this.flashTime = 0.7;
    this.context.sound.chord([330, 440, 660], 0.06);
    this.context.input.rumble(240, 0.75);
  }

  private paint(me: Racer) {
    const { paint } = this.context.stage;
    const { p } = this.track.at(me.distance);
    paint.stamp(p.x, p.z, me.boost > 0 ? 28 : 20, 0.2);
    const rivals = this.entries.slice(1).filter((entry) => !entry.out);
    if (!rivals.length) return;
    const other = rivals[this.stamps++ % rivals.length].racer;
    const { p: q } = this.track.at(other.distance);
    paint.stamp(q.x, q.z, 12, 0.3);
  }

  private poseVacuum(vacuum: Vacuum, dt: number) {
    const { racer } = vacuum;
    this.stand(vacuum.group, racer.distance, racer.side, 0.2 + racer.height, racer.angle);
    vacuum.spin(this.clock, dt);
  }

  private pose(entry: Entry, dt: number) {
    const { car, racer, shadow } = entry;
    const drifting = racer.drift * 0.42;
    const yaw = racer.angle + drifting + racer.whirl;
    this.stand(car.group, racer.distance, racer.side, 0.06 + racer.height, yaw);
    const lean = racer.airborne ? clamp(racer.fall / 60, -0.3, 0.3) - this.track.at(racer.distance).t.y : 0;
    entry.pitch += (lean - entry.pitch) * Math.min(1, dt * 9);
    entry.roll += (racer.steer * clamp(racer.speed / 45, 0, 1) * 0.1 - entry.roll) * Math.min(1, dt * 8);
    // bent wheels: the car leans on them and hobbles
    const { damage } = racer;
    const lame = damage.left - damage.right;
    const hop = Math.max(damage.left, damage.right) * Math.sin(racer.distance * 1.4) * 0.035;
    car.group.rotateX(entry.pitch).rotateZ(entry.roll + lame * 0.09 + hop);
    entry.bodywork.show(damage);
    this.smoke(entry, dt);
    for (const wheel of car.wheels) {
      wheel.tyre.rotation.x -= (racer.speed * dt) / wheel.radius;
      const bent = wheel.hub.position.x > 0 ? damage.right : -damage.left;
      wheel.hub.rotation.z = -bent * (0.3 + Math.sin(wheel.tyre.rotation.x) * 0.12);
      if (wheel.front) wheel.hub.rotation.y = -(racer.steer * 0.4 - racer.drift * 0.3);
    }
    this.stand(shadow, racer.distance, racer.side, 0.08, yaw);
  }

  /** The more broken the engine, the thicker and darker the smoke. */
  private smoke(entry: Entry, dt: number) {
    const { racer } = entry;
    const { front } = racer.damage;
    if (front < 0.35) return;
    entry.smoke += dt * (4 + front * 18);
    if (entry.smoke < 1) return;
    entry.smoke = 0;
    this.track.locate(racer.distance - 0.6, racer.side, racer.height + 1.5, this.contact);
    this.track.axes(racer.distance, this.flow, this.up);
    this.bits.puff(this.contact, this.flow.multiplyScalar(racer.speed), front > 0.7);
  }

  /** The camera rides on the track behind the car, so it also goes around the loops. */
  private film(me: Racer, dt: number) {
    const { camera } = this.context.stage;
    if (this.demo) {
      // behind the menu the camera walks around the chosen car
      const a = this.clock * 0.35 + 2.4;
      this.stand(this.entries[0].shadow, me.distance, me.side, 0.08, me.angle);
      this.track.axes(me.distance, this.forward, this.up);
      this.right.crossVectors(this.forward, this.up);
      this.track.locate(me.distance, me.side, me.height + 1, this.look);
      this.spot
        .copy(this.look)
        .addScaledVector(this.forward, Math.cos(a) * 7.4)
        .addScaledVector(this.right, Math.sin(a) * 5)
        .addScaledVector(this.up, 2.2);
      camera.position.copy(this.spot);
      camera.up.copy(this.up);
      camera.lookAt(this.look);
      this.setFov(52, 1);
      this.snap = true;
      return;
    }
    if (this.intro > 0) return this.filmStart();
    // the camera steps back to show the vacuum when it is close, except inside a loop
    const near = this.track.at(me.distance).loop || me.finished ? 0 : smooth(24, 9, this.gap());
    this.close += (near - this.close) * ease(2.5, dt);
    const fast = clamp(me.speed / 55, 0, 1);
    this.track.locate(
      me.distance - 8.4 - fast * 1.2 - this.close * 10,
      me.side * 0.82 - me.angle * 3 - me.drift,
      3.5 + me.height * 0.75 + this.close * 6.5,
      this.spot,
    );
    camera.position.lerp(this.spot, this.snap ? 1 : ease(16, dt));
    this.track.locate(me.distance + 7, me.side * 0.9 + me.angle * 3, 1.3 + me.height * 0.8, this.spot);
    this.look.lerp(this.spot, this.snap ? 1 : ease(18, dt));
    this.track.axes(me.distance, this.forward, this.up);
    camera.up.lerp(this.up, this.snap ? 1 : ease(9, dt)).normalize();
    camera.lookAt(this.look);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    if (this.shake) {
      const swing = this.shake ** 2 * 0.11;
      camera.rotateZ(Math.sin(this.clock * 71) * swing).rotateX(Math.sin(this.clock * 53) * swing);
    }
    this.setFov(66 + fast * 12 + (me.boost > 0 ? 8 : 0), this.snap ? 1 : ease(5, dt));
    this.snap = false;
  }

  /** Before the countdown the camera flies low past the cars on the grid. */
  private filmStart() {
    const { camera } = this.context.stage;
    const t = 1 - this.intro / INTRO;
    if (this.vacuum) {
      // the vacuum wakes up right behind the car
      this.track.locate(-18 + t * 9, 5 - t * 8, 2 + t * 4.5, camera.position);
      this.track.locate(-40 + t * 14, 0, 2.4, this.look);
      this.track.axes(0, this.forward, this.up);
      camera.up.copy(this.up);
      camera.lookAt(this.look);
      this.setFov(50, 1);
      this.snap = true;
      return;
    }
    const last = -5 - (this.entries.length - 1) * 4.4;
    this.track.locate(9 + (last - 6) * t, 6.4 - t * 2.4, 1.5 + t * 1.2, camera.position);
    this.track.locate(-3 + (last + 3) * t, -0.6, 1, this.look);
    this.track.axes(0, this.forward, this.up);
    camera.up.copy(this.up);
    camera.lookAt(this.look);
    this.setFov(50, 1);
    this.snap = true;
  }

  private setFov(goal: number, amount: number) {
    const { camera } = this.context.stage;
    if (Math.abs(goal - camera.fov) < 0.02) return;
    camera.fov += (goal - camera.fov) * amount;
    camera.updateProjectionMatrix();
  }

  /** For the tests. */
  facts() {
    const { racer } = this.entries[0];
    const behind = this.entries.slice(1).map((e) => Math.round(e.racer.distance - racer.distance));
    return {
      ...racer,
      nitro: this.nitro,
      points: this.chain.points,
      bumpers: this.bumpers,
      outcome: this.outcome,
      lap: racer.distance / this.track.length,
      length: this.track.length,
      behind,
    };
  }
}

export function drawOutline(
  c: CanvasRenderingContext2D,
  line: readonly (readonly [number, number])[],
  w: number,
  h: number,
  thick: number,
  fill: number,
) {
  const k = (Math.min(w, h) * fill) / (WORLD - 24);
  c.lineJoin = 'round';
  c.lineWidth = thick;
  c.beginPath();
  for (const [x, z] of line) c.lineTo(w / 2 + x * k, h / 2 + z * k);
  c.closePath();
  c.stroke();
}
