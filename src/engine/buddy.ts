import { BoxGeometry, CapsuleGeometry, ConeGeometry, Group, type Mesh, SphereGeometry, TorusGeometry } from 'three';
import { Kit, LOUD } from './kit';
import { ease } from './math';

type Ears = 'cat' | 'bunny' | 'bear' | 'mouse' | 'horns' | 'antenna' | 'hair' | 'puffs' | 'none';
type Hat = 'helmet' | 'pirate' | 'band' | 'nightcap' | 'mask' | 'crown' | 'snorkel';

export interface Look {
  skin: number;
  shirt: number;
  trousers: number;
  ears: Ears;
  /** Hair, or the inside of the ears. */
  extra: number;
  hat?: Hat;
  hatColor?: number;
  cape?: number;
  /** Built from boxes. */
  robot?: boolean;
  tail?: boolean;
}

/** Angles of the body. `out` lifts an arm or a leg to its side, `front` swings it forward. */
export interface Pose {
  leftOut: number;
  leftFront: number;
  rightOut: number;
  rightFront: number;
  leftLeg: number;
  rightLeg: number;
  /** Legs apart. */
  apart: number;
  y: number;
  lean: number;
  bend: number;
  turn: number;
  head: number;
  /** 1 is normal, less is crouched. */
  tall: number;
}
const REST: Pose = {
  leftOut: 0.2,
  leftFront: 0,
  rightOut: 0.2,
  rightFront: 0,
  leftLeg: 0,
  rightLeg: 0,
  apart: 0.06,
  y: 0,
  lean: 0,
  bend: 0,
  turn: 0,
  head: 0,
  tall: 1,
};
export const pose = (changes: Partial<Pose> = {}): Pose => ({ ...REST, ...changes });

const s = (beat: number, speed = 1) => Math.sin(beat * Math.PI * speed);
const hop = (beat: number) => Math.abs(s(beat));

/** Dance steps: each one turns a beat into a pose. */
export const DANCES: readonly ((beat: number) => Pose)[] = [
  (b) => pose({ y: hop(b) * 0.5, leftOut: 0.6 + hop(b), rightOut: 0.6 + hop(b), lean: s(b) * 0.12, head: s(b) * 0.2 }),
  (b) =>
    pose({
      leftOut: 2.7 + s(b) * 0.35,
      rightOut: 2.7 - s(b) * 0.35,
      lean: s(b) * 0.28,
      y: hop(b) * 0.15,
      head: s(b) * 0.25,
    }),
  (b) =>
    Math.floor(b) % 2
      ? pose({ rightOut: 2.5, leftOut: 0.9, lean: -0.2, turn: 0.35, tall: 0.94 })
      : pose({ rightOut: 0.5, rightFront: 0.9, leftOut: 1, lean: 0.12, turn: -0.35, tall: 0.86 }),
  (b) =>
    pose({
      turn: s(b) * 0.7,
      leftFront: 1.1 + s(b) * 0.6,
      rightFront: 1.1 - s(b) * 0.6,
      tall: 0.88 + 0.08 * s(b, 2),
      leftOut: 0.4,
      rightOut: 0.4,
    }),
  (b) => pose({ y: hop(b) * 0.9, leftOut: 0.4 + hop(b) * 2, rightOut: 0.4 + hop(b) * 2, apart: 0.06 + hop(b) * 0.6 }),
  (b) =>
    pose({
      leftLeg: Math.max(0, s(b)) * 1.3,
      rightLeg: Math.max(0, -s(b)) * 1.3,
      leftFront: -s(b),
      rightFront: s(b),
      leftOut: 0.5,
      rightOut: 0.5,
      y: hop(b) * 0.2,
    }),
  (b) =>
    pose({
      leftOut: 1.3 + s(b, 2) * 0.5,
      rightOut: 1.3 + s(b, 2) * 0.5,
      bend: 0.25 + s(b, 2) * 0.12,
      tall: 0.9,
      turn: s(b, 0.5) * 0.4,
    }),
  (b) => pose({ turn: b * Math.PI, leftOut: 1.5, rightOut: 1.5, y: hop(b) * 0.25 }),
];

/** A small friend about four units tall that looks towards +z and can take any pose. */
export class Buddy {
  readonly group = new Group();
  private readonly body = new Group();
  private readonly head = new Group();
  private readonly arms: Mesh[] = [];
  private readonly legs: Mesh[] = [];
  private readonly cape: Mesh | undefined;
  private now = pose();
  /** Direction in which it looks, apart from the pose. */
  yaw = 0;

  constructor(readonly look: Look) {
    const { skin, shirt, trousers, robot } = look;
    const limb = (r: number, length: number) =>
      robot
        ? new BoxGeometry(r * 1.8, length, r * 1.8).translate(0, -length / 2, 0)
        : new CapsuleGeometry(r, length - r, 5, 12).translate(0, -length / 2, 0);
    const torso = new Kit();
    if (robot)
      torso
        .box(0, 1.1, 0, 1.6, 1.5, 1.1, shirt)
        .box(0, 1.5, 0.56, 0.9, 0.7, 0.1, look.extra)
        .ball(0.2, 1.85, 0.64, 0.13, 0xffffff)
        .box(0, 1, 0, 1.3, 0.3, 0.9, trousers);
    else
      torso
        .add(new CapsuleGeometry(0.66, 0.7, 6, 16).scale(1, 1, 0.82).translate(0, 1.75, 0), shirt)
        .add(new SphereGeometry(0.67, 16, 10).scale(1, 0.62, 0.84).translate(0, 1.22, 0), trousers);
    if (look.tail)
      torso.add(new TorusGeometry(0.6, 0.11, 7, 14, 3.4).rotateY(Math.PI / 2).translate(0, 1.6, -1.05), skin);
    this.body.add(torso.build(LOUD));
    for (const side of [-1, 1]) {
      const arm = new Kit().add(limb(0.22, 1.05), shirt);
      if (robot) arm.box(0, -1.35, 0, 0.5, 0.36, 0.5, look.extra);
      else arm.ball(0, -1.12, 0, 0.27, skin);
      const armMesh = arm.build(LOUD);
      armMesh.position.set(side * (robot ? 1 : 0.74), 2.25, 0);
      armMesh.rotation.order = 'ZXY';
      const leg = new Kit().add(limb(0.27, 0.95), trousers);
      if (robot) leg.box(0, -1.1, 0.12, 0.62, 0.3, 0.9, look.extra);
      else leg.add(new SphereGeometry(0.34, 12, 8).scale(1, 0.62, 1.4).translate(0, -0.95, 0.14), look.extra);
      const legMesh = leg.build(LOUD);
      legMesh.position.set(side * 0.36, 1.12, 0);
      this.arms.push(armMesh);
      this.legs.push(legMesh);
      this.body.add(armMesh, legMesh);
    }
    this.head.add(this.face().build(LOUD));
    this.head.position.y = 2.55;
    this.body.add(this.head);
    if (look.cape !== undefined) {
      const cape = new Kit()
        .add(new ConeGeometry(1.05, 2.5, 7, 1, false).scale(1, 1, 0.14).translate(0, -1.2, 0), look.cape)
        .build(LOUD);
      cape.position.set(0, 2.5, -0.62);
      this.cape = cape;
      this.body.add(cape);
    }
    this.group.add(this.body);
  }

  private face() {
    const { skin, extra, ears, hat, robot, hatColor = 0xffffff } = this.look;
    const kit = new Kit();
    const dark = 0x1d1722;
    if (robot) kit.box(0, 0.05, 0, 1.7, 1.35, 1.3, skin).box(0, 0.35, 0.66, 1.4, 0.75, 0.08, dark);
    else kit.add(new SphereGeometry(0.98, 20, 14).scale(1, 0.93, 0.92).translate(0, 0.82, 0), skin);
    for (const x of [-1, 1]) {
      if (robot) kit.ball(x * 0.36, 0.75, 0.7, 0.2, 0x8ff7ff);
      else
        kit
          .ball(x * 0.36, 0.92, 0.78, 0.23, 0xffffff)
          .ball(x * 0.34, 0.92, 0.94, 0.13, dark)
          .ball(x * 0.62, 0.58, 0.7, 0.14, 0xff8f9c, 0.7);
      if (ears === 'cat')
        kit
          .add(new ConeGeometry(0.34, 0.75, 5).rotateZ(-x * 0.35).translate(x * 0.62, 1.8, 0), skin)
          .add(new ConeGeometry(0.18, 0.5, 5).rotateZ(-x * 0.35).translate(x * 0.62, 1.76, 0.16), extra);
      if (ears === 'bunny')
        kit
          .add(
            new SphereGeometry(0.28, 10, 8)
              .scale(1, 3, 0.6)
              .rotateZ(-x * 0.2)
              .translate(x * 0.42, 2.2, 0),
            skin,
          )
          .add(
            new SphereGeometry(0.15, 10, 8)
              .scale(1, 3.6, 0.5)
              .rotateZ(-x * 0.2)
              .translate(x * 0.42, 2.2, 0.13),
            extra,
          );
      if (ears === 'bear') kit.ball(x * 0.72, 1.55, 0, 0.36, skin).ball(x * 0.72, 1.55, 0.18, 0.22, extra);
      if (ears === 'mouse')
        kit
          .add(new SphereGeometry(0.62, 14, 10).scale(1, 1, 0.3).translate(x * 0.98, 1.55, -0.1), skin)
          .add(new SphereGeometry(0.42, 12, 8).scale(1, 1, 0.3).translate(x * 0.98, 1.55, 0.06), extra);
      if (ears === 'horns') kit.add(new ConeGeometry(0.2, 0.7, 7).rotateZ(-x * 0.5).translate(x * 0.6, 1.8, 0), extra);
      if (ears === 'antenna') kit.tube(x * 0.4, 1.4, 0, 0.05, 0.05, 0.6, dark, 6).ball(x * 0.4, 2.1, 0, 0.18, extra);
      if (ears === 'puffs') kit.ball(x * 0.86, 1.55, -0.1, 0.52, extra);
    }
    if (ears === 'cat' || ears === 'bunny' || ears === 'bear' || ears === 'mouse')
      kit.ball(0, 0.62, 0.9, 0.26, 0xfff3e2, 0.75).ball(0, 0.72, 1.12, 0.1, dark);
    else if (!robot)
      kit.add(new TorusGeometry(0.26, 0.05, 6, 12, 2.4).rotateZ(Math.PI + 0.37).translate(0, 0.56, 0.86), dark);
    if (ears === 'hair' || ears === 'puffs') {
      kit.add(
        new SphereGeometry(1.03, 18, 10, 0, 7, 0, 1.25).scale(1, 0.95, 0.96).rotateX(-0.42).translate(0, 0.86, -0.04),
        extra,
      );
      if (ears === 'hair')
        for (const x of [-0.4, 0, 0.4])
          kit.add(new ConeGeometry(0.26, 0.7, 5).rotateZ(-x).rotateX(0.5).translate(x, 1.86, 0.18), extra);
    }
    if (hat === 'helmet')
      kit
        .add(new TorusGeometry(1.08, 0.16, 8, 28).translate(0, 0.84, 0.18), hatColor)
        .add(new SphereGeometry(1.24, 18, 12, 0, 7, 0, 1.5).rotateX(-1.1).translate(0, 0.84, -0.12), hatColor)
        .ball(1.2, 0.9, 0, 0.26, extra)
        .ball(-1.2, 0.9, 0, 0.26, extra);
    if (hat === 'pirate')
      kit
        .add(new ConeGeometry(1.35, 0.9, 3).rotateY(Math.PI).scale(1.1, 1, 0.55).translate(0, 1.85, 0), hatColor)
        .ball(0, 1.85, 0.42, 0.2, 0xffffff)
        .box(-0.36, 0.76, 0.93, 0.5, 0.38, 0.1, dark)
        .box(0, 1.1, 0.2, 1.9, 0.09, 1.55, dark, 0, 0.12);
    if (hat === 'band')
      kit
        .add(new TorusGeometry(0.94, 0.13, 8, 26).rotateX(Math.PI / 2).translate(0, 1.2, 0), hatColor)
        .box(0.3, 1, -1.2, 0.2, 0.14, 0.9, hatColor, 0.4)
        .box(-0.1, 0.9, -1.2, 0.2, 0.14, 0.9, hatColor, -0.2);
    if (hat === 'nightcap')
      kit
        .add(new ConeGeometry(0.95, 1.7, 14).rotateZ(0.45).translate(-0.3, 2.1, 0), hatColor)
        .ball(-0.72, 2.95, 0, 0.27, 0xffffff);
    if (hat === 'mask')
      kit.add(new SphereGeometry(1.01, 18, 6, 0, 7, 1.15, 0.52).scale(1, 0.93, 0.93).translate(0, 0.82, 0), hatColor);
    if (hat === 'crown')
      for (let i = 0; i < 7; i++)
        kit.add(
          new ConeGeometry(0.2, 0.55, 4).translate(Math.sin(i * 0.9) * 0.55, 1.95, Math.cos(i * 0.9) * 0.55),
          hatColor,
        );
    if (hat === 'snorkel')
      kit
        .add(new TorusGeometry(0.62, 0.12, 8, 22).scale(1.15, 0.72, 1).translate(0, 0.92, 0.82), hatColor)
        .tube(1.05, 0.7, 0.2, 0.1, 0.1, 1.5, hatColor, 8);
    return kit;
  }

  /** Bends towards a pose; a big rate gets there at once. */
  take(goal: Pose, dt: number, rate = 16) {
    const k = ease(rate, dt);
    const { now } = this;
    const mix = (a: number, b: number) => a + (b - a) * k;
    this.now = {
      leftOut: mix(now.leftOut, goal.leftOut),
      leftFront: mix(now.leftFront, goal.leftFront),
      rightOut: mix(now.rightOut, goal.rightOut),
      rightFront: mix(now.rightFront, goal.rightFront),
      leftLeg: mix(now.leftLeg, goal.leftLeg),
      rightLeg: mix(now.rightLeg, goal.rightLeg),
      apart: mix(now.apart, goal.apart),
      y: mix(now.y, goal.y),
      lean: mix(now.lean, goal.lean),
      bend: mix(now.bend, goal.bend),
      turn: mix(now.turn, goal.turn),
      head: mix(now.head, goal.head),
      tall: mix(now.tall, goal.tall),
    };
    const p = this.now;
    // seen from behind its own eyes: its left arm is at +x
    this.arms[1].rotation.set(-p.leftFront, 0, p.leftOut);
    this.arms[0].rotation.set(-p.rightFront, 0, -p.rightOut);
    this.legs[1].rotation.set(-p.leftLeg, 0, p.apart);
    this.legs[0].rotation.set(-p.rightLeg, 0, -p.apart);
    this.body.position.y = p.y;
    this.body.rotation.set(p.bend, this.yaw + p.turn, p.lean, 'YXZ');
    this.body.scale.set(2 - p.tall, p.tall, 2 - p.tall);
    this.head.rotation.z = p.head;
    if (this.cape) this.cape.rotation.x = 0.2 + Math.abs(p.leftLeg) * 0.5 + p.y * 0.2 + Math.max(0, p.bend) * 0.3;
  }

  /** `phase` grows with the distance walked; `effort` goes from 0, still, to 1, running. */
  walk(phase: number, effort: number, dt: number) {
    const swing = Math.sin(phase) * effort;
    this.take(
      pose({
        leftLeg: swing,
        rightLeg: -swing,
        leftFront: -swing,
        rightFront: swing,
        leftOut: 0.2 + effort * 0.2,
        rightOut: 0.2 + effort * 0.2,
        y: Math.abs(Math.cos(phase)) * effort * 0.35,
        bend: effort * 0.14,
      }),
      dt,
      22,
    );
  }
  dance(step: number, beat: number, dt: number) {
    this.take(DANCES[step % DANCES.length](beat), dt, 18);
  }
}

/** A cast of friends to fill a party. */
export const FRIENDS: readonly Look[] = [
  { skin: 0xffb45e, shirt: 0x2fb8ac, trousers: 0x28506e, ears: 'cat', extra: 0xff7a9a, tail: true },
  { skin: 0xf4f0ff, shirt: 0xff6fae, trousers: 0x7a3fa8, ears: 'bunny', extra: 0xffa9c6 },
  { skin: 0x9c6a43, shirt: 0xffd23f, trousers: 0xd1482f, ears: 'bear', extra: 0xe8bd8c },
  { skin: 0x7d4a30, shirt: 0x6f5be0, trousers: 0x2d2a55, ears: 'puffs', extra: 0x2a1c1c },
  { skin: 0x8bd35a, shirt: 0xff8a3c, trousers: 0x3f7a3a, ears: 'horns', extra: 0xfff0a0 },
  { skin: 0xffd2a8, shirt: 0x3f8fe0, trousers: 0x2b3f6e, ears: 'hair', extra: 0x8a3b1c },
];
