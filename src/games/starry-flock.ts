import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  type Mesh,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  Mesh as M3,
  PlaneGeometry,
  MeshLambertMaterial,
  CanvasTexture,
  SRGBColorSpace,
} from 'three';
import type { Context, GameModule, Result, Selection, Session } from '../engine/game';
import { currentLanguage, seconds } from '../engine/i18n';
import { PAD } from '../engine/input';
import { Kit, LOUD, light, loud } from '../engine/kit';
import { clamp, ease, random, TAU, wrapAngle } from '../engine/math';

const FIELD = 84; // half the side of the meadow
const PEN = { x: 0, z: -66, w: 17, d: 13 }; // its mouth looks south
const FLOCKS = [6, 10, 16];

interface Sheep {
  mesh: Group;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hop: number;
  home: boolean;
}

class Meadow implements Session {
  readonly scene = new Scene();
  autopilot = false;
  demo = false;
  result: Result | undefined;
  private readonly sheep: Sheep[];
  private readonly dog = new Group();
  private readonly legs: Mesh[] = [];
  private readonly mill = new Group();
  private readonly trunks: { x: number; z: number; r: number }[] = [];
  private readonly wave: Mesh;
  private x = 0;
  private z = 0;
  private vx = 0;
  private vz = 0;
  private yaw = 0;
  private clock = 0;
  private bark = 0;
  private ending = 0;
  private snap = true;
  private readonly goal = new Vector3();

  constructor(
    private readonly context: Context,
    { level }: Selection,
  ) {
    this.landscape();
    this.sheep = Array.from({ length: FLOCKS[level] }, (_, i) => {
      const mesh = this.buildSheep(i);
      this.scene.add(mesh);
      return { mesh, x: 0, z: 0, vx: 0, vz: 0, yaw: 0, hop: 0, home: false };
    });
    this.buildDog();
    this.wave = new M3(new TorusGeometry(1, 0.05, 6, 40).rotateX(Math.PI / 2), loud(0xffe28a));
    this.scene.add(this.wave);
    light(this.scene, 150, { sun: 0xffe2a0, power: 1.9, sky: 0x7f9be0, ground: 0x6a7a3c, fill: 1.9, detail: 2048 });
    context.stage.begin({
      width: 400,
      sky: { top: 0x142060, low: 0x2f5fae, cloud: 0x6fa8d8, haze: 380 },
      reveal: false,
      seed: 5,
    });
    this.reset();
  }

  private landscape() {
    const rnd = random(77);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    const c = canvas.getContext('2d');
    if (!c) throw new Error('This browser has no 2D canvas');
    c.fillStyle = '#3f7558';
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 4200; i++) {
      c.strokeStyle = rnd.pick(['#5f9a5a', '#3a6f62', '#8fae52', '#c2b04a', '#2f5f73', '#3f7f58']);
      c.lineWidth = rnd.between(3, 8);
      const x = rnd() * 1024;
      const y = rnd() * 1024;
      const a = Math.sin(x * 0.008) * 1.2 + Math.cos(y * 0.007);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 26);
      c.stroke();
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    const ground = new M3(new PlaneGeometry(360, 360).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map }));
    ground.receiveShadow = true;
    this.scene.add(ground);
    const kit = new Kit();
    const cypress = (x: number, z: number, h: number) => {
      for (let i = 0; i < 5; i++)
        kit.add(
          new ConeGeometry(h * (0.15 - i * 0.018), h * 0.5, 9)
            .rotateY(i)
            .translate(x + Math.sin(i * 2) * 0.6, h * (0.24 + i * 0.16), z),
          i % 2 ? 0x24503c : 0x2f6244,
        );
      this.trunks.push({ x, z, r: h * 0.13 });
    };
    // the pen
    const post = (x: number, z: number) => kit.box(x, 0, z, 1.1, 6, 1.1, 0xd9a24a);
    const rail = (x: number, z: number, w: number, d: number) => {
      for (const y of [1.6, 3.9]) kit.box(x, y, z, w, 0.8, d, 0xe8b65a);
    };
    rail(PEN.x, PEN.z - PEN.d, PEN.w * 2, 0.6);
    for (const s of [-1, 1]) {
      rail(PEN.x + s * PEN.w, PEN.z, 0.6, PEN.d * 2);
      rail(PEN.x + s * (PEN.w * 0.5 + 4.6), PEN.z + PEN.d, PEN.w - 9, 0.6);
      for (let z = -PEN.d; z <= PEN.d; z += PEN.d) post(s * PEN.w, PEN.z + z);
      post(s * 9.2, PEN.z + PEN.d);
      kit.tube(s * 9.2, 6, PEN.z + PEN.d, 0.8, 0.8, 1.8, 0xffd85e, 8);
    }
    // wheat, haystacks, cypresses and a village asleep behind them
    for (let i = 0; i < 640; i++) {
      const s = rnd.pick([-1, 1]);
      const side = rnd() > 0.45;
      const x = side ? s * rnd.between(FIELD + 5, FIELD + 44) : rnd.between(-120, 120);
      const z = side ? rnd.between(-90, 100) : rnd.between(FIELD + 6, FIELD + 30);
      kit.add(
        new ConeGeometry(0.75, rnd.between(4, 8), 4).rotateZ(rnd.between(-0.3, 0.3)).translate(x, 2.6, z),
        rnd.pick([0xe9b93e, 0xd99a2b, 0xf2cf60]),
      );
    }
    for (const [x, z, h] of [
      [-52, -30, 34],
      [-60, -22, 25],
      [48, 8, 28],
      [-30, 44, 24],
      [70, -52, 38],
      [-86, 60, 40],
      [90, 50, 34],
      [-72, -84, 46],
    ] as const)
      cypress(x, z, h);
    for (const [x, z] of [
      [30, -26],
      [-18, -6],
      [58, 46],
      [-62, 22],
    ] as const) {
      kit
        .add(new SphereGeometry(6, 14, 8, 0, TAU, 0, Math.PI / 2).scale(1, 1.15, 1).translate(x, 0, z), 0xe7b540)
        .cone(x, 5.2, z, 3.4, 4.4, 0xd99a2b, 12);
      this.trunks.push({ x, z, r: 6 });
    }
    for (let i = 0; i < 17; i++) {
      const x = -118 + i * 15 + rnd.between(-3, 3);
      const z = rnd.between(-128, -108);
      const w = rnd.between(8, 12);
      kit.box(x, 0, z, w, 8, 9, rnd.pick([0x4f74a8, 0x6a86a8, 0x8a7a6a, 0x3f5f94]));
      kit.add(
        new ConeGeometry(w * 0.8, 6, 4).rotateY(Math.PI / 4).translate(x, 11, z),
        rnd.pick([0xb0563c, 0x2f4a7d, 0x8a4a3c]),
      );
      for (const s of [-1, 1]) if (rnd() > 0.3) kit.box(x + s * 2.4, 3, z + 4.6, 1.8, 2.4, 0.3, 0xffd85e);
    }
    kit.box(12, 0, -124, 8, 15, 8, 0x5f7fae).cone(12, 15, -124, 5, 27, 0x2f4a7d, 4);
    for (let i = 0; i < 9; i++)
      kit.add(
        new SphereGeometry(rnd.between(38, 62), 14, 8).scale(1.6, 0.5, 0.6).translate(-190 + i * 46, -12, -172),
        rnd.pick([0x3f6fa8, 0x35609a, 0x4f86b4]),
      );
    this.trunks.push({ x: 62, z: -14, r: 7 });
    kit.tube(62, 0, -14, 4.4, 7, 22, 0xc9b38a, 10).cone(62, 22, -14, 5.6, 7, 0x9a4a34, 10);
    this.scene.add(kit.build());
    const blades = new Kit();
    for (let i = 0; i < 4; i++)
      blades.place(0, 0, 0, 0, 1, (k) =>
        k.add(new PlaneGeometry(3.4, 15).translate(0, 9, 0).rotateZ((i * Math.PI) / 2), 0xf4e6bd),
      );
    this.mill.add(blades.build({ side: 2 }));
    this.mill.position.set(62, 21, -7.4);
    this.scene.add(this.mill);
    // a moon and stars with the halos of a very windy night
    const sky = new Kit();
    const star = (x: number, y: number, z: number, r: number) => {
      sky.ball(x, y, z, r, 0xfff3b8);
      for (const [k, color] of [
        [1.7, 0xf7d65e],
        [2.5, 0xe9b93e],
      ] as const)
        sky.add(new TorusGeometry(r * k, r * 0.24, 6, 26).translate(x, y, z), color);
    };
    star(96, 92, -250, 15);
    for (const [x, y, r] of [
      [-150, 74, 6],
      [-104, 104, 6],
      [-58, 72, 7],
      [-14, 100, 6],
      [32, 70, 5],
      [52, 112, 6],
      [160, 76, 6],
      [-196, 100, 5],
    ] as const)
      star(x, y, -250, r);
    this.scene.add(sky.build(LOUD));
  }

  private buildSheep(i: number) {
    const kit = new Kit();
    const wool = i % 7 === 6 ? 0x4a4150 : 0xfff4dc;
    const face = i % 7 === 6 ? 0xe9dcc4 : 0x3a3040;
    kit.add(new SphereGeometry(1.5, 12, 8).scale(1, 0.9, 1.35).translate(0, 2.3, 0), wool);
    for (let p = 0; p < 9; p++)
      kit.ball(Math.sin(p * 2.4) * 1, 2.4 + Math.cos(p * 1.7) * 0.7, Math.cos(p * 2.4) * 1.5, 0.78, wool);
    kit
      .add(new SphereGeometry(0.72, 10, 8).scale(0.85, 1, 1.2).translate(0, 3, -2.2), face)
      .ball(0, 3.7, -1.9, 0.6, wool);
    for (const s of [-1, 1]) {
      kit.box(s * 0.85, 2.95, -2, 0.7, 0.24, 0.4, face);
      for (const z of [-1, 1]) kit.tube(s * 0.7, 0, z, 0.2, 0.2, 1.5, face, 6);
    }
    const group = new Group();
    group.add(kit.build(LOUD));
    group.scale.setScalar(1.3);
    return group;
  }

  private buildDog() {
    const kit = new Kit();
    const coat = 0x2f3450;
    const white = 0xfff4dc;
    kit
      .add(new SphereGeometry(1, 12, 8).scale(0.95, 0.95, 2).translate(0, 2.1, 0), coat)
      .ball(0, 2.1, -1.5, 0.98, white);
    kit
      .ball(0, 3.4, -2.2, 0.86, coat)
      .add(new ConeGeometry(0.42, 1.3, 8).rotateX(-Math.PI / 2).translate(0, 3.2, -3.1), white)
      .ball(0, 3.3, -3.7, 0.18, 0x111118);
    for (const s of [-1, 1]) kit.cone(s * 0.5, 3.9, -2, 0.34, 0.9, coat, 5);
    kit
      .add(new CylinderGeometry(0.16, 0.36, 2.2, 7).rotateX(0.9).translate(0, 3, 2.4), coat)
      .ball(0, 3.8, 3.1, 0.34, white)
      .ring(0, 2.7, -1.7, 0.8, 0.16, 0xe0402c);
    this.dog.add(kit.build(LOUD));
    for (const [x, z] of [
      [-0.6, -1.2],
      [0.6, -1.2],
      [-0.6, 1.2],
      [0.6, 1.2],
    ] as const) {
      const leg = new Kit().tube(0, -1.6, 0, 0.24, 0.2, 1.7, white, 6).build(LOUD);
      leg.position.set(x, 1.6, z);
      this.legs.push(leg);
      this.dog.add(leg);
    }
    this.dog.scale.setScalar(1.35);
    this.scene.add(this.dog);
  }

  reset() {
    const rnd = random(this.sheep.length * 7 + 1);
    this.sheep.forEach((s) => {
      do {
        s.x = rnd.between(-58, 58);
        s.z = rnd.between(-22, 62);
      } while (this.trunks.some((t) => Math.hypot(t.x - s.x, t.z - s.z) < t.r + 4));
      s.vx = s.vz = s.hop = 0;
      s.yaw = rnd() * TAU;
      s.home = false;
    });
    this.x = 0;
    this.z = 74;
    this.vx = this.vz = this.yaw = this.clock = this.bark = this.ending = 0;
    this.result = undefined;
    this.snap = true;
  }

  private get homeCount() {
    return this.sheep.filter((s) => s.home).length;
  }
  hud() {
    return [
      `${currentLanguage() === 'es' ? 'En el corral' : 'In the pen'} ${this.homeCount}/${this.sheep.length}`,
      seconds(this.clock),
    ];
  }

  update(dt: number) {
    const { input, sound, stage } = this.context;
    const all = this.homeCount === this.sheep.length;
    if (!all) this.clock += dt;
    let [x, z] = [input.x, -input.y];
    let bark = input.hitKey('Space') || input.hitButton(PAD.A) || input.tap;
    if (this.autopilot) [x, z, bark] = this.pilot();
    if (all) x = z = 0;
    const size = Math.max(1, Math.hypot(x, z));
    this.vx += ((x / size) * 29 - this.vx) * ease(6, dt);
    this.vz += ((z / size) * 29 - this.vz) * ease(6, dt);
    this.x = clamp(this.x + this.vx * dt, -FIELD, FIELD);
    this.z = clamp(this.z + this.vz * dt, -FIELD, FIELD);
    [this.x, this.z] = this.push(this.x, this.z, 1.2);
    const speed = Math.hypot(this.vx, this.vz);
    if (speed > 1) this.yaw += wrapAngle(Math.atan2(-this.vx, -this.vz) - this.yaw) * ease(12, dt);
    this.bark = Math.max(0, this.bark - dt);
    if (bark && this.bark === 0 && !all) {
      this.bark = 1.6;
      if (!this.demo) {
        sound.tone(420, 0.09, 0.2, 'square', 0, 200);
        sound.tone(380, 0.1, 0.2, 'square', 0.14, 180);
        input.rumble(90, 0.5);
      }
    }
    for (const s of this.sheep) this.graze(s, dt);
    if (all) {
      this.ending += dt;
      if (this.ending - dt <= 0 && !this.demo) sound.chord([392, 494, 587, 784], 0.14);
      if (this.ending > 2) {
        if (this.demo) this.reset();
        else this.result = { won: true, title: { en: 'Everybody is home', es: 'Todas en casa' }, score: this.clock };
      }
    }
    this.pose(dt, speed);
    stage.castShadows();
  }

  /** Sheep fear the dog, like company and keep some distance. */
  private graze(s: Sheep, dt: number) {
    let fx = 0;
    let fz = 0;
    const dx = s.x - this.x;
    const dz = s.z - this.z;
    const d = Math.hypot(dx, dz) || 1;
    const loudBark = this.bark > 1.25;
    const fear = loudBark ? 36 : 21;
    if (d < fear && !s.home) {
      const power = (1 - d / fear) * (loudBark ? 96 : 64);
      fx += (dx / d) * power;
      fz += (dz / d) * power;
      if (loudBark && s.hop === 0) s.hop = 0.45;
    }
    let cx = 0;
    let cz = 0;
    let near = 0;
    for (const o of this.sheep) {
      if (o === s) continue;
      const ox = o.x - s.x;
      const oz = o.z - s.z;
      const gap = Math.hypot(ox, oz) || 1;
      if (gap < 4) {
        fx -= (ox / gap) * (4 - gap) * 12;
        fz -= (oz / gap) * (4 - gap) * 12;
      }
      if (gap < 26 && o.home === s.home) {
        cx += ox;
        cz += oz;
        near++;
      }
    }
    if (near && d < 30) {
      fx += (cx / near) * 0.55;
      fz += (cz / near) * 0.55;
    }
    if (s.home) {
      fx += (PEN.x - s.x) * 0.5;
      fz += (PEN.z - 2 - s.z) * 0.5;
    }
    const drag = d < 30 || s.home ? 2 : 3.4;
    s.vx += (fx - s.vx * drag) * dt;
    s.vz += (fz - s.vz * drag) * dt;
    const speed = Math.hypot(s.vx, s.vz);
    const top = 19;
    if (speed > top) {
      s.vx *= top / speed;
      s.vz *= top / speed;
    }
    const oldZ = s.z;
    const oldX = s.x;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    this.fences(s, oldX, oldZ);
    s.x = clamp(s.x, -FIELD + 2, FIELD - 2);
    s.z = clamp(s.z, -FIELD + 2, FIELD - 2);
    [s.x, s.z] = this.push(s.x, s.z, 1.8);
    if (!s.home && Math.abs(s.x - PEN.x) < PEN.w - 1 && s.z < PEN.z + PEN.d - 2 && s.z > PEN.z - PEN.d) {
      s.home = true;
      s.hop = 0.5;
      if (!this.demo) {
        this.context.sound.tone(520, 0.35, 0.13, 'triangle', 0, 430);
        this.context.input.rumble(100, 0.4);
      }
    }
    s.hop = Math.max(0, s.hop - dt);
    if (speed > 1.5) s.yaw += wrapAngle(Math.atan2(-s.vx, -s.vz) - s.yaw) * ease(8, dt);
    s.mesh.position.set(
      s.x,
      Math.sin((s.hop / 0.45) * Math.PI) * 1.6 +
        Math.abs(Math.sin(this.clock * 9 + s.x)) * Math.min(1, speed / 9) * 0.5,
      s.z,
    );
    s.mesh.rotation.y = s.yaw;
  }

  private fences(s: Sheep, oldX: number, oldZ: number) {
    const front = PEN.z + PEN.d;
    const inside = Math.abs(oldX - PEN.x) < PEN.w && oldZ < front && oldZ > PEN.z - PEN.d;
    if (s.home || inside) {
      s.x = clamp(s.x, PEN.x - PEN.w + 1.8, PEN.x + PEN.w - 1.8);
      s.z = Math.max(s.z, PEN.z - PEN.d + 1.8);
      if (s.home) s.z = Math.min(s.z, front - 1.8);
      return;
    }
    if (Math.abs(s.x - PEN.x) < PEN.w + 1.6 && s.z < front + 1.6 && s.z > PEN.z - PEN.d - 1.6) {
      if (oldZ >= front + 1.4) {
        if (Math.abs(s.x - PEN.x) > 8.4) {
          s.z = front + 1.6;
          s.vx -= Math.sign(s.x - PEN.x) * 0.9; // slides along the fence towards the mouth
        }
      } else if (Math.abs(oldX - PEN.x) >= PEN.w + 1.4) s.x = PEN.x + Math.sign(s.x - PEN.x) * (PEN.w + 1.6);
      else if (Math.abs(s.x - PEN.x) > 8.4) s.z = front + 1.6;
    }
  }

  private push(x: number, z: number, r: number): [number, number] {
    for (const t of this.trunks) {
      const d = Math.hypot(x - t.x, z - t.z) || 1;
      if (d < t.r + r) {
        x = t.x + ((x - t.x) / d) * (t.r + r);
        z = t.z + ((z - t.z) / d) * (t.r + r);
      }
    }
    return [x, z];
  }

  /** Gathers the flock while it is spread out and then pushes it from behind. */
  private pilot(): [number, number, boolean] {
    const out = this.sheep.filter((s) => !s.home);
    if (!out.length) return [0, 0, false];
    const cx = out.reduce((a, s) => a + s.x, 0) / out.length;
    const cz = out.reduce((a, s) => a + s.z, 0) / out.length;
    const lost = out.reduce(
      (a, s) => (Math.hypot(s.x - cx, s.z - cz) > Math.hypot(a.x - cx, a.z - cz) ? s : a),
      out[0],
    );
    const spread = Math.hypot(lost.x - cx, lost.z - cz);
    const gather = spread > 9 + out.length * 0.7;
    const [px, pz] = gather ? [lost.x, lost.z] : [cx, cz];
    const mouth = pz > PEN.z + PEN.d + 16 ? PEN.z + PEN.d + 6 : PEN.z;
    const [gx, gz] = gather ? [cx, cz] : [PEN.x, mouth];
    const d = Math.hypot(px - gx, pz - gz) || 1;
    const back = gather ? 9 : 10 + out.length * 0.35;
    const tx = px + ((px - gx) / d) * back;
    const tz = pz + ((pz - gz) / d) * back;
    let mx = tx - this.x;
    let mz = tz - this.z;
    // go around the sheep, not through them
    const rx = this.x - px;
    const rz = this.z - pz;
    const r = Math.hypot(rx, rz) || 1;
    if (r < 26 && (rx * (px - gx) + rz * (pz - gz)) / (r * d) < 0.55) {
      const turn = Math.sign(rx * (tz - pz) - rz * (tx - px)) || 1;
      mx = -rz * turn + rx * (22 - r) * 0.12;
      mz = rx * turn + rz * (22 - r) * 0.12;
    }
    const size = Math.hypot(mx, mz) || 1;
    const calm = Math.min(1, size / 5);
    return [(mx / size) * calm, (mz / size) * calm, false];
  }

  private pose(dt: number, speed: number) {
    const { camera } = this.context.stage;
    this.dog.position.set(this.x, Math.abs(Math.sin(this.clock * 13)) * Math.min(1, speed / 20) * 0.7, this.z);
    this.dog.rotation.y = this.yaw;
    this.legs.forEach(
      (leg, i) => (leg.rotation.x = Math.sin(this.clock * 17 + (i % 3 ? Math.PI : 0)) * Math.min(1, speed / 15) * 0.9),
    );
    this.mill.rotation.z += dt * 0.7;
    const ring = 1.6 - this.bark;
    this.wave.visible = this.bark > 1.1;
    this.wave.position.set(this.x, 1.2, this.z);
    this.wave.scale.setScalar(2 + ring * 62);
    this.goal.set(this.x * 0.8, 19, this.z * 0.9 + 31);
    camera.position.lerp(this.goal, this.snap ? 1 : ease(4, dt));
    this.snap = false;
    camera.lookAt(camera.position.x, 5, camera.position.z - 42);
  }
}

const game: GameModule = { create: (context, selection) => new Meadow(context, selection) };
export const create = game.create;
