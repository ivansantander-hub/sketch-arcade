import { CapsuleGeometry, Group, type Mesh, SphereGeometry, TorusGeometry } from 'three';
import { Buddy, pose } from '../../engine/buddy';
import type { Context, Selection } from '../../engine/game';
import { seconds } from '../../engine/i18n';
import { Kit, light, LOUD } from '../../engine/kit';
import { clamp, ease, random, smooth } from '../../engine/math';
import { type Hand, Play } from '../../engine/play';
import { css, ground } from '../../engine/shapes';

const LENGTH = [90, 115, 140];
const HALF = 11;
const PLANK = 5;

/** Tiptoe to the giant's bed to get the music box back, and stay still when an eye opens. */
class Tiptoe extends Play {
  private readonly far: number;
  private readonly mouse = new Buddy({
    skin: 0xb8a4c8,
    shirt: 0xd8433b,
    trousers: 0x3f5a8f,
    ears: 'mouse',
    extra: 0xffb4c4,
    tail: true,
    hat: 'nightcap',
    hatColor: 0x3f8f7a,
  });
  private readonly giant = new Group();
  private readonly lids: Mesh[] = [];
  private readonly nose: Mesh;
  private readonly prize: Mesh;
  private readonly letters: { mesh: Mesh; age: number }[] = [];
  private readonly creaky: { x: number; z: number; mesh: Mesh; down: number }[] = [];
  private x = 0;
  private d = 0;
  private phase = 0;
  private noiseLevel = 0;
  /** Seconds to the next change; the giant sleeps, stirs and then looks. */
  private left = 0;
  private mood: 'sleep' | 'stir' | 'look' = 'sleep';
  private caught = 0;
  private safe = 0;
  private open = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    this.far = LENGTH[level];
    const rnd = random(88 + level);
    this.scene.add(
      ground(
        360,
        (c) => {
          c.fillStyle = '#8a5f42';
          c.fillRect(-180, -180, 360, 360);
          for (let x = -180; x < 180; x += PLANK) {
            c.fillStyle = css(rnd.pick([0x9a6c4a, 0x84583c, 0xa37450]));
            c.fillRect(x, -180, PLANK - 0.3, 360);
            c.fillStyle = '#5a3a28';
            for (let k = 0; k < 6; k++) c.fillRect(x, rnd.between(-180, 180), PLANK, 0.3);
          }
        },
        2048,
      ),
    );
    const kit = new Kit();
    const mid = -this.far / 2;
    kit
      .box(0, 0.05, mid + 4, HALF * 2, 0.12, this.far + 16, 0xb8433b)
      .box(0, 0.08, mid + 4, HALF * 2 - 3, 0.12, this.far + 12, 0xe8b85a);
    for (const s of [-1, 1]) {
      kit.box(s * 42, 0, mid, 2, 74, this.far + 100, 0x7f8fb0);
      for (let i = 0; i < this.far / 24; i++) {
        const z = 2 - i * 24;
        const x = s * rnd.between(21, 28);
        const kind = (i * 2 + (s > 0 ? 1 : 0)) % 5;
        if (kind === 0) {
          // slippers as big as boats
          kit
            .add(new SphereGeometry(4.6, 16, 10).scale(0.9, 0.55, 1.9).translate(x, 1.7, z), 0x5a86b8)
            .add(new TorusGeometry(3, 1, 8, 20).rotateX(1.3).translate(x, 3.8, z + 3.4), 0xf4ead4)
            .ball(x, 5.4, z - 5, 1.7, 0xf4ead4);
        } else if (kind === 1) {
          for (let b = 0; b < 4; b++)
            kit
              .box(
                x + rnd.between(-1, 1),
                b * 2.8,
                z,
                11,
                2.7,
                8,
                [0xb8433b, 0x4f8f6a, 0xe8b85a, 0x5a86b8][b],
                rnd.between(-0.3, 0.3),
              )
              .box(x + s * 0.4, b * 2.8 + 0.4, z, 11, 1.9, 7.6, 0xf4ead4, 0);
        } else if (kind === 2) {
          kit
            .tube(x, 0, z, 3.6, 3, 8, 0xf4ead4)
            .add(new TorusGeometry(2.4, 0.6, 8, 18).translate(x - s * 4.4, 4.4, z), 0xf4ead4)
            .ring(x, 6.6, z, 3.5, 0.3, 0x5a86b8);
        } else if (kind === 3) {
          for (const h of [0, 11])
            for (const w of [-4, 4]) kit.tube(x + w * 0.4, h, z + w, 0.9, 1.2, 24 - h, 0x6a4632, 8);
          kit
            .box(x, 24, z, 13, 1.6, 15, 0x7f5538)
            .tube(x, 25.6, z, 1, 1.6, 9, 0xf4ead4)
            .cone(x, 34, z, 1, 3, 0xffb52e, 8);
        } else kit.ball(x, 4.6, z, 4.6, 0xe8785a).ball(x - 1, 4.8, z + 0.6, 4.2, 0xf09070);
        kit
          .box(s * 40.4, 26, z - 8, 0.8, 15, 11, 0x6a4632)
          .box(s * 40, 27.4, z - 8, 0.8, 12, 8, rnd.pick([0xe8b85a, 0x9cc0d8, 0xd89a8a]));
      }
    }
    // the bed, with the giant's head on a pillow
    const z = -this.far - 24;
    kit
      .box(0, 0, z - 8, 64, 11, 36, 0x7f5538)
      .box(0, 11, z - 7, 62, 5, 34, 0xf4ead4)
      .box(0, 0, z - 28, 70, 58, 4, 0x6a4632);
    for (const s of [-1, 1])
      kit
        .tube(s * 33, 0, z + 9, 2.4, 2.4, 20, 0x6a4632)
        .ball(s * 33, 22, z + 9, 3.4, 0xe8b85a)
        .tube(s * 33, 0, z - 28, 2.4, 2.4, 60, 0x6a4632)
        .ball(s * 33, 62, z - 28, 3.6, 0xe8b85a);
    kit.add(
      new CapsuleGeometry(9, 30, 8, 20)
        .rotateZ(Math.PI / 2)
        .scale(1, 0.62, 1)
        .translate(0, 18, z - 14),
      0xffffff,
    );
    kit.box(0, 0, z - 34, 200, 78, 2, 0x6f80a4).box(-26, 38, z - 32.6, 1, 1, 1, 0xffffff);
    kit.add(new SphereGeometry(8, 20, 12).scale(1, 1, 0.1).translate(-24, 58, z - 32), 0xfff3c0);
    this.scene.add(kit.build());
    const face = new Kit();
    const skin = 0xe8a884;
    face
      .add(new SphereGeometry(12, 26, 18).scale(1.05, 1, 0.9), skin)
      .add(new SphereGeometry(12.6, 26, 10, 0, 7, 0, 1.1).rotateX(-0.5).translate(0, 1, -1), 0xb85a2e);
    for (const s of [-1, 1])
      face
        .ball(s * 12.4, 0, -1, 3, skin)
        .ball(s * 4.6, 2.2, 8.7, 3, 0xffffff)
        .ball(s * 4.4, 1.9, 11, 1.3, 0x2b2118)
        .box(s * 4.7, 6.2, 9.2, 5.4, 1.3, 1.6, 0xb85a2e, 0, -s * 0.16)
        .ball(s * 7.8, -3.4, 7, 2.4, 0xe87a6a, 0.7);
    for (let i = 0; i < 13; i++)
      face.add(
        new SphereGeometry(2.5, 9, 7)
          .scale(0.8, 1.7, 0.8)
          .translate(Math.sin((i - 6) * 0.24) * 11, -9 - Math.cos((i - 6) * 0.3) * 1.6, Math.cos((i - 6) * 0.24) * 8),
        0xb85a2e,
      );
    this.giant.add(face.build(LOUD));
    for (const s of [-1, 1]) {
      const lid = new Kit().add(new SphereGeometry(3.25, 18, 10, 0, 7, 0, 1.75).rotateX(0.25), skin).build(LOUD);
      lid.position.set(s * 4.6, 2.2, 8.7);
      this.lids.push(lid);
      this.giant.add(lid);
    }
    this.nose = new Kit().ball(0, 0, 0, 2.7, 0xf09a7a, 0.9).build(LOUD);
    this.nose.position.set(0, -1.6, 11.4);
    this.giant.add(this.nose);
    this.giant.position.set(0, 27, z - 9);
    this.prize = new Kit()
      .box(0, 0, 0, 4, 2.4, 3, 0xb8433b)
      .box(0, 2.4, 0, 4.3, 0.6, 3.3, 0xffc22e)
      .add(new TorusGeometry(0.8, 0.2, 6, 14).rotateY(Math.PI / 2).translate(2.4, 1.3, 0), 0xffc22e)
      .ball(0, 3.7, 0, 0.8, 0xffe98a)
      .build(LOUD);
    this.prize.position.set(0, 0.2, -this.far);
    for (let i = 0; i < 6 + level * 4; i++) {
      const cx = (Math.floor(rnd() * 4) - 1.5) * PLANK;
      const cz = -12 - (i / (6 + level * 4)) * (this.far - 20) - rnd.between(0, 4);
      const board = new Kit().box(0, 0, 0, PLANK - 0.5, 0.5, 7, 0xd8a05a).box(0, 0.5, 0, 0.3, 0.1, 5, 0x4a2d1a, 0.4);
      for (const s of [-1, 1]) board.ball(s * 1.6, 0.5, 2.7, 0.22, 0x4a2d1a).ball(s * 1.6, 0.5, -2.7, 0.22, 0x4a2d1a);
      const mesh = board.build(LOUD);
      mesh.position.set(cx, 0.1, cz);
      this.creaky.push({ x: cx, z: cz, mesh, down: 0 });
      this.scene.add(mesh);
    }
    for (let i = 0; i < 5; i++) {
      const kitZ = new Kit()
        .box(0, 1.6, 0, 2.2, 0.5, 0.5, 0x5a86b8)
        .box(0, -0.4, 0, 2.2, 0.5, 0.5, 0x5a86b8)
        .box(0, 0.6, 0, 2.6, 0.5, 0.5, 0x5a86b8, 0, 0.75);
      const mesh = kitZ.build(LOUD);
      this.letters.push({ mesh, age: i * 0.8 });
      this.scene.add(mesh);
    }
    this.scene.add(this.giant, this.prize, this.mouse.group);
    light(this.scene, 110, { sun: 0xfff0d0, power: 2, sky: 0xe0e8ff, ground: 0xa88a70, fill: 1.9, detail: 2048 });
    context.stage.begin({
      width: 360,
      sky: { top: 0xb0bcd0, low: 0xe8dcc4, cloud: 0xffffff, haze: 460 },
      reveal: false,
      seed: 1,
    });
    this.reset();
  }

  protected begin() {
    this.x = this.d = this.phase = this.noiseLevel = this.caught = this.open = 0;
    this.safe = 0;
    this.mood = 'sleep';
    this.left = 3.4;
  }

  hud() {
    const ears = Math.round(this.noiseLevel * 5);
    return [
      `${Math.floor((this.d / this.far) * 100)} %`,
      `${this.label('Noise', 'Ruido')} ${'▮'.repeat(ears)}${'▯'.repeat(5 - ears)}`,
      this.hearts(),
      seconds(this.clock),
    ];
  }

  protected pilot(): Hand {
    if (this.mood !== 'sleep') return { x: 0, y: 0, press: false, hold: false };
    const board = this.creaky.find((c) => -c.z > this.d - 3 && -c.z < this.d + 13 && Math.abs(c.x - this.x) < 4);
    const x = board ? (board.x > 0 ? -1 : 1) : clamp(-this.x * 0.1, -0.3, 0.3);
    return { x, y: board && -board.z < this.d + 6 ? 0.1 : 1, press: false, hold: false };
  }

  protected step(dt: number) {
    const { x, y, hold } = this.hand;
    this.left -= dt;
    if (this.caught > 0) {
      this.caught -= dt;
      this.d += (this.safe - this.d) * ease(3, dt);
      if (this.caught <= 0) [this.mood, this.left] = ['sleep', 2.4];
    } else if (!this.outcome) this.sneak(dt, x, Math.max(-0.5, y), hold);
    if (this.left < 0 && this.caught <= 0 && !this.outcome) this.change();
    this.pose(dt);
  }

  private sneak(dt: number, x: number, y: number, run: boolean) {
    const speed = run ? 14 : 8;
    const step = Math.hypot(x * 0.8, y);
    this.x = clamp(this.x + x * 8.5 * dt, -HALF + 1, HALF - 1);
    this.d = Math.max(0, this.d + y * speed * dt);
    const before = Math.floor(this.phase / Math.PI);
    this.phase += step * speed * dt * 0.9;
    if (Math.floor(this.phase / Math.PI) !== before) this.tone(run ? 190 : 140, 0.05, run ? 0.1 : 0.035, 'sine');
    this.noiseLevel = clamp(this.noiseLevel + (step > 0.2 ? (run ? 0.42 : -0.03) : -0.3) * dt, 0, 1);
    for (const board of this.creaky) {
      const on = Math.abs(board.x - this.x) < PLANK / 2 && Math.abs(board.z + this.d) < 3.4;
      if (on && board.down === 0) {
        this.noiseLevel = Math.min(1, this.noiseLevel + 0.55);
        this.tone(240, 0.5, 0.12, 'sawtooth', 420);
        this.say({ en: 'Creeeak!', es: '¡Criiic!' }, 0.6);
      }
      board.down = on ? 1 : Math.max(0, board.down - dt * 0.7);
      board.mesh.position.y = 0.1 - (on ? 0.25 : 0);
    }
    if (this.noiseLevel >= 1 && this.mood === 'sleep') [this.mood, this.left] = ['stir', 0.55];
    if (this.d - this.safe > 30) this.safe = Math.floor(this.d / 30) * 30;
    if (this.mood === 'look' && this.open > 0.75 && step > 0.2) {
      this.caught = 1.6;
      this.noiseLevel = 0;
      this.say({ en: 'Who goes there?', es: '¿Quién anda ahí?' }, 1.4);
      this.tone(90, 0.9, 0.24, 'sawtooth', 60);
      if (this.hurt()) this.finish(false, { en: 'The giant is up', es: 'El gigante se levantó' }, this.clock);
      return;
    }
    if (this.d >= this.far - 2 && Math.abs(this.x) < HALF)
      this.finish(true, { en: 'Got it, and not a peep!', es: '¡Lo lograste sin hacer ruido!' }, this.clock, 2.4);
  }

  private change() {
    if (this.mood === 'sleep') {
      this.mood = 'stir';
      this.left = [1.15, 0.9, 0.7][this.level];
      this.tone(130, 0.7, 0.16, 'sawtooth', 210);
      this.say({ en: 'Hmm…', es: 'Mmm…' }, 0.8);
    } else if (this.mood === 'stir') {
      this.mood = 'look';
      this.left = 1.5 + Math.random() * 1.1;
    } else {
      this.mood = 'sleep';
      this.noiseLevel = 0;
      this.left = 2.6 + Math.random() * (3.4 - this.level * 0.7);
      this.points++;
    }
  }

  private pose(dt: number) {
    const wide = this.mood === 'look' || this.caught > 0 ? 1 : this.mood === 'stir' ? 0.22 : 0;
    this.open += (wide - this.open) * ease(this.mood === 'look' ? 12 : 7, dt);
    this.lids.forEach((lid) => (lid.rotation.x = 0.35 - this.open * 1.5));
    const breath = Math.sin(this.clock * 1.7);
    this.giant.scale.set(1, 1 + breath * 0.02, 1);
    this.giant.rotation.set(
      this.open * 0.22,
      0,
      Math.sin(this.clock * 0.6) * 0.03 + (this.mood === 'stir' ? Math.sin(this.clock * 16) * 0.03 : 0),
    );
    this.nose.scale.setScalar(1 + (this.mood === 'sleep' ? Math.max(0, breath) * 0.14 : 0));
    const { x, z } = this.giant.position;
    this.letters.forEach((letter, i) => {
      letter.age = (letter.age + dt * 0.5) % 4;
      letter.mesh.visible = this.mood === 'sleep' && letter.age < 3;
      letter.mesh.position.set(x + 9 + letter.age * 5, 36 + letter.age * 6, z + 12);
      letter.mesh.scale.setScalar(0.5 + letter.age * 0.6);
      letter.mesh.rotation.z = Math.sin(this.clock + i) * 0.3;
    });
    const { group } = this.mouse;
    group.position.set(this.x, 0.2, -this.d);
    this.mouse.yaw = this.outcome?.won ? 0 : Math.PI;
    if (this.outcome?.won) {
      this.mouse.take(pose({ leftOut: 2.6, rightOut: 2.6, y: Math.abs(Math.sin(this.ending * 7)) * 0.7 }), dt);
      this.prize.position.set(this.x, 5.2 + Math.abs(Math.sin(this.ending * 7)) * 0.7, -this.d);
    } else {
      this.prize.position.set(0, 0.2 + Math.sin(this.clock * 3) * 0.2, -this.far);
      const moving = !this.outcome && this.caught <= 0 && Math.hypot(this.hand.x, this.hand.y) > 0.2;
      if (this.caught > 0)
        this.mouse.take(pose({ leftOut: 2.4, rightOut: 2.4, tall: 1.12, lean: Math.sin(this.clock * 40) * 0.1 }), dt);
      else if (moving)
        this.mouse.take(
          pose({
            leftFront: 1.3,
            rightFront: 1.3,
            leftLeg: Math.sin(this.phase) * 0.9,
            rightLeg: -Math.sin(this.phase) * 0.9,
            bend: 0.2,
            tall: 0.93,
            y: Math.abs(Math.cos(this.phase)) * 0.22,
          }),
          dt,
          20,
        );
      else this.mouse.take(pose({ leftFront: 0.9, rightFront: 0.9, tall: 0.96 }), dt);
    }
    const near = smooth(0, this.far, this.d);
    this.film(dt, [this.x * 0.5, 8.5, -this.d + 15], [this.x * 0.3, 6 + near * 7, -this.d - 18], 4);
  }
}

export const create = (context: Context, selection: Selection) => new Tiptoe(context, selection);
