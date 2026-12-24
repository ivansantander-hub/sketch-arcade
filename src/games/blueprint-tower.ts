import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  type DirectionalLight,
  Group,
  type Mesh,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import type { Context, GameModule, Result, Session } from '../engine/game';
import { currentLanguage, integer } from '../engine/i18n';
import { PAD } from '../engine/input';
import { dispose, Kit, LOUD, light } from '../engine/kit';
import { clamp, ease, random, smooth, TAU } from '../engine/math';

const FLOOR = 4; // height of a storey
const SIZE = 16;
const PERFECT = 0.55;
const COLORS = [0xf2a03d, 0xf26b4e, 0xf4d35e, 0x6fd3c7, 0x9ad0ff, 0xe58fc4];

interface Slab {
  x: number;
  z: number;
  w: number;
  d: number;
}
interface Scrap {
  mesh: Mesh;
  speed: Vector3;
  spin: Vector3;
}

class Tower implements Session {
  readonly scene = new Scene();
  autopilot = false;
  demo = false;
  result: Result | undefined;
  private readonly tower = new Group();
  private readonly crane: Mesh;
  private readonly sun: DirectionalLight;
  private readonly satellite: Mesh;
  private moving: Mesh | undefined;
  private slabs: Slab[] = [];
  private current: Slab = { x: 0, z: 0, w: SIZE, d: SIZE };
  private scraps: Scrap[] = [];
  private swing = 0;
  private streak = 0;
  private best = 0;
  private lost = 0;
  private clock = 0;
  private height = 0;
  private flash = '';
  private flashTime = 0;
  private aim = 0;

  constructor(private readonly context: Context) {
    this.scene.add(this.tower);
    this.city();
    const crane = new Kit();
    crane.box(0, 9, 0, 2.6, 1.4, 2.6, 0xf2a03d).tube(0, 10, 0, 0.1, 0.1, 60, 0xe9f3ff, 6);
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        crane.add(
          new CylinderGeometry(0.07, 0.07, 9.4, 5)
            .rotateZ(x * 0.42)
            .rotateX(-z * 0.42)
            .translate(x * 2.2, 4.8, z * 2.2),
          0xe9f3ff,
        );
    this.crane = crane.build(LOUD);
    const satellite = new Kit().box(0, 0, 0, 5, 5, 7, 0xe9f3ff).tube(0, 5, 0, 0.2, 0.2, 4, 0xe9f3ff, 6);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) satellite.box(s * (6 + i * 5), 1, 0, 4.4, 0.4, 6, 0x9ad0ff);
    this.satellite = satellite.build();
    this.scene.add(this.crane, this.satellite);
    this.sun = light(this.scene, 90, {
      sun: 0xffffff,
      power: 2.2,
      sky: 0xffffff,
      ground: 0x9ab4d8,
      fill: 1.4,
      detail: 2048,
    });
    context.stage.begin({
      width: 400,
      sky: { top: 0x0f3a7a, low: 0x2d66ad, cloud: 0xffffff, haze: 420 },
      reveal: false,
      seed: 4,
    });
    this.reset();
  }

  /** What there is at each height: streets, birds, balloons, planes, clouds, planets. */
  private city() {
    const rnd = random(33);
    const kit = new Kit();
    kit.box(0, -2, 0, 420, 1.6, 420, 0x8fb4d8).box(0, -0.8, 0, 30, 0.8, 30, 0xe9f3ff);
    for (let gx = -5; gx <= 5; gx++) {
      for (let gz = -5; gz <= 5; gz++) {
        if (Math.abs(gx) < 2 && Math.abs(gz) < 2) continue;
        const h = rnd.between(8, 40) * (1 + (Math.hypot(gx, gz) < 4 ? 0 : 0.4));
        const w = rnd.between(12, 19);
        const x = gx * 27 + rnd.between(-2, 2);
        const z = gz * 27 + rnd.between(-2, 2);
        kit.box(x, 0, z, w, h, w, 0xb9d4ee);
        for (let y = 3; y < h - 2; y += 4.4) kit.box(x, y, z, w + 0.3, 1.8, w + 0.3, 0x6f9dcb);
        if (rnd() > 0.5)
          kit.box(x, h, z, w * 0.5, 5, w * 0.5, 0xb9d4ee).tube(x, h + 5, z, 0.2, 0.3, rnd.between(4, 12), 0xe9f3ff, 5);
      }
    }
    for (let i = 0; i < 70; i++) {
      const a = i * 2.4;
      const r = rnd.between(34, 78);
      const y = 40 + i * 6.2;
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      if (y < 90)
        for (const s of [-1, 1])
          kit.add(
            new ConeGeometry(0.7, 5, 3)
              .scale(1, 1, 0.2)
              .rotateZ(s * 1.2)
              .translate(x + s * 2.2, y + 0.8, z),
            0xe9f3ff,
          );
      else if (y < 190) {
        if (i % 3)
          for (let p = 0; p < 5; p++)
            kit.ball(x + p * 4 - 8, y + (p % 2) * 2, z, 4.4 - Math.abs(p - 2) * 0.8, 0xe9f3ff, 0.7);
        else
          kit
            .ball(x, y, z, 6, COLORS[i % 6], 1.1)
            .box(x, y - 13, z, 3, 2.6, 3, 0xe9f3ff)
            .tube(x, y - 11, z, 1.8, 0.8, 6, 0x6f9dcb, 6);
      } else if (y < 260) {
        kit.place(x, y, z, a, 1, (k) => {
          k.add(new CylinderGeometry(1.4, 1.4, 17, 12).rotateX(Math.PI / 2), 0xe9f3ff)
            .box(0, 0, 0, 20, 0.5, 3.4, 0xe9f3ff)
            .box(0, 1, 7.4, 0.5, 4, 2.6, COLORS[1])
            .box(0, 0.4, 7.4, 7, 0.4, 2, 0xe9f3ff);
        });
      } else if (i % 4 === 0) {
        const s = rnd.between(4, 9);
        kit.add(new SphereGeometry(s, 18, 12).translate(x, y, z), COLORS[i % 6]);
        if (i % 8 === 0) kit.add(new TorusGeometry(s * 1.7, s * 0.16, 5, 40).rotateX(1.2).translate(x, y, z), 0xe9f3ff);
      } else kit.add(new BoxGeometry(1.4, 1.4, 1.4).rotateX(1).rotateY(1).translate(x, y, z), 0xf4d35e);
    }
    this.scene.add(kit.build());
  }

  /** A storey with windows; the colours change with the height. */
  private slab({ w, d }: Slab, level: number, whole = true) {
    const color = COLORS[Math.floor(level / 3) % COLORS.length];
    const kit = new Kit().box(0, 0, 0, w, FLOOR, d, color);
    if (whole) {
      kit.box(0, 0, 0, w + 0.5, 0.5, d + 0.5, 0xe9f3ff);
      const windows = (length: number, place: (at: number) => void) => {
        const n = Math.max(1, Math.floor(length / 2.6));
        for (let i = 0; i < n; i++) place(((i + 0.5) / n - 0.5) * (length - 0.6));
      };
      windows(w, (x) => kit.box(x, 1.2, 0, 1.3, 1.8, d + 0.12, level % 5 === 2 ? 0xffef9f : 0x274f86));
      windows(d, (z) => kit.box(0, 1.2, z, w + 0.12, 1.8, 1.3, level % 5 === 2 ? 0xffef9f : 0x274f86));
    }
    return kit.build(LOUD);
  }

  reset() {
    for (const child of [...this.tower.children]) {
      this.tower.remove(child);
      dispose(child);
    }
    for (const scrap of this.scraps) this.scene.remove(scrap.mesh);
    this.scraps = [];
    this.slabs = [];
    this.streak = this.best = this.lost = this.clock = this.flashTime = this.height = 0;
    this.result = undefined;
    this.current = { x: 0, z: 0, w: SIZE, d: SIZE };
    this.settle({ ...this.current });
    this.hang();
  }

  private get level() {
    return this.slabs.length;
  }
  private settle(slab: Slab) {
    const mesh = this.slab(slab, this.level);
    mesh.position.set(slab.x, this.level * FLOOR, slab.z);
    this.tower.add(mesh);
    this.slabs.push(slab);
  }
  /** Hangs the next storey from the crane. */
  private hang() {
    const below = this.slabs[this.level - 1];
    this.current = { ...below };
    this.moving = this.slab(this.current, this.level);
    this.tower.add(this.moving);
    this.swing = this.level % 4 < 2 ? 0 : Math.PI;
    this.aim = (Math.random() - 0.5) * (this.demo ? 2.4 : 0.7);
  }

  hud() {
    const es = currentLanguage() === 'es';
    return [
      `${es ? 'Pisos' : 'Floors'} ${this.level - 1}`,
      `${integer((this.level - 1) * FLOOR)} m`,
      this.streak > 1 ? `★ ×${this.streak}` : `${es ? 'Racha' : 'Streak'} ${this.best}`,
    ];
  }
  message() {
    return this.flashTime > 0 ? this.flash : '';
  }

  update(dt: number) {
    const { input, stage } = this.context;
    this.clock += dt;
    this.flashTime -= dt;
    if (this.moving) {
      const alongX = this.level % 2 === 0;
      const below = this.slabs[this.level - 1];
      const before = this.offset();
      this.swing += dt * (1.45 + Math.min(1.5, this.level * 0.035));
      const now = this.offset();
      this.current.x = below.x + (alongX ? now : 0);
      this.current.z = below.z + (alongX ? 0 : now);
      this.moving.position.set(this.current.x, this.level * FLOOR + 0.6, this.current.z);
      const drop = this.autopilot
        ? (before - this.aim) * (now - this.aim) <= 0
        : input.hitKey('Space', 'Enter', 'ArrowDown') || input.hitButton(PAD.A) || input.tap;
      if (drop) this.drop(alongX);
    } else {
      this.lost += dt;
      if (this.lost > 2.6) {
        const floors = this.level - 1;
        if (this.demo) this.reset();
        else
          this.result = {
            won: floors >= 15,
            title:
              floors >= 40
                ? { en: 'You touched space!', es: '¡Tocaste el espacio!' }
                : { en: `${floors} floors`, es: `${floors} pisos` },
            score: floors,
          };
      }
    }
    this.scraps = this.scraps.filter(({ mesh, speed, spin }) => {
      speed.y -= 40 * dt;
      mesh.position.addScaledVector(speed, dt);
      mesh.rotation.x += spin.x * dt;
      mesh.rotation.z += spin.z * dt;
      if (mesh.position.y > this.height - 90 && mesh.position.y > -10) return true;
      this.scene.remove(mesh);
      dispose(mesh);
      return false;
    });
    this.film(dt);
    stage.castShadows();
  }

  private offset() {
    return Math.cos(this.swing) * 21;
  }

  private drop(alongX: boolean) {
    const { sound, input } = this.context;
    const below = this.slabs[this.level - 1];
    const slab = this.current;
    const off = alongX ? slab.x - below.x : slab.z - below.z;
    const size = alongX ? below.w : below.d;
    if (this.moving) {
      this.tower.remove(this.moving);
      dispose(this.moving);
      this.moving = undefined;
    }
    const y = this.level * FLOOR;
    if (Math.abs(off) >= size - 0.4) {
      this.fall(slab, y, new Vector3(alongX ? Math.sign(off) * 6 : 0, 0, alongX ? 0 : Math.sign(off) * 6), true);
      if (!this.demo) {
        sound.tone(300, 0.9, 0.2, 'sawtooth', 0, 50);
        input.rumble(420, 0.9);
      }
      return;
    }
    if (Math.abs(off) < PERFECT) {
      this.streak++;
      this.best = Math.max(this.best, this.streak);
      // a row of perfect floors gives some of the lost space back
      const gift = this.streak >= 3 ? 1.2 : 0;
      this.settle({ x: below.x, z: below.z, w: Math.min(SIZE, below.w + gift), d: Math.min(SIZE, below.d + gift) });
      this.flash = this.streak > 1 ? `★ ×${this.streak}` : '★';
      this.flashTime = 0.6;
      if (!this.demo) {
        sound.chord(
          [0, 4, 7].map((n) => 330 * 2 ** ((n + Math.min(12, this.streak * 2)) / 12)),
          0.05,
        );
        input.rumble(120, 0.5);
      }
    } else {
      this.streak = 0;
      const keep = size - Math.abs(off);
      const cut = Math.abs(off);
      const s = Math.sign(off);
      const kept = alongX
        ? { x: below.x + off / 2, z: slab.z, w: keep, d: slab.d }
        : { x: slab.x, z: below.z + off / 2, w: slab.w, d: keep };
      const scrap = alongX
        ? { x: below.x + s * (size / 2 + cut / 2), z: slab.z, w: cut, d: slab.d }
        : { x: slab.x, z: below.z + s * (size / 2 + cut / 2), w: slab.w, d: cut };
      this.fall(scrap, y, new Vector3(alongX ? s * 5 : 0, 0, alongX ? 0 : s * 5));
      this.settle(kept);
      if (!this.demo) {
        sound.tone(150, 0.16, 0.2, 'square', 0, 90);
        sound.noise(0.16, 0.08, 1500);
        input.rumble(90, 0.35);
      }
    }
    this.hang();
  }

  private fall(slab: Slab, y: number, speed: Vector3, whole = false) {
    const mesh = this.slab(slab, this.level, whole);
    mesh.position.set(slab.x, y, slab.z);
    this.scene.add(mesh);
    this.scraps.push({ mesh, speed, spin: new Vector3(speed.z * 0.3, 0, -speed.x * 0.3) });
  }

  private film(dt: number) {
    const { camera } = this.context.stage;
    const top = this.level * FLOOR;
    this.height += (top - this.height) * ease(3, dt);
    this.crane.visible = !!this.moving;
    this.crane.position.set(this.current.x, top + FLOOR + 0.6, this.current.z);
    // when the tower is finished, the camera steps back to see all of it
    const back = this.moving ? 0 : smooth(0.5, 2.4, this.lost);
    const far = 40 + back * clamp(top * 0.8, 0, 260);
    const look = this.height * (1 - back * 0.5) + 1;
    const a = 0.72 + Math.sin(this.clock * 0.11) * 0.2 + back * 0.5;
    camera.position.set(Math.sin(a) * far, look + 19 + back * 10, Math.cos(a) * far);
    camera.lookAt(0, look - 2, 0);
    this.sun.position.set(-50, this.height + 100, 54);
    this.sun.target.position.set(0, this.height, 0);
    this.satellite.position.set(Math.cos(this.clock * 0.2) * 60, 236, Math.sin(this.clock * 0.2) * 60);
    this.satellite.rotation.y = -this.clock * 0.2 + TAU / 4;
  }
}

const game: GameModule = { create: (context) => new Tower(context) };
export const create = game.create;
