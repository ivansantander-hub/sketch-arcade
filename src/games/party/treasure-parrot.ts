import { ConeGeometry, CylinderGeometry, Group, type Mesh, SphereGeometry } from 'three';
import { Buddy, pose } from '../../engine/buddy';
import type { Context, Selection } from '../../engine/game';
import { seconds, type Text } from '../../engine/i18n';
import { Kit, light, LOUD } from '../../engine/kit';
import { clamp, ease, random, TAU, wrapAngle } from '../../engine/math';
import { type Hand, Play } from '../../engine/play';
import { css, ground } from '../../engine/shapes';

const CHESTS = [4, 6, 8];
const SHORE = 40;
const HEAT: readonly { from: number; words: Text; color: number }[] = [
  { from: 30, words: { en: 'Freezing', es: 'Helado' }, color: 0x3f7fd0 },
  { from: 20, words: { en: 'Cold', es: 'Frío' }, color: 0x5fb0d8 },
  { from: 11, words: { en: 'Warm', es: 'Tibio' }, color: 0xf0b83c },
  { from: 4.6, words: { en: 'Hot', es: 'Caliente' }, color: 0xf0782c },
  { from: 0, words: { en: 'Burning! Dig!', es: '¡Quema! ¡Excava!' }, color: 0xe0301e },
];

/** The parrot knows where the chests are, but only says hot or cold. */
class Island extends Play {
  private readonly pirate = new Buddy({
    skin: 0xf2b88a,
    shirt: 0xd8362e,
    trousers: 0x2f4a6e,
    ears: 'none',
    extra: 0x3a2418,
    hat: 'pirate',
    hatColor: 0x3a2030,
  });
  private readonly parrot = new Group();
  private readonly wings: Mesh[] = [];
  private readonly gems: Mesh[] = [];
  private readonly chest: Mesh;
  private readonly holes: Mesh[] = [];
  private readonly crowns: Mesh[] = [];
  private readonly crabs: { mesh: Mesh; x: number; z: number; a: number; home: [number, number] }[] = [];
  private readonly solid: { x: number; z: number; r: number }[] = [];
  private x = 0;
  private z = 0;
  private vx = 0;
  private vz = 0;
  private yaw = 0;
  private phase = 0;
  private digging = 0;
  private found = 0;
  private joy = 0;
  private pinched = 0;
  private beep = 0;
  private hole = 0;
  private spot = { x: 0, z: 0 };
  private guess = { x: 0, z: 0, at: 0 };

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    const rnd = random(64);
    this.scene.add(
      ground(
        300,
        (c) => {
          c.fillStyle = '#6fb0b4';
          c.fillRect(-150, -150, 300, 300);
          const blob = (r: number, color: number) => {
            c.fillStyle = css(color);
            c.beginPath();
            for (let i = 0; i <= 90; i++) {
              const a = (i / 90) * TAU;
              const w = r + Math.sin(a * 3 + 1) * 3 + Math.sin(a * 7) * 1.5;
              c.lineTo(Math.cos(a) * w * 1.1, Math.sin(a) * w * 0.9);
            }
            c.fill();
          };
          blob(SHORE + 14, 0x8fc8c4);
          blob(SHORE + 8, 0xb4dcd0);
          blob(SHORE + 4, 0xf2dea4);
          blob(SHORE - 10, 0xe8cc88);
          blob(17, 0xb4c878);
          c.strokeStyle = '#8a5a34';
          c.lineWidth = 0.5;
          c.setLineDash([2, 1.6]);
          c.beginPath();
          for (let i = 0; i < 60; i++) c.lineTo(-30 + i, Math.sin(i * 0.2) * 14);
          c.stroke();
          c.setLineDash([]);
          for (let i = 0; i < 90; i++) {
            const a = rnd() * TAU;
            const r = rnd.between(SHORE + 18, 148);
            c.beginPath();
            c.arc(Math.cos(a) * r, Math.sin(a) * r, 3, Math.PI, TAU);
            c.stroke();
          }
        },
        2048,
      ),
    );
    const kit = new Kit();
    const block = (r: number, low: number, high: number) => {
      for (;;) {
        const a = rnd() * TAU;
        const d = rnd.between(low, high);
        const [x, z] = [Math.cos(a) * d, Math.sin(a) * d * 0.85];
        if (this.solid.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r + 3)) {
          this.solid.push({ x, z, r });
          return [x, z] as const;
        }
      }
    };
    for (let i = 0; i < 11; i++) {
      const [x, z] = block(1, 8, 36);
      const lean = rnd.between(-0.2, 0.2);
      for (let k = 0; k < 7; k++)
        kit.tube(x + lean * k * k * 0.6, k * 1.7, z, 0.5, 0.7, 1.8, k % 2 ? 0x9a6a3c : 0x8a5a30, 8);
      const crown = new Kit();
      for (let k = 0; k < 8; k++)
        crown.add(
          new SphereGeometry(1, 7, 5)
            .scale(3.4, 0.24, 0.9)
            .translate(2.8, 0, 0)
            .rotateZ(-0.4)
            .rotateY((k / 8) * TAU),
          k % 2 ? 0x5f9a4a : 0x78ae50,
        );
      for (let k = 0; k < 3; k++) crown.ball(Math.cos(k * 2) * 0.7, -0.8, Math.sin(k * 2) * 0.7, 0.55, 0x6a4224);
      const mesh = crown.build();
      mesh.position.set(x + lean * 30, 12, z);
      this.crowns.push(mesh);
      this.scene.add(mesh);
    }
    for (let i = 0; i < 6; i++) {
      const r = rnd.between(1.8, 3);
      const [x, z] = block(r, 12, 37);
      kit.add(new SphereGeometry(r, 8, 6).scale(1, 0.85, 1).translate(x, 0.8, z), 0xa89a88);
    }
    // the ship waits in the bay; a hut and a skull made of rock look at the beach
    kit.place(50, -1, -46, 0.5, 1.5, (k) => {
      k.add(new CylinderGeometry(5, 3, 5, 12).scale(2.3, 1, 0.8).translate(0, 2, 0), 0x8a5230)
        .box(0, 4.4, 0, 21, 0.7, 7.6, 0xb87a44)
        .box(-8.6, 5, 0, 5, 4, 6.6, 0x8a5230);
      for (const [mx, h] of [
        [-4, 21],
        [5, 18],
      ] as const)
        k.tube(mx, 5, 0, 0.35, 0.45, h, 0x6a4224, 8)
          .box(mx, h * 0.5, 0.4, 0.4, h * 0.42, 9, 0xf6ead0)
          .box(mx, h * 0.5 + h * 0.24 + 4.5, 0.4, 0.4, h * 0.2, 6, 0xf6ead0);
      k.box(-4, 26, 1.8, 0.2, 2.4, 3.4, 0x2a1c22);
    });
    kit.place(-48, 0, -40, 0.5, 1, (k) => {
      k.add(new SphereGeometry(11, 16, 12).scale(1, 0.95, 0.9).translate(0, 9, 0), 0xb8a890).box(
        0,
        0,
        3.4,
        11,
        7,
        8,
        0xb8a890,
      );
      for (const s of [-1, 1]) k.ball(s * 4, 9.6, 8.4, 2.6, 0x3a2a20);
      k.cone(0, 5, 9.6, 1.2, 2.6, 0x3a2a20, 3);
      for (let i = 0; i < 5; i++) k.box(-4 + i * 2, 1, 7.6, 1.5, 3, 0.6, 0xe8dcc0);
    });
    this.scene.add(kit.build());
    const parrot = new Kit()
      .ball(0, 0, 0, 0.85, 0xe0301e, 1.25)
      .ball(0, 1.15, 0.1, 0.7, 0xe0301e)
      .ball(0, 1.05, 0.4, 0.5, 0xfff2dc)
      .add(new ConeGeometry(0.28, 0.7, 6).rotateX(2.2).translate(0, 1, 0.92), 0xf0b83c)
      .box(0, -1.9, -0.5, 0.5, 1.4, 0.2, 0x2f7fd0);
    for (const s of [-1, 1]) {
      parrot.ball(s * 0.3, 1.3, 0.66, 0.2, 0xffffff).ball(s * 0.32, 1.3, 0.82, 0.1, 0x1a1214);
      const wing = new Kit()
        .add(new SphereGeometry(0.8, 8, 6).scale(1.5, 0.2, 0.8).translate(s * 1, 0, 0), 0x2f9a4a)
        .add(new SphereGeometry(0.6, 8, 6).scale(1.2, 0.18, 0.6).translate(s * 1.9, 0, 0), 0xf0b83c)
        .build(LOUD);
      wing.position.set(s * 0.6, 0.3, 0);
      this.wings.push(wing);
      this.parrot.add(wing);
    }
    this.parrot.add(parrot.build(LOUD));
    // the colour of the jewel that the parrot holds says how near the chest is
    HEAT.forEach(({ color }) => {
      const gem = new Kit().add(new SphereGeometry(0.75, 6, 4), color).build(LOUD);
      gem.position.set(0, 2.9, 0);
      this.gems.push(gem);
      this.parrot.add(gem);
    });
    this.chest = new Kit()
      .box(0, 0, 0, 4.4, 2.4, 3, 0x9a5a2c)
      .add(
        new CylinderGeometry(1.5, 1.5, 4.4, 14, 1, false, 0, Math.PI)
          .rotateZ(Math.PI / 2)
          .rotateX(-0.7)
          .translate(0, 2.8, -0.9),
        0xb46a34,
      )
      .box(0, 1.2, 1.55, 0.9, 1.1, 0.3, 0xf0b83c)
      .ball(-1, 2.6, 0.3, 0.6, 0xf0b83c)
      .ball(0.2, 2.8, 0, 0.7, 0xffd860)
      .ball(1.2, 2.6, 0.4, 0.55, 0xe0301e)
      .ball(0.6, 2.6, 0.8, 0.45, 0x2f7fd0)
      .build(LOUD);
    for (let i = 0; i < 24; i++) {
      const hole = new Kit().tube(0, 0.02, 0, 1.7, 1.7, 0.08, 0x7a5230).ring(0, 0.1, 0, 1.9, 0.4, 0xf6e6b8).build();
      this.holes.push(hole);
      this.scene.add(hole);
    }
    for (let i = 0; i < 2 + level * 2; i++) {
      const crab = new Kit().add(new SphereGeometry(1.2, 12, 8).scale(1.3, 0.6, 1).translate(0, 0.9, 0), 0xf0602c);
      for (const s of [-1, 1]) {
        crab
          .tube(s * 0.4, 1.3, 0.6, 0.08, 0.08, 0.7, 0xf0602c, 5)
          .ball(s * 0.4, 2.1, 0.6, 0.27, 0xffffff)
          .ball(s * 0.4, 2.1, 0.82, 0.13, 0x1a1214)
          .ball(s * 1.9, 1.3, 1, 0.6, 0xe0301e, 0.8);
        for (let k = 0; k < 3; k++)
          crab.add(
            new CylinderGeometry(0.1, 0.1, 1.4, 5).rotateZ(s * 0.9).translate(s * 1.7, 0.5, -0.6 + k * 0.6),
            0xe0301e,
          );
      }
      const mesh = crab.build(LOUD);
      const a = i * 1.7 + 0.6;
      this.crabs.push({ mesh, x: 0, z: 0, a, home: [Math.cos(a) * 24, Math.sin(a) * 21] });
      this.scene.add(mesh);
    }
    this.scene.add(this.pirate.group, this.parrot, this.chest);
    light(this.scene, 70, { sun: 0xfff0c8, power: 2.3, sky: 0xfff8e8, ground: 0xc8a86a, fill: 1.8, detail: 2048 });
    context.stage.begin({
      width: 300,
      sky: { top: 0x9cc0b8, low: 0xf2e2b8, cloud: 0xfffaea, haze: 340 },
      reveal: false,
      seed: 3,
    });
    this.reset();
  }

  protected begin() {
    this.x = this.vx = this.vz = this.phase = this.digging = this.found = this.joy = this.pinched = this.hole = 0;
    this.z = 3;
    this.yaw = 0;
    for (const hole of this.holes) hole.visible = false;
    this.bury();
  }

  private bury() {
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * TAU;
      const r = 6 + Math.random() * 30;
      this.spot = { x: Math.cos(a) * r, z: Math.sin(a) * r * 0.85 };
      if (
        Math.hypot(this.spot.x - this.x, this.spot.z - this.z) > 20 &&
        this.solid.every((o) => Math.hypot(o.x - this.spot.x, o.z - this.spot.z) > o.r + 3)
      )
        break;
    }
  }

  private get heat() {
    const d = Math.hypot(this.spot.x - this.x, this.spot.z - this.z);
    return HEAT.findIndex((h) => d >= h.from);
  }
  hud() {
    const { words } = HEAT[this.heat];
    return [
      `${this.label('Chests', 'Cofres')} ${this.found}/${CHESTS[this.level]}`,
      this.label(words.en, words.es),
      seconds(this.clock),
    ];
  }

  protected pilot(): Hand {
    // wanders for a moment before it walks straight, like somebody who follows the clues
    const wander = this.clock - this.guess.at < 0.8;
    const goal = wander ? this.guess : this.spot;
    if (this.clock - this.guess.at > 3)
      this.guess = { x: (Math.random() - 0.5) * 50, z: (Math.random() - 0.5) * 44, at: this.clock };
    if (this.guess.at > this.clock) this.guess.at = this.clock;
    let x = goal.x - this.x;
    let z = goal.z - this.z;
    const d = Math.hypot(x, z) || 1;
    if (!wander && d < 1.4) return { x: 0, y: 0, press: this.digging <= 0 && this.joy <= 0, hold: false };
    x /= d;
    z /= d;
    for (const o of [...this.solid, ...this.crabs.map((c) => ({ x: c.x, z: c.z, r: 1.5 }))]) {
      const od = Math.hypot(o.x - this.x, o.z - this.z);
      if (od < o.r + 3) {
        x += ((this.x - o.x) / od) * 0.7 + (o.z - this.z) / od;
        z += ((this.z - o.z) / od) * 0.7 - (o.x - this.x) / od;
      }
    }
    const k = Math.max(1, Math.hypot(x, z));
    return { x: x / k, y: -z / k, press: false, hold: false };
  }

  protected step(dt: number) {
    const { x, y, press } = this.hand;
    this.joy -= dt;
    this.pinched -= dt;
    const busy = this.digging > 0 || this.joy > 0;
    const size = Math.max(1, Math.hypot(x, y));
    const speed = busy ? 0 : this.pinched > 0 ? 5 : 15;
    this.vx += ((x / size) * speed - this.vx) * ease(9, dt);
    this.vz += ((-y / size) * speed - this.vz) * ease(9, dt);
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const r = Math.hypot(this.x, this.z / 0.85);
    if (r > SHORE - 1) {
      this.x *= (SHORE - 1) / r;
      this.z *= (SHORE - 1) / r;
    }
    for (const o of this.solid) {
      const d = Math.hypot(this.x - o.x, this.z - o.z) || 1;
      if (d < o.r + 1) {
        this.x = o.x + ((this.x - o.x) / d) * (o.r + 1);
        this.z = o.z + ((this.z - o.z) / d) * (o.r + 1);
      }
    }
    if (press && !busy && !this.outcome) {
      this.digging = 0.8;
      this.noise(0.15, 0.1, 900);
    }
    if (this.digging > 0) {
      const before = this.digging;
      this.digging -= dt;
      if (before > 0.4 && this.digging <= 0.4) this.noise(0.15, 0.1, 700);
      if (this.digging <= 0) this.dig();
    }
    this.beep -= dt;
    if (this.beep < 0 && !this.outcome && this.joy <= 0) {
      const { heat } = this;
      this.beep = [1.8, 1.3, 0.8, 0.45, 0.22][heat];
      this.tone([330, 392, 494, 659, 880][heat], 0.08, 0.05, 'square');
    }
    for (const crab of this.crabs) this.walk(crab, dt);
    this.pose(dt);
  }

  private dig() {
    const hole = this.holes[this.hole++ % this.holes.length];
    hole.position.set(this.x, 0, this.z);
    hole.visible = true;
    if (Math.hypot(this.spot.x - this.x, this.spot.z - this.z) > 3.4) {
      this.say({ en: 'Just sand', es: 'Pura arena' }, 0.6);
      return;
    }
    hole.position.set(this.spot.x, 0, this.spot.z);
    this.found++;
    this.joy = 1.5;
    this.chord([392, 494, 587, 784], 0.08);
    this.rumble(260, 0.7);
    this.say({ en: 'Treasure!', es: '¡Tesoro!' }, 1.1);
    this.chest.position.set(this.spot.x, 0, this.spot.z);
    if (this.found >= CHESTS[this.level])
      this.finish(true, { en: 'Richest pirate of the seas!', es: '¡Pirata más rico de los mares!' }, this.clock, 2.4);
    else this.bury();
  }

  private walk(crab: { mesh: Mesh; x: number; z: number; a: number; home: [number, number] }, dt: number) {
    crab.a += dt * 0.7;
    crab.x = crab.home[0] + Math.cos(crab.a) * 8;
    crab.z = crab.home[1] + Math.sin(crab.a * 1.7) * 6;
    crab.mesh.position.set(crab.x, Math.abs(Math.sin(this.clock * 12 + crab.a)) * 0.25, crab.z);
    crab.mesh.rotation.y = Math.sin(crab.a) * 0.6;
    if (this.pinched > -1.5 || this.outcome || this.joy > 0 || Math.hypot(crab.x - this.x, crab.z - this.z) > 2.5)
      return;
    this.pinched = 1.1;
    this.digging = 0;
    this.shake = 0.7;
    this.say({ en: 'Pinch!', es: '¡Pellizco!' }, 0.6);
    this.tone(600, 0.2, 0.14, 'square', 900);
    this.rumble(160, 0.6);
  }

  private pose(dt: number) {
    const speed = Math.hypot(this.vx, this.vz);
    this.phase += speed * dt * 0.8;
    if (speed > 1) this.yaw += wrapAngle(Math.atan2(this.vx, this.vz) - this.yaw) * ease(11, dt);
    const { group } = this.pirate;
    const hop = this.pinched > 0 ? Math.abs(Math.sin(this.pinched * 12)) * 1.6 : 0;
    group.position.set(this.x, hop, this.z);
    this.pirate.yaw = this.yaw;
    const cheer = this.joy > 0 || this.outcome?.won;
    if (cheer) this.pirate.take(pose({ leftOut: 2.6, rightOut: 2.6, y: Math.abs(Math.sin(this.clock * 8)) * 0.9 }), dt);
    else if (this.digging > 0)
      this.pirate.take(
        pose({
          bend: 0.55 + Math.sin(this.digging * 16) * 0.3,
          leftFront: 1.2 + Math.sin(this.digging * 16) * 0.7,
          rightFront: 1.2 + Math.sin(this.digging * 16) * 0.7,
        }),
        dt,
        30,
      );
    else this.pirate.walk(this.phase, Math.min(1, speed / 10), dt);
    this.chest.visible = !!cheer;
    this.chest.scale.setScalar(cheer ? clamp((1.5 - this.joy) * 3, 0.1, 1) : 0.1);
    this.chest.position.y = cheer ? 0.6 + Math.sin(this.clock * 5) * 0.3 : -5;
    const heat = this.heat;
    const flap = Math.sin(this.clock * (9 + heat * 5)) * 0.8;
    this.parrot.position.set(
      this.x + 2.6 + Math.sin(this.clock * 1.3),
      6.6 + Math.sin(this.clock * 2.2) * 0.5,
      this.z - 0.6,
    );
    this.parrot.rotation.y = 0.2;
    this.wings.forEach((wing, i) => (wing.rotation.z = (i ? 1 : -1) * flap));
    this.gems.forEach((gem, i) => {
      gem.visible = i === heat;
      gem.scale.setScalar(1 + Math.max(0, this.beep < 0.1 ? 0.5 : 0));
    });
    // palms fold their leaves when they would hide the pirate
    for (const crown of this.crowns) {
      const ahead = crown.position.z - this.z;
      const hides = Math.abs(crown.position.x - this.x) < 6.5 && ahead > 3 && ahead < 19;
      crown.scale.setScalar(crown.scale.x + ((hides ? 0.25 : 1) - crown.scale.x) * ease(7, dt));
    }
    this.film(dt, [this.x * 0.8, 23, this.z * 0.8 + 25], [this.x * 0.85, 2.5, this.z * 0.8 - 3], 5);
  }
}

export const create = (context: Context, selection: Selection) => new Island(context, selection);
