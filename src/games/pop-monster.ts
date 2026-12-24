import {
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three';
import type { Context, GameModule, Result, Session } from '../engine/game';
import { currentLanguage, integer } from '../engine/i18n';
import { PAD } from '../engine/input';
import { Kit, LOUD, light, loud } from '../engine/kit';
import { clamp, ease, random, TAU, wrapAngle } from '../engine/math';

const CELL = 25; // from one street to the next
const CELLS = 4;
const EDGE = CELL * CELLS + CELL / 2;
const TIME = 90;
const PALETTE = [0xff4f6d, 0xffd02e, 0x22b8c8, 0xff8a3c, 0x7b5bd6, 0x43c883, 0xff9ec4];

interface Target {
  mesh: Mesh;
  x: number;
  z: number;
  r: number;
  worth: number;
  tall: number;
  /** Seconds since it was hit; 0 while it stands. */
  down: number;
  tip: Vector3;
}
interface Balloon {
  mesh: Mesh;
  speed: Vector3;
}

class Rampage implements Session {
  readonly scene = new Scene();
  autopilot = false;
  demo = false;
  result: Result | undefined;
  private readonly monster = new Group();
  private readonly arms: Mesh[] = [];
  private readonly legs: Mesh[] = [];
  private readonly tail: Mesh[] = [];
  private readonly jaw: Mesh;
  private readonly targets: Target[] = [];
  private readonly helicopters: { group: Group; rotor: Mesh; a: number; wait: number }[] = [];
  private readonly wave: Mesh;
  private readonly bits: { mesh: Mesh; speed: Vector3; life: number }[];
  private balloons: Balloon[] = [];
  private x = 0;
  private z = 0;
  private vx = 0;
  private vz = 0;
  private yaw = 0;
  private walk = 0;
  private time = TIME;
  private score = 0;
  private chain = 0;
  private chainTime = 0;
  private charge = 0;
  private roar = 0;
  private stun = 0;
  private bite = 0;
  private shake = 0;
  private flash = '';
  private flashTime = 0;
  private bit = 0;
  private snap = true;
  private readonly goal = new Vector3();

  constructor(private readonly context: Context) {
    this.jaw = this.buildMonster();
    this.city();
    this.wave = new Mesh(new TorusGeometry(1, 0.045, 6, 48).rotateX(Math.PI / 2), loud(0xffd02e));
    this.bits = Array.from({ length: 70 }, (_, i) => {
      const mesh = new Mesh(new ConeGeometry(0.9, 1.6, 4), loud(PALETTE[i % PALETTE.length]));
      this.scene.add(mesh);
      return { mesh, speed: new Vector3(), life: 0 };
    });
    for (let i = 0; i < 3; i++) this.helicopters.push(this.buildHelicopter(i));
    this.scene.add(this.wave, this.monster);
    light(this.scene, 160, { sun: 0xffffff, power: 2.6, sky: 0xffffff, ground: 0xffe0c0, fill: 1.7, detail: 2048 });
    context.stage.begin({
      width: 300,
      sky: { top: 0x24b4d8, low: 0xffe066, cloud: 0xffffff, haze: 520 },
      reveal: true,
      seed: 6,
    });
    this.reset();
  }

  private buildMonster() {
    const skin = 0x39c47e;
    const belly = 0xffe9a8;
    const body = new Kit();
    body
      .add(new SphereGeometry(3.4, 18, 14).scale(1, 1.25, 1).translate(0, 7, 0), skin)
      .add(new SphereGeometry(2.8, 16, 12).scale(0.95, 1.2, 0.8).translate(0, 6.7, -1.35), belly);
    body
      .add(new SphereGeometry(2.7, 18, 12).scale(1, 0.85, 1.1).translate(0, 12.2, -0.6), skin)
      .box(0, 11.2, -3.2, 3.6, 1, 1.6, skin);
    for (const s of [-1, 1]) {
      body
        .ball(s * 1.25, 13.7, -2, 0.9, 0xffffff)
        .ball(s * 1.35, 13.8, -2.75, 0.42, 0x1c2a6b)
        .cone(s * 1.6, 14.2, 0.4, 0.6, 2.4, 0xffd02e, 8);
      for (let i = 0; i < 3; i++)
        body.add(new ConeGeometry(0.28, 0.8, 5).rotateX(Math.PI).translate(s * (0.4 + i * 0.55), 10.9, -3.7), 0xffffff);
      for (let i = 0; i < 3; i++) body.ball(s * 3, 6 + i * 1.7, 0.9, 0.6, 0x7b5bd6, 0.8);
    }
    for (let i = 0; i < 5; i++) body.cone(0, 13.6 - i * 2.4, 2 + Math.sin(i * 0.8) * 1.7, 0.95, 2.2, 0xff4f6d, 4);
    this.monster.add(body.build(LOUD));
    const jaw = new Kit().box(0, -0.6, -1, 3.2, 0.8, 2.4, skin).box(0, 0.1, -1, 2.4, 0.3, 1.9, 0xff4f6d).build(LOUD);
    jaw.position.set(0, 10.8, -2);
    this.monster.add(jaw);
    for (const s of [-1, 1]) {
      const arm = new Kit()
        .add(new CylinderGeometry(0.75, 0.95, 4, 10).translate(0, -1.8, 0), skin)
        .ball(0, -4, 0, 1.15, skin)
        .build(LOUD);
      arm.position.set(s * 3.4, 9.3, -0.4);
      this.arms.push(arm);
      const leg = new Kit().add(new CylinderGeometry(1.35, 1.6, 4, 12).translate(0, -1.6, 0), skin);
      leg.add(new SphereGeometry(1.8, 12, 8).scale(1, 0.55, 1.4).translate(0, -3.4, -0.7), skin);
      for (const t of [-1, 0, 1]) leg.cone(t, -4, -2.9, 0.4, 0.9, 0xffffff, 5);
      const mesh = leg.build(LOUD);
      mesh.position.set(s * 1.9, 4.2, 0);
      this.legs.push(mesh);
      this.monster.add(arm, mesh);
    }
    for (let i = 0; i < 6; i++) {
      const size = 2 - i * 0.28;
      const part = new Kit()
        .ball(0, 0, 0, size, i % 2 ? 0x7b5bd6 : skin)
        .cone(0, size * 0.7, 0, 0.5, 1.4, 0xff4f6d, 4)
        .build(LOUD);
      this.tail.push(part);
      this.monster.add(part);
    }
    this.monster.rotation.order = 'YXZ';
    return jaw;
  }

  private city() {
    const rnd = random(91);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 2048;
    const c = canvas.getContext('2d');
    if (!c) throw new Error('This browser has no 2D canvas');
    const k = 2048 / 300;
    c.scale(k, k);
    c.translate(150, 150);
    c.fillStyle = '#8fd8a4';
    c.fillRect(-150, -150, 300, 300);
    c.fillStyle = '#6f74a8';
    c.fillRect(-EDGE - 4, -EDGE - 4, EDGE * 2 + 8, EDGE * 2 + 8);
    for (let i = -CELLS; i <= CELLS; i++) {
      for (let j = -CELLS; j <= CELLS; j++) {
        c.fillStyle = (i + j) % 2 ? '#ffe9c0' : '#ffd9a8';
        c.fillRect(i * CELL - 9, j * CELL - 9, 18, 18);
      }
    }
    c.fillStyle = '#ffffff';
    for (let i = -CELLS; i <= CELLS + 1; i++) {
      for (let d = -EDGE; d < EDGE; d += 6) {
        c.fillRect(i * CELL - CELL / 2 - 0.3, d, 0.6, 3);
        c.fillRect(d, i * CELL - CELL / 2 - 0.3, 3, 0.6);
      }
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 16;
    const ground = new Mesh(new PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map }));
    ground.receiveShadow = true;
    this.scene.add(ground);
    for (let i = -CELLS; i <= CELLS; i++) {
      for (let j = -CELLS; j <= CELLS; j++) {
        if (i === 0 && j === 0) continue;
        const [x, z] = [i * CELL, j * CELL];
        if ((i * 3 + j * 5) % 7 === 0) {
          for (let t = 0; t < 5; t++) this.tree(x + rnd.between(-7, 7), z + rnd.between(-7, 7), rnd);
        } else if (rnd() > 0.5) this.building(x, z, rnd.between(12, 15), rnd);
        else
          for (const [dx, dz] of [
            [-4.6, -4.6],
            [4.6, -4.6],
            [-4.6, 4.6],
            [4.6, 4.6],
          ] as const)
            if (rnd() > 0.12) this.building(x + dx, z + dz, 7.6, rnd);
        if (rnd() > 0.35) this.vehicle(x + CELL / 2 + 1.5, z + rnd.between(-7, 7), 0, rnd);
        if (rnd() > 0.35) this.vehicle(x + rnd.between(-7, 7), z + CELL / 2 - 1.5, Math.PI / 2, rnd);
      }
    }
    const hills = new Kit();
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU;
      hills.add(
        new SphereGeometry(rnd.between(16, 32), 12, 8)
          .scale(1.3, rnd.between(0.6, 1.3), 1)
          .translate(Math.cos(a) * 176, -4, Math.sin(a) * 176),
        rnd.pick([0x43c883, 0x2fa877, 0x7b5bd6, 0xff9ec4]),
      );
    }
    this.scene.add(hills.build());
  }

  private add(kit: Kit, x: number, z: number, r: number, worth: number, tall: number, turn = 0) {
    const mesh = kit.build();
    mesh.position.set(x, 0, z);
    mesh.rotation.y = turn;
    this.scene.add(mesh);
    this.targets.push({ mesh, x, z, r, worth, tall, down: 0, tip: new Vector3() });
  }
  private building(x: number, z: number, w: number, rnd: ReturnType<typeof random>) {
    const h = w > 10 ? rnd.between(13, 25) : rnd.between(6, 15);
    const color = rnd.pick(PALETTE);
    const trim = rnd.pick([0xffffff, 0xffe9a8, 0x1c2a6b]);
    const kit = new Kit().box(0, 0, 0, w, h, w, color).box(0, h, 0, w + 0.8, 0.9, w + 0.8, trim);
    for (let y = 2.4; y < h - 2; y += 3.4) {
      for (let i = 0; i < Math.floor(w / 2.6); i++) {
        const at = (i + 0.5) * (w / Math.floor(w / 2.6)) - w / 2;
        const lit = rnd() > 0.5 ? 0xffffff : 0x1c2a6b;
        kit.box(at, y, 0, 1.3, 1.8, w + 0.2, lit).box(0, y, at, w + 0.2, 1.8, 1.3, lit);
      }
    }
    if (rnd() > 0.6) kit.tube(0, h + 0.8, 0, 1.6, 1.6, 3, 0xff8a3c, 10).cone(0, h + 3.8, 0, 2, 1.6, 0x1c2a6b, 10);
    else if (rnd() > 0.5)
      kit.box(0, h + 1.6, 0, w * 0.8, 3.4, 0.6, rnd.pick(PALETTE)).ball(0, h + 3.3, 0.5, 1, 0xffffff);
    this.add(kit, x, z, w * 0.62, w > 10 ? 100 : 40, h);
  }
  private tree(x: number, z: number, rnd: ReturnType<typeof random>) {
    this.add(
      new Kit()
        .tube(0, 0, 0, 0.35, 0.5, 2.4, 0x8a5a3c, 7)
        .ball(0, 4, 0, rnd.between(1.7, 2.4), rnd.pick([0x43c883, 0x2fa877, 0xffd02e])),
      x,
      z,
      1.2,
      10,
      5,
    );
  }
  private vehicle(x: number, z: number, turn: number, rnd: ReturnType<typeof random>) {
    const color = rnd.pick(PALETTE);
    const kit = new Kit();
    if (rnd() > 0.8) kit.box(0, 0.6, 0, 2.6, 3, 7.6, color).box(0, 2, 0, 2.7, 1, 6.6, 0xffffff);
    else kit.box(0, 0.5, 0, 2.2, 1, 4.4, color).box(0, 1.5, 0.2, 1.9, 0.9, 2.3, 0xffffff);
    for (const s of [-1, 1])
      for (const w of [-1.4, 1.4])
        kit.add(new CylinderGeometry(0.5, 0.5, 0.4, 10).rotateZ(Math.PI / 2).translate(s * 1.05, 0.5, w), 0x1c2a6b);
    this.add(kit, x, z, 1.8, 20, 2.4, turn);
  }

  private buildHelicopter(i: number) {
    const kit = new Kit();
    const color = [0xff4f6d, 0xffd02e, 0x22b8c8][i];
    kit
      .add(new SphereGeometry(1.8, 14, 10).scale(1, 0.95, 1.4), color)
      .add(new SphereGeometry(1.4, 12, 8).scale(1, 0.8, 1).translate(0, 0.2, -1.3), 0xffffff)
      .box(0, 0, 3.8, 0.5, 0.6, 4, color)
      .box(0, 0.2, 5.6, 0.3, 1.8, 0.9, 0x1c2a6b);
    for (const s of [-1, 1]) kit.box(s * 1.3, -2.3, 0, 0.25, 0.25, 4, 0x1c2a6b);
    kit.tube(0, 1.6, 0, 0.16, 0.16, 0.9, 0x1c2a6b, 6);
    const rotor = new Kit().box(0, 0, 0, 9, 0.14, 0.6, 0x1c2a6b).box(0, 0, 0, 0.6, 0.14, 9, 0x1c2a6b).build(LOUD);
    rotor.position.y = 2.5;
    const group = new Group();
    group.add(kit.build(LOUD), rotor);
    this.scene.add(group);
    return { group, rotor, a: (i / 3) * TAU, wait: 3 + i * 1.3 };
  }

  reset() {
    for (const target of this.targets) {
      target.down = 0;
      target.mesh.visible = true;
      target.mesh.scale.set(1, 1, 1);
      target.mesh.rotation.x = target.mesh.rotation.z = 0;
      target.mesh.position.y = 0;
    }
    for (const balloon of this.balloons) this.scene.remove(balloon.mesh);
    this.balloons = [];
    this.x = this.z = this.vx = this.vz = this.walk = this.score = this.chain = this.chainTime = this.charge = 0;
    this.roar = this.stun = this.bite = this.shake = this.flashTime = 0;
    this.yaw = 0;
    this.time = TIME;
    this.result = undefined;
    this.snap = true;
    this.context.stage.paint.clear();
    this.context.stage.setColor(0, 0);
  }

  private get multiplier() {
    return 1 + Math.min(7, Math.floor(this.chain / 5));
  }
  hud() {
    const es = currentLanguage() === 'es';
    const roar =
      this.charge >= 1
        ? es
          ? '¡RUGIDO LISTO!'
          : 'ROAR READY!'
        : `${es ? 'Rugido' : 'Roar'} ${Math.floor(this.charge * 100)}%`;
    return [integer(this.score), `×${this.multiplier}`, roar, `${Math.ceil(this.time)} s`];
  }
  message() {
    return this.flashTime > 0 ? this.flash : '';
  }

  update(dt: number) {
    const { input, stage, sound } = this.context;
    this.time = Math.max(0, this.time - dt);
    this.stun -= dt;
    this.flashTime -= dt;
    this.chainTime -= dt;
    if (this.chainTime < 0) this.chain = 0;
    let [x, z] = [input.x, -input.y];
    let roar = input.hitKey('Space') || input.hitButton(PAD.A) || input.tap;
    if (this.autopilot) [x, z, roar] = this.pilot();
    const over = this.time <= 0;
    if (this.stun > 0 || over) x = z = 0;
    const size = Math.max(1, Math.hypot(x, z));
    this.vx += ((x / size) * 25 - this.vx) * ease(5, dt);
    this.vz += ((z / size) * 25 - this.vz) * ease(5, dt);
    this.x = clamp(this.x + this.vx * dt, -EDGE, EDGE);
    this.z = clamp(this.z + this.vz * dt, -EDGE, EDGE);
    const speed = Math.hypot(this.vx, this.vz);
    if (speed > 1) this.yaw += wrapAngle(Math.atan2(-this.vx, -this.vz) - this.yaw) * ease(9, dt);
    const step = this.walk;
    this.walk += speed * dt * 0.42;
    if (!this.demo && Math.floor(step / Math.PI) !== Math.floor(this.walk / Math.PI))
      sound.tone(66, 0.14, 0.13, 'square', 0, 38);
    if (roar && this.charge >= 1 && !over) this.shout();
    if (this.roar > 0) {
      this.roar += dt * 62;
      if (this.roar > 48) this.roar = 0;
    }
    for (const target of this.targets) {
      if (target.down) this.collapse(target, dt);
      else if (!over) {
        const d = Math.hypot(target.x - this.x, target.z - this.z);
        if (d < target.r + 2.5 || (this.roar && d < this.roar)) this.smash(target);
      }
    }
    this.fly(dt, over);
    for (const bit of this.bits) {
      bit.life -= dt;
      bit.mesh.visible = bit.life > 0;
      if (bit.life <= 0) continue;
      bit.speed.y -= 44 * dt;
      bit.mesh.position.addScaledVector(bit.speed, dt);
      bit.mesh.rotation.x += dt * 9;
      bit.mesh.rotation.y += dt * 7;
      if (bit.mesh.position.y < 0.5) bit.speed.y = Math.abs(bit.speed.y) * 0.4;
    }
    if (over && !this.result) {
      if (this.demo) this.reset();
      else {
        sound.chord([523, 392, 330, 262], 0.16);
        const flat = this.targets.filter((t) => t.down).length / this.targets.length;
        const share = Math.round(flat * 100);
        this.result = {
          won: share >= 50,
          title: { en: `${share}% of the city flattened`, es: `${share} % de la ciudad aplastada` },
          score: this.score,
        };
      }
    }
    if (this.demo && this.targets.every((t) => t.down)) this.reset();
    this.pose(dt, speed);
    stage.castShadows();
  }

  private smash(target: Target) {
    const { sound, input, stage } = this.context;
    target.down = 0.001;
    const dx = target.x - this.x;
    const dz = target.z - this.z;
    const d = Math.hypot(dx, dz) || 1;
    target.tip.set(dz / d, 0, -dx / d);
    this.chain++;
    this.chainTime = 2.2;
    this.score += target.worth * this.multiplier;
    if (!this.roar) this.charge = Math.min(1, this.charge + target.worth / 700);
    this.bite = 0.35;
    this.shake = Math.min(1, this.shake + target.worth / 160);
    stage.paint.burst(target.x, target.z, target.worth > 30 ? 30 : 13);
    for (let i = 0; i < (target.worth > 30 ? 8 : 3); i++) {
      const bit = this.bits[this.bit++ % this.bits.length];
      bit.life = 1.3;
      bit.mesh.position.set(target.x, 2 + Math.random() * target.tall * 0.7, target.z);
      bit.speed.set(
        (dx / d) * 14 + (Math.random() - 0.5) * 22,
        12 + Math.random() * 15,
        (dz / d) * 14 + (Math.random() - 0.5) * 22,
      );
    }
    if (this.demo) return;
    if (this.chain % 10 === 0) {
      this.flash = ['¡POW!', '¡BAM!', '¡CRASH!', '¡ZAS!'][(this.chain / 10) % 4];
      if (currentLanguage() === 'en') this.flash = this.flash.replace('¡', '').replace('ZAS', 'ZAP');
      this.flashTime = 0.7;
    }
    sound.noise(target.worth > 30 ? 0.4 : 0.12, 0.13, target.worth > 30 ? 420 : 1400);
    sound.tone(180 + this.multiplier * 45, 0.09, 0.09, 'square');
    input.rumble(target.worth > 30 ? 170 : 60, target.worth > 30 ? 0.75 : 0.3);
  }

  private shout() {
    this.charge = 0;
    this.roar = 4;
    this.bite = 0.9;
    this.shake = 1;
    if (this.demo) return;
    this.context.sound.tone(150, 0.9, 0.25, 'sawtooth', 0, 46);
    this.context.sound.noise(0.8, 0.16, 300);
    this.context.input.rumble(600, 1);
  }

  /** Cardboard folds: it leans away from the monster and flattens. */
  private collapse(target: Target, dt: number) {
    if (target.down > 1) return;
    target.down = Math.min(1.001, target.down + dt * 1.7);
    const f = target.down * target.down;
    target.mesh.scale.set(1 + f * 0.22, Math.max(0.05, 1 - f), 1 + f * 0.22);
    const lean = Math.sin(target.down * Math.PI) * 0.35;
    target.mesh.rotation.x = target.tip.x * -lean;
    target.mesh.rotation.z = target.tip.z * -lean;
  }

  /** The helicopters never hurt anybody: they throw balloons full of paint. */
  private fly(dt: number, over: boolean) {
    const { sound, input, stage } = this.context;
    for (const helicopter of this.helicopters) {
      helicopter.a += dt * 0.42;
      const r = 27 + Math.sin(helicopter.a * 2.1) * 6;
      helicopter.group.position.set(
        this.x + Math.cos(helicopter.a) * r,
        21 + Math.sin(helicopter.a * 3) * 2,
        this.z + Math.sin(helicopter.a) * r,
      );
      helicopter.group.rotation.set(-0.12, -helicopter.a + Math.PI, 0.1);
      helicopter.rotor.rotation.y += dt * 26;
      helicopter.wait -= dt;
      if (helicopter.wait > 0 || over) continue;
      helicopter.wait = 3.4 + Math.random() * 1.6;
      const mesh = new Mesh(new SphereGeometry(1.2, 12, 10), loud(PALETTE[Math.floor(Math.random() * PALETTE.length)]));
      mesh.position.copy(helicopter.group.position);
      const time = 1.45;
      // aims at where the monster will be if it does not change its mind
      const speed = new Vector3(
        this.x + this.vx * time * 0.8 - mesh.position.x,
        0,
        this.z + this.vz * time * 0.8 - mesh.position.z,
      ).divideScalar(time);
      speed.y = (2 - mesh.position.y) / time + 11 * time;
      this.scene.add(mesh);
      this.balloons.push({ mesh, speed });
    }
    this.balloons = this.balloons.filter(({ mesh, speed }) => {
      speed.y -= 22 * dt;
      mesh.position.addScaledVector(speed, dt);
      const hit = Math.hypot(mesh.position.x - this.x, mesh.position.z - this.z) < 3.8 && mesh.position.y < 13;
      if (!hit && mesh.position.y > 0.8) return true;
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      stage.paint.burst(mesh.position.x, mesh.position.z, 16);
      if (hit && !over) {
        this.stun = 0.8;
        this.chain = 0;
        if (!this.demo) {
          sound.noise(0.3, 0.2, 700);
          sound.tone(500, 0.4, 0.14, 'sine', 0, 160);
          input.rumble(320, 0.9);
        }
      }
      return false;
    });
  }

  private pilot(): [number, number, boolean] {
    let best: Target | undefined;
    let value = -Infinity;
    for (const target of this.targets) {
      if (target.down) continue;
      const d = Math.hypot(target.x - this.x, target.z - this.z);
      const v = target.worth * 0.35 - d * 1.6;
      if (v > value) [best, value] = [target, v];
    }
    if (!best) return [0, 0, false];
    const d = Math.hypot(best.x - this.x, best.z - this.z) || 1;
    return [(best.x - this.x) / d, (best.z - this.z) / d, this.charge >= 1];
  }

  private pose(dt: number, speed: number) {
    const { camera } = this.context.stage;
    const sway = Math.sin(this.walk);
    const go = Math.min(1, speed / 14);
    this.bite = Math.max(0, this.bite - dt);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.monster.position.set(this.x, Math.abs(Math.cos(this.walk)) * go * 0.9, this.z);
    this.monster.rotation.set(0, this.yaw + (this.stun > 0 ? Math.sin(this.stun * 30) * 0.25 : 0), sway * 0.09 * go);
    this.legs.forEach((leg, i) => (leg.rotation.x = Math.sin(this.walk + i * Math.PI) * 0.75 * go));
    this.arms.forEach(
      (arm, i) => (arm.rotation.x = this.bite > 0 ? 1.9 : 0.6 + Math.sin(this.walk + (1 - i) * Math.PI) * 0.6 * go),
    );
    this.jaw.rotation.x = this.bite > 0 ? -0.6 : -0.08;
    this.tail.forEach((part, i) =>
      part.position.set(Math.sin(this.walk - i * 0.5) * i * 0.42, Math.max(1.1, 4 - i * 0.62), 2.6 + i * 1.85),
    );
    this.wave.visible = this.roar > 0;
    this.wave.position.set(this.x, 5, this.z);
    this.wave.scale.setScalar(Math.max(0.1, this.roar));
    this.goal.set(this.x * 0.96, 43, this.z + 29);
    camera.position.lerp(this.goal, this.snap ? 1 : ease(5, dt));
    this.snap = false;
    const jolt = this.shake * 0.5;
    camera.lookAt(
      camera.position.x + (Math.random() - 0.5) * jolt,
      5 + (Math.random() - 0.5) * jolt,
      camera.position.z - 33,
    );
  }
}

const game: GameModule = { create: (context) => new Rampage(context) };
export const create = game.create;
