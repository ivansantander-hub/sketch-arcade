import { ConeGeometry, Group, type Mesh, SphereGeometry, TorusGeometry } from 'three';
import { Buddy, pose } from '../../engine/buddy';
import type { Context, Selection } from '../../engine/game';
import type { Text } from '../../engine/i18n';
import { Kit, light, LOUD } from '../../engine/kit';
import { clamp, ease } from '../../engine/math';
import { type Hand, Play, STILL } from '../../engine/play';
import { figures, ground, plate } from '../../engine/shapes';

const ROOMS = [12, 16, 20];
const WIDE = 15;

type Game = 'jump' | 'duck' | 'freeze' | 'run' | 'wiggle' | 'catch' | 'dodge' | 'door';
const GAMES: readonly Game[] = ['jump', 'duck', 'freeze', 'run', 'wiggle', 'catch', 'dodge', 'door'];
const ORDERS: Record<Game, Text> = {
  jump: { en: 'Jump!', es: '¡Salta!' },
  duck: { en: 'Duck!', es: '¡Agáchate!' },
  freeze: { en: 'Freeze!', es: '¡Quieto!' },
  run: { en: 'Tap fast!', es: '¡Corre! ¡Dale, dale!' },
  wiggle: { en: 'Wiggle! ← →', es: '¡Menéate! ← →' },
  catch: { en: 'Catch it!', es: '¡Atrápala!' },
  dodge: { en: 'Get away!', es: '¡Quítate!' },
  door: { en: 'To the light!', es: '¡A la luz!' },
};

/** A haunted house with a tiny challenge in every room: read one word, do it, next room. */
class Mansion extends Play {
  private readonly hero = new Buddy({
    skin: 0xffb45e,
    shirt: 0xffd23f,
    trousers: 0xe8483a,
    ears: 'cat',
    extra: 0xff7a9a,
    tail: true,
  });
  private readonly props: Record<'barrel' | 'bat' | 'ghost' | 'monster' | 'key' | 'lamp' | 'glow', Mesh>;
  private readonly spiders: Mesh[] = [];
  private readonly doors: Group;
  private readonly curtains: Mesh[] = [];
  private readonly bag: Game[] = [];
  private game: Game = 'jump';
  private room = 0;
  private time = 0;
  private total = 4;
  private stage: 'closed' | 'play' | 'done' = 'closed';
  private good = false;
  private x = 0;
  private y = 0;
  private vy = 0;
  private aim = 0;
  private count = 0;
  private side = 0;
  private late = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    this.scene.add(
      ground(160, (c) => {
        c.fillStyle = '#c87a3c';
        c.fillRect(-80, -80, 160, 160);
      }),
    );
    const kit = new Kit();
    // the frame of the theatre and the furniture of the haunted hall, cut from black card
    for (const s of [-1, 1]) {
      kit.box(s * 24, 0, 9, 8, 40, 1, 0x20101a).ball(s * 19.5, 1.4, 9, 2.2, 0x20101a);
      kit.box(s * 17, 0, -5, 0.8, 9, 0.8, 0x302030).ball(s * 17, 9.6, -5, 0.9, 0x302030);
      for (let i = 0; i < 3; i++) kit.cone(s * 17 + (i - 1) * 1.2, 9.6, -5, 0.24, 1.8, 0x302030, 5);
      kit.box(s * 11, 9, -7, 5, 6.4, 0.4, 0x302030).box(s * 11, 9.6, -6.8, 3.8, 5.2, 0.4, 0x6a4a3a);
      for (let i = 0; i < 6; i++)
        kit.add(
          new TorusGeometry(1.4 + i * 1.1, 0.07, 4, 14, Math.PI / 2)
            .rotateZ(s > 0 ? Math.PI : -Math.PI / 2)
            .translate(s * 20, 25, 8),
          0x20101a,
        );
    }
    kit.box(0, 25, 9, 60, 12, 1, 0x20101a).box(0, -3, 9.4, 60, 3.4, 1, 0x20101a);
    for (let i = 0; i < 15; i++) kit.cone(-19.6 + i * 2.8, 23, 9, 1.4, 2.2, 0x20101a, 4);
    for (let i = 0; i < 9; i++) kit.box(-34 + i * 2.2, 0, -24 - i, 2.2, 3 + i * 2, 2, 0x4a3040);
    for (let i = 0; i < 5; i++) {
      const x = -30 + i * 15;
      kit
        .box(x, 0, -34, 1.6, 26, 1.6, 0x4a3040)
        .add(new TorusGeometry(6.6, 0.6, 5, 18, Math.PI).translate(x + 7.5, 20, -34), 0x4a3040);
    }
    kit.box(0, 18, -9, 0.2, 9, 0.2, 0x302030);
    this.scene.add(kit.build());
    for (const s of [-1, 1]) {
      const curtain = new Kit();
      for (let i = 0; i < 9; i++)
        curtain.tube(s * (1 + i * 2.2), 0, (i % 2) * 0.7, 1.3, 1.5, 27, i % 2 ? 0xb0202c : 0xd8302e, 9);
      const mesh = curtain.build(LOUD);
      mesh.position.z = 6.4;
      this.curtains.push(mesh);
      this.scene.add(mesh);
    }
    const make = (draw: (k: Kit) => void) => {
      const prop = new Kit();
      draw(prop);
      const mesh = prop.build(LOUD);
      this.scene.add(mesh);
      return mesh;
    };
    this.props = {
      barrel: make((k) =>
        k
          .add(new SphereGeometry(1.7, 14, 10), 0x7a4ad0)
          .ball(0.5, 0.4, 1.4, 0.4, 0xffffff)
          .ball(-0.5, 0.4, 1.4, 0.4, 0xffffff)
          .add(new TorusGeometry(1.72, 0.2, 6, 24), 0xffd23f),
      ),
      bat: make((k) => {
        k.ball(0, 0, 0, 1.2, 0x8a3fd0).ball(-0.4, 0.2, 1, 0.3, 0xffffff).ball(0.4, 0.2, 1, 0.3, 0xffffff);
        for (const s of [-1, 1])
          k.add(
            plate(
              [
                [0, 0.8],
                [2.4 * s, 1.8],
                [4.6 * s, 0.4],
                [3.2 * s, 0.2],
                [2.6 * s, -1],
                [1.6 * s, -0.2],
                [0, -0.8],
              ],
              1,
              0.2,
            ),
            0x8a3fd0,
          ).add(new ConeGeometry(0.35, 0.9, 4).translate(s * 0.6, 1.3, 0), 0x8a3fd0);
      }),
      ghost: make((k) => {
        k.add(new SphereGeometry(3, 18, 12).scale(1, 1.1, 0.6).translate(0, 5.4, 0), 0xbdf4ff).tube(
          0,
          1,
          0,
          3,
          3.4,
          4.4,
          0xbdf4ff,
          14,
        );
        for (let i = 0; i < 4; i++) k.ball(-2.4 + i * 1.6, 1, 0, 0.95, 0xbdf4ff);
        for (const s of [-1, 1]) k.ball(s * 1.05, 6, 1.7, 0.75, 0x1a0f1c, 1.3).ball(s * 3.6, 4.4, 0.6, 0.9, 0xbdf4ff);
        k.ball(0, 4.3, 1.8, 0.7, 0x1a0f1c, 1.4);
      }),
      monster: make((k) => {
        k.ball(0, 4.4, 0, 4.2, 0x3fc04a, 1.1);
        for (const s of [-1, 1])
          k.ball(s * 1.5, 6.4, 3, 1, 0xffffff)
            .ball(s * 1.2, 6.4, 3.9, 0.45, 0x1a0f1c)
            .cone(s * 2.4, 8, 0, 0.7, 2.4, 0xffd23f, 6);
        k.add(new SphereGeometry(2.7, 16, 8).scale(1, 0.55, 0.6).translate(0, 3.4, 2.8), 0x5a1020);
        for (let i = 0; i < 5; i++)
          k.add(new ConeGeometry(0.42, 1, 4).rotateX(Math.PI).translate(-1.8 + i * 0.9, 4.3, 4), 0xffffff);
      }),
      key: make((k) =>
        k
          .add(new TorusGeometry(0.95, 0.32, 8, 20).translate(0, 1.5, 0), 0xffd23f)
          .box(0, -2, 0, 0.5, 2.8, 0.5, 0xffd23f)
          .box(0.6, -2, 0, 0.9, 0.45, 0.45, 0xffd23f)
          .box(0.6, -1.2, 0, 0.9, 0.45, 0.45, 0xffd23f),
      ),
      lamp: make((k) => {
        k.ring(0, 0, 0, 2.7, 0.32, 0xe8483a)
          .ring(0, 1.4, 0, 1.5, 0.24, 0xe8483a)
          .tube(0, 0, 0, 0.14, 0.14, 9, 0xe8483a, 6);
        for (let i = 0; i < 8; i++)
          k.tube(Math.cos(i * 0.785) * 2.7, 0.2, Math.sin(i * 0.785) * 2.7, 0.2, 0.2, 0.9, 0xffffff, 6).cone(
            Math.cos(i * 0.785) * 2.7,
            1.1,
            Math.sin(i * 0.785) * 2.7,
            0.2,
            0.6,
            0xffd23f,
            5,
          );
      }),
      glow: make((k) =>
        k
          .box(0, 0, 0, 4, 7.4, 0.3, 0xffe45c)
          .add(new SphereGeometry(2, 14, 8).scale(1, 1, 0.1).translate(0, 7.2, 0), 0xffe45c)
          .add(plate(figures.star, 1.1, 0.3).translate(0, 4.4, 0.4), 0xff8a1f),
      ),
    };
    this.doors = new Group();
    const doors = new Kit();
    for (const x of [-10, 0, 10]) {
      doors
        .box(x - 2.4, 0, -3, 0.7, 8, 0.7, 0x20101a)
        .box(x + 2.4, 0, -3, 0.7, 8, 0.7, 0x20101a)
        .add(new TorusGeometry(2.4, 0.4, 6, 18, Math.PI).translate(x, 7.8, -3), 0x20101a);
    }
    this.doors.add(doors.build());
    for (let i = 0; i < 4; i++) {
      const spider = new Kit().ball(0, 0, 0, 0.62, 0xe8483a).tube(0, 0.4, 0, 0.03, 0.03, 0.8, 0xffffff, 4);
      for (const s of [-1, 1]) {
        spider.ball(s * 0.22, 0.12, 0.52, 0.18, 0xffffff);
        for (let k = 0; k < 3; k++)
          spider.add(
            new TorusGeometry(0.55, 0.06, 4, 8, 2).rotateZ(s > 0 ? -0.4 : 1.6).translate(s * 0.75, -0.1, (k - 1) * 0.3),
            0xe8483a,
          );
      }
      const mesh = spider.build(LOUD);
      this.spiders.push(mesh);
      this.scene.add(mesh);
    }
    this.hero.group.scale.setScalar(1.3);
    this.scene.add(this.doors, this.hero.group);
    light(this.scene, 50, { sun: 0xffffff, power: 1.8, sky: 0xffffff, ground: 0xc8a080, fill: 2.2, detail: 1024 });
    context.stage.begin({
      width: 160,
      sky: { top: 0xb0501c, low: 0xffc864, cloud: 0xffe0a0, haze: 200 },
      reveal: false,
      seed: 4,
    });
    this.reset();
  }

  protected begin() {
    this.room = 0;
    this.stage = 'closed';
    this.time = 0.9;
    this.x = this.y = this.vy = 0;
    this.bag.length = 0;
    this.good = true;
    this.hide();
  }
  private hide() {
    for (const mesh of [...Object.values(this.props), ...this.spiders]) mesh.visible = false;
    this.doors.visible = false;
  }

  hud() {
    const left = this.stage === 'play' ? Math.ceil((this.time / this.total) * 8) : 0;
    return [
      `${this.label('Room', 'Cuarto')} ${Math.min(this.room + 1, ROOMS[this.level])}/${ROOMS[this.level]}`,
      '▮'.repeat(Math.max(0, left)).padEnd(8, '▯'),
      this.hearts(),
    ];
  }

  protected pilot(): Hand {
    if (this.stage !== 'play' || this.good) return STILL;
    const past = this.total - this.time;
    switch (this.game) {
      case 'jump':
        return { ...STILL, press: this.y === 0 && Math.abs(this.props.barrel.position.x - this.x) < 5.4 };
      case 'duck':
        return { ...STILL, y: past > 0.4 ? -1 : 0 };
      case 'run':
        return { ...STILL, press: Math.floor(past * 9) !== Math.floor((past - 1 / 60) * 9) };
      case 'wiggle':
        return { ...STILL, x: Math.sin(past * 20) > 0 ? 1 : -1 };
      case 'catch':
      case 'door':
        return { ...STILL, x: clamp((this.aim - this.x) * 0.6, -1, 1) };
      case 'dodge':
        return { ...STILL, x: this.x >= this.aim ? 1 : -1 };
      default:
        return STILL;
    }
  }

  protected step(dt: number) {
    this.time -= dt;
    if (this.stage === 'play') this.act(dt);
    else if (this.time < 0 && !this.outcome) {
      if (this.stage === 'done') {
        this.stage = 'closed';
        this.time = 0.5;
        if (this.good) this.room++;
        if (this.room >= ROOMS[this.level])
          return this.finish(true, { en: 'You got out!', es: '¡Saliste de la mansión!' }, this.points, 2.4);
      } else this.enter();
    }
    this.pose(dt);
  }

  private enter() {
    this.hide();
    if (!this.bag.length) this.bag.push(...[...GAMES].sort(() => Math.random() - 0.5));
    this.game = this.bag.pop() ?? 'jump';
    this.stage = 'play';
    this.good = false;
    this.total = this.time = Math.max(2.3, 4 - this.level * 0.5 - this.room * 0.05);
    this.count = this.side = this.y = this.vy = this.late = 0;
    this.x = this.game === 'catch' || this.game === 'dodge' || this.game === 'door' ? (Math.random() * 2 - 1) * 5 : 0;
    this.aim =
      this.game === 'door'
        ? [-10, 0, 10][Math.floor(Math.random() * 3)]
        : clamp(this.x + (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 5), -11, 11);
    if (this.game === 'dodge') this.aim = this.x;
    if (this.game === 'door' && Math.abs(this.aim - this.x) < 4) this.aim = this.x > 0 ? -10 : 10;
    this.say(ORDERS[this.game], 1);
    this.tone(330, 0.12, 0.12, 'square', 494);
  }

  private end(good: boolean) {
    if (this.stage !== 'play') return;
    this.stage = 'done';
    this.good = good;
    if (good) this.points += 10 + Math.ceil((Math.max(0, this.time) / this.total) * 10);
    this.time = 0.75;
    if (good) {
      this.ding(this.room);
      return;
    }
    this.say({ en: 'Boo!', es: '¡Buuu!' }, 0.7);
    if (this.hurt()) this.finish(false, { en: 'The ghosts are laughing', es: 'Los fantasmas se ríen' }, this.points);
  }

  private act(dt: number) {
    const { x, y, press, flick } = this.hand;
    const past = 1 - this.time / this.total;
    const over = this.time <= 0;
    const { props } = this;
    if ((press || flick === 'up') && this.game === 'jump' && this.y === 0) {
      this.vy = 16.5;
      this.tone(280, 0.2, 0.12, 'sine', 640);
    }
    if (this.y > 0 || this.vy > 0) {
      this.vy -= 34 * dt;
      this.y = Math.max(0, this.y + this.vy * dt);
    }
    if (this.game === 'catch' || this.game === 'dodge' || this.game === 'door')
      this.x = clamp(this.x + x * 13 * dt, -WIDE, WIDE);
    switch (this.game) {
      case 'jump': {
        const bx = 19 - past * 40;
        props.barrel.visible = true;
        props.barrel.position.set(bx, 1.7, 0);
        props.barrel.rotation.z += dt * 7;
        if (Math.abs(bx - this.x) < 1.6 && this.y < 1.6) return this.end(false);
        if (over) return this.end(true);
        return;
      }
      case 'duck': {
        const bx = -20 + past * 44;
        props.bat.visible = true;
        props.bat.position.set(bx, 4.2 + Math.sin(past * 20) * 0.3, 0);
        props.bat.scale.y = 1 + Math.sin(this.clock * 30) * 0.4;
        if (Math.abs(bx) < 2 && y > -0.4) return this.end(false);
        if (over) return this.end(true);
        return;
      }
      case 'freeze':
        props.ghost.visible = true;
        props.ghost.position.set(Math.sin(this.clock * 3) * 8, 1 + Math.sin(this.clock * 5) * 0.6, -3);
        if (past > 0.24 && (Math.hypot(x, y) > 0.25 || press)) return this.end(false);
        if (over) return this.end(true);
        return;
      case 'run':
        if (press || flick) this.count++;
        props.monster.visible = true;
        this.late += dt * (7 + this.level) - (press || flick ? 1 : 0) * 1.7;
        props.monster.position.set(-15 + clamp(this.late, -4, 14), Math.abs(Math.sin(this.clock * 9)) * 0.8, -1);
        if (props.monster.position.x > -4) return this.end(false);
        if (over) return this.end(true);
        return;
      case 'wiggle': {
        const side = x > 0.5 ? 1 : x < -0.5 ? -1 : 0;
        if (side && side !== this.side) {
          this.side = side;
          this.count++;
          this.tone(500 + this.count * 30, 0.06, 0.09, 'triangle');
        }
        this.spiders.forEach((spider, i) => {
          spider.visible = true;
          const gone = Math.max(0, this.count - (i + 1) * 2);
          spider.position.set(
            this.x + [-0.9, 0.9, -0.5, 0.5][i] * (1 + gone * 3) + this.side * 0.4,
            [3.4, 3, 1.8, 4.4][i] - gone * 0.8,
            1.2 + gone,
          );
        });
        if (this.count >= 9) return this.end(true);
        if (over) return this.end(false);
        return;
      }
      case 'catch':
        props.key.visible = true;
        props.key.position.set(this.aim, 22 - past * 21, 0.6);
        props.key.rotation.y += dt * 4;
        if (props.key.position.y < 5 && Math.abs(this.x - this.aim) < 2.6) return this.end(true);
        if (over) return this.end(false);
        return;
      case 'dodge':
        props.lamp.visible = true;
        props.lamp.position.set(this.aim, 17 - Math.max(0, past - 0.45) * 32 + Math.sin(this.clock * 30) * 0.12, 0);
        if (over || props.lamp.position.y < 2) return this.end(Math.abs(this.x - this.aim) > 4);
        return;
      default:
        this.doors.visible = props.glow.visible = true;
        props.glow.position.set(this.aim, 0, -3.4);
        if (over) return this.end(Math.abs(this.x - this.aim) < 3);
    }
  }

  private pose(dt: number) {
    const open = this.stage === 'closed' && !this.outcome ? 0 : 1;
    this.curtains.forEach(
      (curtain, i) => (curtain.position.x += ((i ? 1 : -1) * open * 20 - curtain.position.x) * ease(9, dt)),
    );
    const { group } = this.hero;
    group.position.set(this.x, this.y, 0);
    const { x, y } = this.hand;
    this.hero.yaw = 0;
    if (this.outcome) this.hero.dance(this.outcome.won ? 4 : 6, this.ending * 2.4, dt);
    else if (this.stage === 'done')
      this.hero.take(
        this.good
          ? pose({ leftOut: 2.6, rightOut: 2.6, y: Math.abs(Math.sin(this.clock * 9)) * 0.8 })
          : pose({ leftOut: 1.6, rightOut: 1.6, lean: Math.sin(this.clock * 30) * 0.25 }),
        dt,
      );
    else if (this.stage === 'closed') this.hero.take(pose(), dt);
    else if (this.game === 'duck')
      this.hero.take(
        y < -0.4 ? pose({ tall: 0.55, leftOut: 1.4, rightOut: 1.4, bend: 0.4 }) : pose({ leftOut: 0.5, rightOut: 0.5 }),
        dt,
        26,
      );
    else if (this.game === 'run') {
      this.hero.yaw = 1.3;
      this.hero.walk(this.clock * 15, 1, dt);
    } else if (this.game === 'wiggle')
      this.hero.take(
        pose({ lean: x * 0.35, turn: x * 0.5, leftOut: 1.4 + x * 0.6, rightOut: 1.4 - x * 0.6, tall: 0.94 }),
        dt,
        30,
      );
    else if (this.game === 'freeze') this.hero.take(pose({ leftOut: 1.5, rightOut: 2.4, leftLeg: 0.9 }), dt, 20);
    else if (this.y > 0) this.hero.take(pose({ leftOut: 2.2, rightOut: 2.2, leftLeg: 0.8, rightLeg: 0.8 }), dt, 24);
    else if (Math.abs(x) > 0.2 && this.game !== 'jump') {
      this.hero.yaw = Math.sign(x) * 1.2;
      this.hero.walk(this.clock * 13, 1, dt);
    } else this.hero.take(pose({ leftOut: 0.5, rightOut: 0.5, tall: 0.96 + Math.sin(this.clock * 7) * 0.03 }), dt);
    this.film(dt, [this.x * 0.1, 9, 28], [this.x * 0.1, 8.4, 0], 5);
  }
}

export const create = (context: Context, selection: Selection) => new Mansion(context, selection);
