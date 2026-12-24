import { BoxGeometry, type Mesh, SphereGeometry, TorusGeometry } from 'three';
import { Buddy, pose } from '../../engine/buddy';
import type { Context, Selection } from '../../engine/game';
import { Groove, SCALES } from '../../engine/groove';
import { integer } from '../../engine/i18n';
import { Kit, light, LOUD } from '../../engine/kit';
import { random, TAU } from '../../engine/math';
import { type Flick, type Hand, Play, STILL } from '../../engine/play';
import { figures, plate } from '../../engine/shapes';

const LANES: readonly Flick[] = ['left', 'down', 'up', 'right'];
const COLORS: Record<Flick, number> = { left: 0xff4f8a, down: 0x36c5ff, up: 0x4ade5a, right: 0xffc22e };
const TURN: Record<Flick, number> = { up: 0, left: Math.PI / 2, down: Math.PI, right: -Math.PI / 2 };
const TEMPO = [100, 116, 132];
const BEATS = 104; // the length of the song
const SPEED = 9; // units of conveyor per beat
const HIT = 9; // place of the line
const POSES: Record<Flick, ReturnType<typeof pose>> = {
  left: pose({ rightOut: 1.57, leftOut: 0.3, leftFront: 1.5, turn: -0.5, lean: 0.12 }),
  right: pose({ leftOut: 1.57, rightOut: 0.3, rightFront: 1.5, turn: 0.5, lean: -0.12 }),
  up: pose({ leftOut: 3, rightOut: 3, y: 0.7 }),
  down: pose({ leftOut: 0.9, rightOut: 0.9, leftFront: 0.9, rightFront: 0.9, tall: 0.72 }),
};

interface Note {
  beat: number;
  lane: Flick;
  mesh: Mesh;
  done: 'no' | 'hit' | 'miss';
}

/** Arrows come down the conveyor belt: push each direction when it reaches the line and the robots dance. */
class Factory extends Play {
  private readonly groove: Groove;
  private readonly robots: Buddy[];
  private readonly notes: Note[] = [];
  private readonly pads: Record<Flick, Mesh>;
  private readonly gears: Mesh[] = [];
  private streak = 0;
  private best = 0;
  private hits = 0;
  private last: Flick | undefined;
  private lastAge = 9;
  private readonly glow: Record<Flick, number> = { left: 0, down: 0, up: 0, right: 0 };

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    this.groove = new Groove(context.sound, {
      tempo: TEMPO[level],
      root: 164.8,
      scale: SCALES.sly,
      lead: 'square',
      seed: 808 + level,
      kick: 'x.....x.x.....x.',
      snare: '....x.......x...',
    });
    const rnd = random(70);
    const kit = new Kit();
    kit.box(0, -3, -20, 140, 2, 100, 0x3a4270).box(0, -1, -10, 15, 0.7, 60, 0x222848);
    for (const s of [-1, 1]) kit.box(s * 7.8, -1, -10, 0.8, 1.6, 60, 0xffc22e);
    for (let i = 0; i < 20; i++) kit.box(0, -0.3, 18 - i * 3, 15, 0.12, 0.35, 0x4a548a);
    kit.box(0, -3, -46, 150, 50, 3, 0x515ca0);
    for (let i = 0; i < 26; i++) {
      const x = -62 + i * 5;
      kit.box(x, 22 + (i % 3) * 3, -44, 3.6, 2.4, 0.8, rnd.pick([0xff4f8a, 0x36c5ff, 0x4ade5a, 0xffc22e]));
      if (i % 4 === 0) kit.tube(x, -2, -41, 1.8, 1.8, 40, 0x7a86c8, 12).ring(x, 9, -41, 2, 0.5, 0xffc22e);
    }
    for (const s of [-1, 1]) {
      kit
        .box(s * 26, -2, -20, 11, 13, 11, 0x7a86c8)
        .box(s * 26, 2, -14.4, 7, 6, 0.6, 0x8ff7ff)
        .box(s * 26, 11, -20, 5, 6, 5, 0xff4f8a);
      for (let i = 0; i < 4; i++)
        kit.ball(s * (22.6 + i * 2.2), 9.4, -14.2, 0.7, [0xff4f8a, 0x4ade5a, 0xffc22e, 0x36c5ff][i]);
      kit.box(s * 14, -2, -26, 7, 3.4, 7, 0x4a548a);
    }
    kit.box(0, -2, -27, 11, 4.4, 8, 0x4a548a).box(0, 2.4, -23.2, 10, 0.6, 0.6, 0xffc22e);
    this.scene.add(kit.build());
    for (const [x, y, r] of [
      [-20, 24, 6],
      [-9.5, 28, 4.4],
      [20, 24, 6],
      [9.5, 28, 4.4],
    ] as const) {
      const gear = new Kit().add(new TorusGeometry(r, r * 0.24, 6, 24), 0xff8a3c).ball(0, 0, 0, r * 0.3, 0xffc22e);
      for (let i = 0; i < 10; i++)
        gear.add(
          new BoxGeometry(r * 0.32, r * 0.4, r * 0.4).translate(0, r * 1.25, 0).rotateZ((i / 10) * TAU),
          0xff8a3c,
        );
      const mesh = gear.build();
      mesh.position.set(x, y, -42);
      this.gears.push(mesh);
      this.scene.add(mesh);
    }
    const look = { ears: 'antenna', robot: true } as const;
    this.robots = [
      new Buddy({ ...look, skin: 0x36c5ff, shirt: 0xe8eeff, trousers: 0x36c5ff, extra: 0xff4f8a }),
      new Buddy({ ...look, skin: 0xff8a3c, shirt: 0xffc22e, trousers: 0xff8a3c, extra: 0x4ade5a }),
      new Buddy({ ...look, skin: 0x4ade5a, shirt: 0xb08aff, trousers: 0x4ade5a, extra: 0xffc22e }),
    ];
    this.robots.forEach((robot, i) => {
      robot.group.position.set([0, -14, 14][i], i ? 1.5 : 2.6, i ? -26 : -26.5);
      robot.group.scale.setScalar(i ? 1.7 : 2.5);
      this.scene.add(robot.group);
    });
    const pad = (lane: Flick) => {
      const mesh = new Kit()
        .add(
          plate(figures.arrow, 1.6, 0.3)
            .rotateZ(TURN[lane])
            .rotateX(-Math.PI / 2),
          COLORS[lane],
        )
        .box(0, -0.4, 0, 3.4, 0.24, 3.4, 0xf4f7ff)
        .build(LOUD);
      mesh.position.set(this.laneX(lane), 0.3, HIT);
      this.scene.add(mesh);
      return mesh;
    };
    this.pads = { left: pad('left'), down: pad('down'), up: pad('up'), right: pad('right') };
    this.compose(random(55 + level));
    light(this.scene, 60, { sun: 0xffffff, power: 2.1, sky: 0xdfe6ff, ground: 0x7a6ad0, fill: 2, detail: 2048 });
    context.stage.begin({
      width: 200,
      sky: { top: 0x1a2050, low: 0x515ca0, cloud: 0x7a86c8, haze: 420 },
      reveal: false,
      seed: 2,
    });
    this.reset();
  }

  private laneX(lane: Flick) {
    return (LANES.indexOf(lane) - 1.5) * 3.6;
  }

  /** Writes the arrows of the song: every phrase is danced twice. */
  private compose(rnd: ReturnType<typeof random>) {
    const busy = [0.5, 0.75, 0.95][this.level];
    for (let phrase = 1; phrase < BEATS / 8; phrase++) {
      const moves: [number, Flick][] = [];
      for (let b = 0; b < 4; b++) {
        if (b === 0 || rnd() < busy) moves.push([b, rnd.pick(LANES)]);
        if (this.level > 0 && rnd() < busy * 0.3) moves.push([b + 0.5, rnd.pick(LANES)]);
      }
      for (const again of [0, 4]) {
        for (const [b, lane] of moves) {
          const mesh = new Kit()
            .add(
              plate(figures.arrow, 1.5, 0.7)
                .rotateZ(TURN[lane])
                .rotateX(-Math.PI / 2),
              COLORS[lane],
            )
            .add(new SphereGeometry(0.34, 8, 6).translate(0, 0.4, 0), 0xffffff)
            .build(LOUD);
          this.scene.add(mesh);
          this.notes.push({ beat: phrase * 8 + b + again, lane, mesh, done: 'no' });
        }
      }
    }
  }

  protected begin() {
    this.groove.reset();
    this.streak = this.best = this.hits = 0;
    this.last = undefined;
    this.lastAge = 9;
    for (const note of this.notes) note.done = 'no';
  }

  hud() {
    const energy = Math.round((this.hits / Math.max(1, this.notes.filter((n) => n.done !== 'no').length)) * 100);
    return [
      integer(this.points),
      `×${1 + Math.floor(this.streak / 8)}`,
      `${energy} %`,
      `♪ ${Math.min(100, Math.floor((this.groove.beat / BEATS) * 100))} %`,
    ];
  }

  protected pilot(): Hand {
    const note = this.notes.find((n) => n.done === 'no' && n.beat - this.groove.beat < 0.03);
    return note ? { ...STILL, flick: note.lane } : STILL;
  }

  protected step(dt: number) {
    if (!this.outcome) this.groove.update(dt, this.demo);
    this.lastAge += dt;
    const { beat, length } = this.groove;
    const { flick } = this.hand;
    if (flick) this.hit(flick, beat, length);
    for (const note of this.notes) {
      if (note.done !== 'no' || (beat - note.beat) * length < 0.2) continue;
      note.done = 'miss';
      this.streak = 0;
    }
    if (beat > BEATS && !this.outcome) {
      const share = this.hits / this.notes.length;
      const won = share >= 0.6;
      this.finish(
        won,
        won
          ? { en: 'The robots love it!', es: '¡Los robots están felices!' }
          : { en: 'The robots need oil', es: 'A los robots les falta aceite' },
        this.points,
        2.4,
      );
    }
    this.pose(dt, beat);
  }

  private hit(flick: Flick, beat: number, length: number) {
    this.last = flick;
    this.lastAge = 0;
    const note = this.notes.find((n) => n.done === 'no' && n.lane === flick && Math.abs(n.beat - beat) * length < 0.2);
    if (!note) {
      this.streak = 0;
      this.tone(120, 0.08, 0.08, 'square');
      return;
    }
    const off = Math.abs(note.beat - beat) * length;
    note.done = 'hit';
    this.hits++;
    this.streak++;
    this.best = Math.max(this.best, this.streak);
    this.points += (off < 0.075 ? 100 : 60) * (1 + Math.floor(this.streak / 8));
    this.glow[flick] = 1;
    this.rumble(45, 0.4);
    this.say(off < 0.075 ? { en: 'Perfect!', es: '¡Perfecto!' } : { en: 'Good', es: 'Bien' }, 0.35);
  }

  private pose(dt: number, beat: number) {
    this.robots.forEach((robot, i) => {
      if (this.outcome) robot.dance(this.outcome.won ? 4 : 6, this.ending * 2 + i * 0.3, dt);
      else if (this.last && this.lastAge < 0.42) robot.take(POSES[this.last], dt, 34);
      else
        robot.take(
          pose({
            y: Math.max(0, 0.25 - (beat % 1) * 0.5),
            leftFront: Math.floor(beat) % 2 ? 0.9 : 0,
            rightFront: Math.floor(beat) % 2 ? 0 : 0.9,
            turn: Math.floor(beat) % 2 ? 0.15 : -0.15,
          }),
          dt,
          26,
        );
    });
    for (const note of this.notes) {
      const z = HIT - (note.beat - beat) * SPEED;
      note.mesh.visible = note.done !== 'hit' && z > -36 && z < 17;
      note.mesh.position.set(this.laneX(note.lane), note.done === 'miss' ? -0.2 : 0.55, z);
      note.mesh.scale.setScalar(note.done === 'miss' ? 0.6 : 1);
    }
    for (const lane of LANES) {
      this.glow[lane] = Math.max(0, this.glow[lane] - dt * 4);
      this.pads[lane].scale.setScalar(
        1 + this.glow[lane] * 0.45 + (this.last === lane && this.lastAge < 0.1 ? -0.12 : 0),
      );
      this.pads[lane].position.y = 0.3 + this.glow[lane];
    }
    this.gears.forEach((gear, i) => (gear.rotation.z = (i % 2 ? -1 : 1) * Math.floor(beat) * 0.31));
    this.film(dt, [0, 14.5, 24], [0, 4.6, -9], 5);
  }
}

export const create = (context: Context, selection: Selection) => new Factory(context, selection);
