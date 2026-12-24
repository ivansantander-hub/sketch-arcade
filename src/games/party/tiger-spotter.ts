import { ConeGeometry, CylinderGeometry, Group, type Mesh, SphereGeometry, TorusGeometry } from 'three';
import type { Context, Selection } from '../../engine/game';
import { seconds } from '../../engine/i18n';
import { Kit, light, LOUD } from '../../engine/kit';
import { clamp, ease, random, TAU, wrapAngle } from '../../engine/math';
import { type Hand, Play } from '../../engine/play';
import { css, ground } from '../../engine/shapes';

const TIGERS = [5, 8, 11];
const TIME = [80, 80, 80];
const REACH = 1.45; // how far the head turns to each side

interface Animal {
  group: Group;
  tail: Mesh;
  yaw: number;
  pitch: number;
  y: number;
  tiger: boolean;
  found: number;
}

/** Turn your head around the jungle and photograph the tigers that hide in it. */
class Jungle extends Play {
  private readonly animals: Animal[] = [];
  private readonly frameMesh: Mesh;
  private readonly leaves: Mesh[] = [];
  private yaw = 0;
  private pitch = 0;
  private left = 0;
  private flash = 0;
  private think = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    const rnd = random(77 + level);
    this.scene.add(
      ground(200, (c) => {
        c.fillStyle = '#2f7a45';
        c.fillRect(-100, -100, 200, 200);
        for (let i = 0; i < 500; i++) {
          c.fillStyle = css(rnd.pick([0x3f9a50, 0x25663c, 0x6ab04a, 0x1f5a48]));
          c.beginPath();
          c.ellipse(
            rnd.between(-100, 100),
            rnd.between(-100, 100),
            rnd.between(1, 5),
            rnd.between(0.6, 2),
            rnd() * 3,
            0,
            TAU,
          );
          c.fill();
        }
      }),
    );
    this.plants(rnd);
    const total = TIGERS[level] + 3 + level;
    for (let i = 0; i < total; i++) {
      // spread around the player, so that no two share a bush
      const yaw = -REACH + ((i + 0.5) / total) * REACH * 2;
      const slot = (i * 7) % total;
      const far = 17 + ((i * 5) % 4) * 6;
      const y = i % 4 === 2 ? 7 : 0;
      this.animals.push(this.animal(yaw, far, y, slot >= 3 + level, rnd));
    }
    const frame = new Kit();
    for (const x of [-1, 1]) {
      for (const y of [-1, 1])
        frame
          .box(x * 0.62, y * 0.42 - 0.02, 0, 0.3, 0.05, 0.05, 0xffffff)
          .box(x * 0.75, y * 0.3 - 0.1, 0, 0.05, 0.22, 0.05, 0xffffff);
    }
    frame.add(new TorusGeometry(0.07, 0.018, 6, 16), 0xffe45c);
    this.frameMesh = frame.build(LOUD);
    this.frameMesh.castShadow = false;
    this.scene.add(this.frameMesh);
    light(this.scene, 60, { sun: 0xfff3c0, power: 2.3, sky: 0xe8ffe8, ground: 0x3f7a4a, fill: 2, detail: 2048 });
    context.stage.begin({
      width: 200,
      sky: { top: 0x3fa0a8, low: 0xd8eeb0, cloud: 0xf4ffd8, haze: 190 },
      reveal: false,
      seed: 9,
    });
    this.reset();
  }

  private plants(rnd: ReturnType<typeof random>) {
    const greens = [0x2f8f4f, 0x1f6f4a, 0x57b04a, 0x8fc93f, 0x17594a, 0x3fa878];
    const kit = new Kit();
    const spot = (low: number, high: number) => {
      const a = rnd.between(-2.1, 2.1);
      const r = rnd.between(low, high);
      return [Math.sin(a) * r, -Math.cos(a) * r, a] as const;
    };
    for (let i = 0; i < 46; i++) {
      const [x, z] = spot(30, 72);
      const h = rnd.between(22, 44);
      kit.tube(x, 0, z, 0.9, 1.8, h, rnd.pick([0x7a4a34, 0x94603c, 0x5f3f3a]), 8);
      for (let k = 0; k < 4; k++)
        kit.add(
          new SphereGeometry(rnd.between(5, 9), 9, 6)
            .scale(1, 0.55, 1)
            .translate(x + rnd.between(-6, 6), h + rnd.between(-5, 3), z + rnd.between(-5, 5)),
          rnd.pick(greens),
        );
    }
    for (let i = 0; i < 130; i++) {
      const [x, z] = spot(20, 56);
      const color = rnd.pick(greens);
      const n = 7;
      const size = rnd.between(3, 6);
      for (let k = 0; k < n; k++)
        kit.add(
          new SphereGeometry(1, 6, 5)
            .scale(size * 0.24, size, 0.18)
            .translate(0, size * 0.9, 0)
            .rotateX(0.35 + (k % 3) * 0.28)
            .rotateY((k / n) * TAU)
            .translate(x, 0, z),
          color,
        );
    }
    for (let i = 0; i < 46; i++) {
      const [x, z] = spot(15, 42);
      const color = rnd.pick([0xff5d73, 0xffb52e, 0xf28cd0, 0xff8a3c, 0xffffff]);
      const h = rnd.between(1.5, 4.6);
      kit.tube(x, 0, z, 0.12, 0.16, h, 0x2f8f4f, 5);
      for (let p = 0; p < 6; p++)
        kit.add(
          new SphereGeometry(0.7, 7, 5)
            .scale(1.2, 0.35, 0.6)
            .translate(0.8, 0, 0)
            .rotateZ(0.4)
            .rotateY(p * 1.05)
            .translate(x, h, z),
          color,
        );
      kit.ball(x, h + 0.2, z, 0.42, 0xffe45c);
    }
    for (let i = 0; i < 26; i++) {
      const [x, z] = spot(22, 46);
      kit.add(new CylinderGeometry(0.14, 0.14, 28, 5).translate(x, 24, z), 0x3f7a3f);
      for (let k = 0; k < 5; k++)
        kit.add(
          new SphereGeometry(0.7, 6, 4)
            .scale(1, 1.5, 0.3)
            .rotateY(k)
            .translate(x + 0.4, 13 + k * 3.4, z),
          rnd.pick(greens),
        );
    }
    this.scene.add(kit.build());
  }

  private animal(yaw: number, far: number, y: number, tiger: boolean, rnd: ReturnType<typeof random>): Animal {
    const kit = new Kit();
    const kind = tiger ? 'tiger' : rnd.pick(['monkey', 'parrot', 'fox'] as const);
    const coat = { tiger: 0xff9a2e, monkey: 0x8a5a3c, parrot: 0xe8362e, fox: 0xffc04a }[kind];
    if (kind === 'parrot') {
      kit
        .ball(0, 2.2, 0, 1.2, coat, 1.4)
        .ball(0, 4, 0.1, 0.95, coat)
        .add(new ConeGeometry(0.36, 0.9, 6).rotateX(2.4).translate(0, 3.8, 1), 0xffd23f);
      for (const s of [-1, 1])
        kit
          .ball(s * 0.45, 4.2, 0.7, 0.28, 0xffffff)
          .ball(s * 0.48, 4.2, 0.92, 0.13, 0x18141c)
          .ball(s * 1.05, 2.3, -0.1, 0.8, 0x2f7fe0, 1.5);
    } else {
      kit
        .add(new SphereGeometry(1.8, 14, 10).scale(1, 0.95, 1.5).translate(0, 1.8, -1.4), coat)
        .ball(0, 3.4, 0.6, 1.7, coat, 0.92)
        .ball(0, 2.9, 1.8, 0.8, 0xfff6e6, 0.75)
        .ball(0, 3.2, 2.5, 0.26, 0x2a1a1a);
      for (const s of [-1, 1]) {
        kit
          .ball(s * 0.68, 3.8, 1.85, 0.42, tiger ? 0xf4ff9a : 0xffffff)
          .ball(s * 0.68, 3.8, 2.2, 0.2, 0x18141c)
          .ball(s * 1.2, 4.8, 0.3, 0.55, coat)
          .ball(s * 1.2, 4.8, 0.62, 0.3, 0xfff6e6);
        if (kind === 'monkey') kit.ball(s * 1.75, 3.5, 0.4, 0.75, 0xe8bd8c);
        if (tiger) {
          for (let i = 0; i < 3; i++)
            kit
              .box(s * 1.5, 2.8 + i * 0.5, 0.9 - i * 0.12, 0.62, 0.2, 0.5, 0x2a1a1a, 0, s * 0.35)
              .box(s * 1.45, 1.2, -0.4 - i * 0.9, 0.5, 1.7, 0.3, 0x2a1a1a);
          kit.box(s * 0.36, 4.7, 1.2, 0.2, 0.55, 0.4, 0x2a1a1a, 0, -s * 0.2);
        }
      }
      if (tiger) for (let i = 0; i < 4; i++) kit.box(0, 3, -0.6 - i * 0.8, 2, 0.4, 0.3, 0x2a1a1a);
    }
    const group = new Group();
    group.add(kit.build(LOUD));
    const tailKit = new Kit();
    for (let i = 0; i < 7; i++)
      tailKit.ball(Math.sin(i * 0.4) * 0.8, i * 0.62, 0, 0.3, tiger && i % 2 ? 0x2a1a1a : coat);
    const tail = tailKit.build(LOUD);
    tail.position.set(1, 2.4, -3.4);
    group.add(tail);
    const [x, z] = [Math.sin(yaw) * far, -Math.cos(yaw) * far];
    group.position.set(x, y, z);
    group.rotation.y = -yaw;
    group.scale.setScalar(1.15);
    this.scene.add(group);
    // a curtain of leaves in front, that opens when the animal is found
    const bush = new Kit();
    const near = far - 4.4;
    for (let i = 0; i < 11; i++) {
      const size = rnd.between(1.7, 3.1);
      bush.add(
        new SphereGeometry(1, 7, 5)
          .scale(size * 0.4, size, 0.2)
          .translate(0, size * 0.85, 0)
          .rotateZ(rnd.between(-0.7, 0.7))
          .translate(-4 + i * 0.8, 0, rnd.between(-0.8, 0.8)),
        rnd.pick([0x2f8f4f, 0x57b04a, 0x1f6f4a, 0x3fa878]),
      );
    }
    if (y) bush.add(new CylinderGeometry(0.8, 0.8, 16, 8).rotateZ(Math.PI / 2).translate(0, -0.6, -4.4), 0x7a4a34);
    const leaves = bush.build();
    leaves.position.set(Math.sin(yaw) * near, y, -Math.cos(yaw) * near);
    leaves.rotation.y = -yaw;
    this.leaves.push(leaves);
    this.scene.add(leaves);
    return { group, tail, yaw, pitch: Math.atan2(y + 3.6 - 6, far), y, tiger, found: 0 };
  }

  protected begin() {
    this.yaw = this.pitch = this.flash = this.think = 0;
    this.left = TIME[this.level];
    for (const animal of this.animals) animal.found = 0;
  }

  private get found() {
    return this.animals.filter((a) => a.tiger && a.found).length;
  }
  hud() {
    return [`${this.label('Tigers', 'Tigres')} ${this.found}/${TIGERS[this.level]}`, seconds(Math.max(0, this.left))];
  }

  protected pilot(dt: number): Hand {
    const goal = this.animals
      .filter((a) => a.tiger && !a.found)
      .reduce<Animal | undefined>(
        (best, a) => (!best || Math.abs(a.yaw - this.yaw) < Math.abs(best.yaw - this.yaw) ? a : best),
        undefined,
      );
    if (!goal) return { x: 0, y: 0, press: false, hold: false };
    const dx = goal.yaw - this.yaw;
    const dy = goal.pitch - this.pitch;
    const near = Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05;
    this.think = near ? this.think + dt : 0;
    const press = this.think > 0.4;
    if (press) this.think = 0;
    return { x: clamp(dx * 5, -1, 1), y: clamp(dy * 5, -1, 1), press, hold: false };
  }

  protected step(dt: number) {
    const { x, y, press } = this.hand;
    this.flash = Math.max(0, this.flash - dt);
    this.yaw = clamp(this.yaw + x * dt * 1.05, -REACH - 0.05, REACH + 0.05);
    this.pitch = clamp(this.pitch + y * dt * 0.8, -0.3, 0.45);
    if (!this.outcome) {
      this.left -= dt;
      if (press) this.shoot();
      if (this.left <= 0)
        this.finish(
          false,
          { en: 'The tigers hid too well', es: 'Los tigres se escondieron muy bien' },
          TIME[this.level],
        );
    }
    this.pose(dt);
  }

  private shoot() {
    this.flash = 0.28;
    this.noise(0.08, 0.16, 4200);
    this.tone(1400, 0.05, 0.08, 'square');
    const hit = this.animals.find(
      (a) => !a.found && Math.abs(wrapAngle(a.yaw - this.yaw)) < 0.115 && Math.abs(a.pitch - this.pitch) < 0.16,
    );
    if (!hit) return this.say({ en: 'Only leaves', es: 'Solo hojas' }, 0.6);
    hit.found = 0.01;
    if (!hit.tiger) {
      this.left -= 4;
      this.tone(300, 0.25, 0.14, 'square', 180);
      this.rumble(150, 0.5);
      return this.say({ en: 'Not a tiger! −4 s', es: '¡No es un tigre! −4 s' });
    }
    this.ding(this.found);
    this.say({ en: 'Tiger!', es: '¡Tigre!' }, 0.8);
    if (this.found === TIGERS[this.level])
      this.finish(true, { en: 'What an album!', es: '¡Qué álbum de fotos!' }, TIME[this.level] - this.left);
  }

  private pose(dt: number) {
    const { camera } = this.context.stage;
    this.animals.forEach((animal, i) => {
      if (animal.found) animal.found += dt;
      const show = animal.found ? 1 : 0;
      const jump = animal.found && animal.found < 1.2 ? Math.abs(Math.sin(animal.found * 7)) * 1.4 : 0;
      const peek = Math.max(0, Math.sin(this.clock * 0.7 + i * 2.1)) ** 6 * 1.2;
      animal.group.position.y = animal.y + jump + (show ? 0.6 : peek - 0.7);
      animal.tail.rotation.z = Math.sin(this.clock * 3 + i) * 0.45;
      const leaves = this.leaves[i];
      leaves.position.y += (animal.y - show * 2.2 - leaves.position.y) * ease(5, dt);
      leaves.rotation.z = Math.sin(this.clock * 1.4 + i) * 0.04;
    });
    const jolt = this.shake * 0.02;
    camera.position.set(Math.sin(this.clock * 0.6) * 0.15, 6, 0);
    camera.rotation.set(this.pitch + jolt, -this.yaw, 0, 'YXZ');
    this.frameMesh.position.set(0, 0, -2.6).applyEuler(camera.rotation).add(camera.position);
    this.frameMesh.rotation.copy(camera.rotation);
    this.frameMesh.scale.setScalar(1 + this.flash * 1.6);
  }
}

export const create = (context: Context, selection: Selection) => new Jungle(context, selection);
