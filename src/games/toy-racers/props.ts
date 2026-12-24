import { ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import type { Kit } from '../../engine/kit';
import type { Random } from '../../engine/math';

/** Everyday things at the size a toy car sees them. All stand on the origin; 1 unit is about 1.4 cm. */
export interface Prop {
  /** Free floor that it needs around its middle. */
  radius: number;
  make(kit: Kit, random: Random): void;
}

export const TOYS = [0xe0492f, 0x3b8fd0, 0xf4bd3a, 0x57a94f, 0x9464c2, 0xef8fae];
const WOOD = 0xb9814f;
const DARK = 0x6d4a31;
const CREAM = 0xf6ecd2;
const CLAY = 0xcc6b43;
const LEAF = 0x57a94f;
const STEEL = 0xb8c4cf;
const INK = 0x2c2c33;
const WHITE = 0xffffff;

const prop = (radius: number, make: Prop['make']): Prop => ({ radius, make });

function flower(kit: Kit, x: number, z: number, y: number, tall: number, color: number, size: number) {
  kit.tube(x, y, z, size * 0.13, size * 0.17, tall, LEAF, 6);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    kit.add(
      new SphereGeometry(size * 0.42, 8, 6)
        .scale(1.5, 0.45, 0.8)
        .rotateY(-a)
        .translate(x + Math.cos(a) * size * 0.85, y + tall, z + Math.sin(a) * size * 0.85),
      color,
    );
  }
  kit.ball(x, y + tall + size * 0.12, z, size * 0.48, 0xf4bd3a, 0.7);
}
function books(kit: Kit, random: Random, count: number) {
  let y = 0;
  for (let i = 0; i < count; i++) {
    const h = random.between(1.6, 3);
    const turn = random.between(-0.4, 0.4);
    kit.box(0, y, 0, 13, h, 9.4, random.pick(TOYS), turn).box(0.4, y + 0.3, 0, 12.8, h - 0.6, 9.1, CREAM, turn);
    y += h;
  }
}
function legs(kit: Kit, w: number, d: number, h: number, r: number, color: number) {
  for (const x of [-w, w]) for (const z of [-d, d]) kit.tube(x, 0, z, r, r * 0.75, h, color, 10);
}

export const props = {
  // ---------- garden and outdoors
  daisy: prop(2, (kit, random) =>
    flower(
      kit,
      0,
      0,
      0,
      random.between(9, 26),
      random.pick([WHITE, 0xef8fae, 0xf4bd3a, 0x9464c2, 0xe0492f]),
      random.between(2, 3.6),
    ),
  ),
  pot: prop(11, (kit, random) => {
    kit.tube(0, 0, 0, 8, 5.8, 12, CLAY).tube(0, 12, 0, 9.2, 9.2, 2.8, CLAY).tube(0, 13, 0, 7.8, 7.8, 2, DARK);
    const color = random.pick([0xef8fae, 0xe0492f, 0x9464c2, 0xf4bd3a]);
    for (let i = 0; i < 6; i++)
      flower(kit, Math.cos(i * 1.05) * 4.4, Math.sin(i * 1.05) * 4.4, 14, random.between(8, 15), color, 2.5);
  }),
  mushroom: prop(6, (kit) => {
    kit.tube(0, 0, 0, 1.6, 2.1, 8, CREAM, 12).ball(0, 8, 0, 5.4, 0xe0492f, 0.62);
    for (let i = 0; i < 6; i++) kit.ball(Math.cos(i) * 3.6, 10, Math.sin(i) * 3.6, 0.8, WHITE, 0.6);
  }),
  gnome: prop(7, (kit) => {
    kit.tube(0, 0, 0, 4.6, 6, 11, 0x3b8fd0).ball(0, 13.5, 0, 4, 0xf2c39b).cone(0, 16, 0, 4.8, 13, 0xe0492f);
    kit.add(new ConeGeometry(4, 9, 14).rotateX(Math.PI).translate(0, 9.8, 3), WHITE);
    kit.ball(0, 13.4, 4, 1, 0xe59a7c);
    for (const s of [-1, 1]) kit.ball(s * 1.5, 14.6, 3.6, 0.4, INK);
  }),
  wateringCan: prop(14, (kit) => {
    kit.tube(0, 0, 0, 6, 6.6, 11, LEAF);
    kit.add(new CylinderGeometry(0.9, 1.3, 14, 10).rotateZ(-0.9).translate(9.6, 8.5, 0), LEAF);
    kit.add(new CylinderGeometry(3, 1, 2.4, 14).rotateZ(-0.9).translate(15.4, 13.2, 0), 0xf4bd3a);
    kit.add(new TorusGeometry(5, 0.8, 8, 20).translate(-5, 8, 0), LEAF);
  }),
  hose: prop(14, (kit) => {
    for (let i = 0; i < 4; i++) kit.ring(0, 1.1 + i * 2, 0, 11 - i * 0.7, 1.1, 0x3f9e6a);
    kit.add(new CylinderGeometry(0.9, 1.5, 6, 10).rotateZ(1.3).translate(13, 1.6, 4), 0xf4bd3a);
  }),
  ball: prop(12, (kit, random) => {
    kit.ball(0, 11, 0, 11, random.pick(TOYS));
    for (const a of [0.2, 1.3, 2.4])
      kit.add(new TorusGeometry(11.05, 0.7, 6, 40).rotateY(a).translate(0, 11, 0), WHITE);
  }),
  tree: prop(16, (kit, random) => {
    kit.tube(0, 0, 0, 8, 13, 92, DARK, 14);
    for (let i = 0; i < 10; i++)
      kit.ball(
        random.between(-28, 28),
        random.between(84, 116),
        random.between(-28, 28),
        random.between(16, 27),
        random.pick([0x4f9d4a, 0x6db356, 0x3d8550]),
        0.8,
      );
  }),
  snail: prop(8, (kit) => {
    kit.add(new SphereGeometry(2.4, 12, 8).scale(3, 0.7, 1).translate(0, 1.6, 0), 0xe3b27c);
    kit.add(new TorusGeometry(2.8, 1.9, 10, 20).translate(-0.6, 5, 0), 0xb5643c).ball(-0.6, 5, 0, 2, 0xe8a25e);
    for (const s of [-1, 1]) kit.tube(5.6, 2, s * 0.8, 0.2, 0.3, 4, 0xe3b27c, 6).ball(5.6, 6.2, s * 0.8, 0.5, INK);
  }),
  parasol: prop(9, (kit) => {
    kit.tube(0, 0, 0, 8, 8, 2, STEEL).tube(0, 2, 0, 1, 1, 58, WHITE, 10);
    for (let i = 0; i < 8; i++) {
      kit.add(
        new ConeGeometry(34, 15, 3, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4).translate(0, 60, 0),
        i % 2 ? WHITE : 0xe0492f,
      );
    }
  }),
  lounger: prop(26, (kit) => {
    kit.box(0, 9, 6, 20, 2, 36, 0x3b8fd0).add(new CylinderGeometry(1, 1, 1, 4), 0x3b8fd0);
    kit.place(0, 10, -11, 0, 1, (k) => k.box(0, 0, 0, 20, 24, 2, 0x3b8fd0));
    legs(kit, 9, 14, 9, 1, WHITE);
    kit.box(0, 18, -9.6, 14, 6, 2, CREAM);
  }),
  duckRing: prop(13, (kit) => {
    kit.add(new TorusGeometry(8, 3.4, 12, 28).rotateX(Math.PI / 2).translate(0, 3.4, 0), 0xf4bd3a);
    kit.ball(0, 9, 9, 3.6, 0xf4bd3a).cone(0, 7, 13, 1.4, 1.6, 0xf5801f, 8);
    for (const s of [-1, 1]) kit.ball(s * 1.7, 10.4, 11.6, 0.6, INK);
  }),
  flipflop: prop(11, (kit, random) => {
    const color = random.pick(TOYS);
    kit.add(new SphereGeometry(5, 16, 10).scale(1, 0.24, 2).translate(0, 1.2, 0), color);
    for (const s of [-1, 1])
      kit.add(new TorusGeometry(3, 0.5, 6, 14, Math.PI).rotateY(s * 0.9).translate(s * 1.4, 1.6, -3), WHITE);
  }),
  sandcastle: prop(19, (kit) => {
    const sand = 0xe6c17e;
    kit.box(0, 0, 0, 24, 9, 24, sand);
    for (const x of [-12, 12])
      for (const z of [-12, 12]) kit.tube(x, 0, z, 4.6, 5.6, 16, sand).cone(x, 16, z, 5.4, 7, sand);
    kit
      .tube(0, 9, 0, 5, 6.4, 14, sand)
      .cone(0, 23, 0, 6, 8, sand)
      .tube(0, 30, 0, 0.3, 0.3, 9, DARK, 6)
      .box(2.4, 35.5, 0, 4.8, 3, 0.3, 0xe0492f);
    kit.box(0, 0, 12.2, 6, 6, 0.6, DARK);
    for (let i = -2; i <= 2; i++)
      for (const s of [-1, 1]) kit.box(i * 4, 9, s * 11, 2, 2, 2, sand).box(s * 11, 9, i * 4, 2, 2, 2, sand);
  }),
  bucket: prop(10, (kit, random) => {
    kit.tube(0, 0, 0, 8, 6, 13, random.pick(TOYS)).tube(0, 11.8, 0, 8.6, 8.6, 1.6, WHITE);
    kit.add(new TorusGeometry(8, 0.5, 6, 24, Math.PI).translate(0, 13, 0), WHITE);
  }),
  spade: prop(10, (kit, random) => {
    const color = random.pick(TOYS);
    kit.place(0, 0, 0, 0, 1, (k) =>
      k.box(0, 0.4, -6, 6, 0.8, 9, color).box(0, 0.4, 3.4, 1.4, 1.2, 12, WOOD).box(0, 0.4, 9.6, 5, 1.4, 1.6, color),
    );
  }),
  starfish: prop(6, (kit) => {
    for (let i = 0; i < 5; i++)
      kit.add(
        new ConeGeometry(1.7, 6, 8)
          .rotateX(Math.PI / 2)
          .translate(0, 0.9, 3)
          .rotateY((i * Math.PI * 2) / 5),
        0xf5801f,
      );
  }),
  shell: prop(7, (kit) => {
    for (let i = -4; i <= 4; i++)
      kit.add(
        new ConeGeometry(1.1, 9, 8)
          .rotateX(-1.9)
          .translate(0, 2.4, -1)
          .rotateY(i * 0.22),
        i % 2 ? 0xf7c9b6 : 0xf09a86,
      );
  }),
  grill: prop(17, (kit) => {
    legs(kit, 8, 8, 26, 0.9, INK);
    kit.add(new SphereGeometry(14, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, 38, 0), 0xc0302a);
    kit.tube(0, 38, 0, 14.3, 14.3, 1, STEEL);
    for (const x of [-6, 0, 6])
      kit.add(new SphereGeometry(1.7, 10, 8).scale(1, 1, 3.4).translate(x, 40.4, 0), 0x9c4a2c);
  }),
  icebox: prop(16, (kit) => {
    kit.box(0, 0, 0, 24, 15, 15, 0x3b8fd0).box(0, 15, 0, 25, 4, 16, WHITE);
    kit.add(new TorusGeometry(9, 0.8, 6, 20, Math.PI).translate(0, 17, 0), WHITE);
  }),
  soda: prop(5, (kit, random) => {
    const color = random.pick([0xe0492f, 0x57a94f, 0xf5801f]);
    kit.tube(0, 0, 0, 3.6, 3.6, 13, color).tube(0, 5, 0, 3.66, 3.66, 3.4, WHITE).tube(0, 13, 0, 3, 3.6, 0.8, STEEL);
  }),

  // ---------- living rooms and bedrooms
  sofa: prop(48, (kit, random) => {
    const color = random.pick([0x57a94f, 0x3b8fd0, 0xd9705a]);
    kit.box(0, 3, 0, 92, 14, 30, color).box(0, 17, -13, 92, 26, 8, color);
    for (const s of [-1, 1]) kit.box(s * 45, 3, 0, 9, 26, 32, color).box(s * 20, 17, 2, 38, 6, 24, CREAM);
    kit.place(-26, 23, -4, 0.3, 1, (k) => k.box(0, 0, 0, 17, 16, 5, 0xf4bd3a, 0, 0.2));
    legs(kit, 42, 12, 3, 1.6, DARK);
  }),
  chair: prop(18, (kit, random) => {
    const color = random.pick([0xe0492f, 0x3b8fd0, WOOD]);
    legs(kit, 11, 11, 31, 1.4, DARK);
    kit
      .box(0, 31, 0, 27, 2.6, 27, color)
      .box(0, 44, -12.4, 27, 20, 2, color)
      .box(-11, 33, -12.4, 2, 16, 2, DARK)
      .box(11, 33, -12.4, 2, 16, 2, DARK);
  }),
  floorLamp: prop(9, (kit) => {
    kit.tube(0, 0, 0, 7, 8, 2, DARK).tube(0, 2, 0, 0.9, 0.9, 74, DARK, 10).tube(0, 74, 0, 9, 17, 18, 0xf4bd3a);
  }),
  bear: prop(10, (kit, random) => {
    const c = random.pick([WOOD, 0xd9a0b0, 0x9a7a5c]);
    kit
      .ball(0, 6, 0, 6, c, 1.1)
      .ball(0, 15.5, 0, 4.6, c)
      .ball(0, 14.8, 4, 1.7, CREAM)
      .ball(0, 15.6, 5.6, 0.6, INK)
      .ball(0, 6, 3.4, 3.8, CREAM);
    for (const s of [-1, 1]) {
      kit
        .ball(s * 3.6, 19.3, 0, 1.7, c)
        .ball(s * 5.6, 8, 2, 2, c, 1.4)
        .ball(s * 3.6, 2.2, 5.5, 2.4, c)
        .ball(s * 1.6, 16.6, 4.1, 0.5, INK);
    }
    kit.box(0, 11, 4.4, 4, 1.4, 1, 0xe0492f);
  }),
  blocks: prop(11, (kit, random) => {
    const cube = (x: number, y: number, z: number, s: number) => {
      const color = random.pick(TOYS);
      const turn = random.between(0, 1.5);
      kit.place(x, y, z, turn, 1, (k) =>
        k
          .box(0, 0, 0, s, s, s, color)
          .box(0, s * 0.17, 0, s * 1.02, s * 0.66, s * 0.66, CREAM)
          .box(0, s * 0.17, 0, s * 0.66, s * 0.66, s * 1.02, CREAM),
      );
    };
    cube(-4.6, 0, 0, 8);
    cube(5, 0, 1.4, 8);
    cube(0, 8, 0.5, 8);
    if (random() > 0.5) cube(0.6, 16, 0.6, 7);
  }),
  bricks: prop(9, (kit, random) => {
    for (let i = 0; i < 5; i++) {
      const color = random.pick(TOYS);
      const y = i < 3 ? i * 4 : 0;
      const at = i < 3 ? [0, 0] : [random.between(-6, 6), i === 3 ? 7.5 : -7.5];
      kit.place(at[0], y, at[1], i < 3 ? 0 : random.between(0, 3), 1, (k) => {
        k.box(0, 0, 0, 9, 3.9, 4.6, color);
        for (const x of [-3, 0, 3]) for (const z of [-1.2, 1.2]) k.tube(x, 3.9, z, 0.8, 0.8, 0.8, color, 10);
      });
    }
  }),
  crayon: prop(12, (kit, random) => {
    const color = random.pick(TOYS);
    kit.place(0, 1.8, 0, random.between(0, 3), 1, (k) => {
      k.add(new CylinderGeometry(1.8, 1.8, 18, 14).rotateZ(Math.PI / 2), color);
      k.add(new CylinderGeometry(1.86, 1.86, 11, 14).rotateZ(Math.PI / 2), CREAM);
      k.add(new ConeGeometry(1.5, 4, 14).rotateZ(Math.PI / 2).translate(-11, 0, 0), color);
    });
  }),
  dominoes: prop(17, (kit) => {
    for (let i = 0; i < 9; i++)
      kit.box(-15 + i * 3.7, 0, Math.sin(i * 0.5) * 3, 0.9, 6.4, 3.4, i % 2 ? WHITE : 0x444450, -0.12 * i);
  }),
  books: prop(10, (kit, random) => books(kit, random, 4 + Math.floor(random() * 5))),
  robot: prop(9, (kit) => {
    kit
      .box(0, 7, 0, 10, 10, 7, STEEL)
      .box(0, 18, 0, 8, 7, 6, STEEL)
      .box(0, 10, 3.6, 6, 4, 0.4, 0x3b8fd0)
      .tube(0, 25, 0, 0.3, 0.3, 4, INK, 6)
      .ball(0, 29.6, 0, 1, 0xe0492f);
    for (const s of [-1, 1]) {
      kit
        .box(s * 2.7, 0, 0, 3.4, 7, 5, 0x3b8fd0)
        .box(s * 6.6, 8, 0, 2.6, 9, 3, 0xe0492f)
        .ball(s * 1.9, 22, 3, 1.1, 0xf4bd3a);
    }
    kit.box(0, 19.4, 3.1, 4, 0.7, 0.4, INK);
  }),
  rocket: prop(9, (kit) => {
    kit.tube(0, 5, 0, 4.6, 5, 24, WHITE).cone(0, 29, 0, 4.6, 11, 0xe0492f).tube(0, 11, 0, 5, 5, 2, 0x3b8fd0);
    kit.add(new CylinderGeometry(2, 2, 1, 16).rotateX(Math.PI / 2).translate(0, 22, 4.6), 0x9fdcf0);
    for (let i = 0; i < 3; i++) kit.place(0, 0, 0, i * 2.1, 1, (k) => k.box(6, 0, 0, 4, 12, 0.8, 0xe0492f, 0, -0.3));
  }),
  bed: prop(58, (kit) => {
    kit
      .box(0, 12, 0, 74, 8, 104, WOOD)
      .box(0, 20, 0, 70, 13, 100, WHITE)
      .box(0, 32, 14, 74, 3, 74, 0x3b8fd0)
      .box(0, 24, 51, 74, 10, 2, 0x3b8fd0);
    kit.box(0, 0, -53, 78, 58, 4, WOOD).box(0, 0, 53, 78, 24, 4, WOOD);
    for (const s of [-1, 1]) kit.ball(s * 17, 37, -36, 13, CREAM, 0.42).box(s * 37, 22, 14, 1.4, 12, 74, 0x3b8fd0);
    legs(kit, 34, 48, 12, 2.6, DARK);
  }),
  wardrobe: prop(30, (kit) => {
    kit.box(0, 0, 0, 52, 96, 24, WOOD).box(0, 6, 12.4, 0.8, 86, 0.6, DARK);
    for (const s of [-1, 1]) kit.box(s * 13, 8, 12.3, 21, 80, 0.8, 0xcf9a66).ball(s * 3, 46, 13.4, 1.4, 0xf4bd3a);
  }),
  shelf: prop(26, (kit, random) => {
    kit.box(0, 0, -5, 46, 82, 2, DARK);
    for (const s of [-1, 1]) kit.box(s * 22, 0, 0, 2, 82, 13, WOOD);
    for (let y = 0; y < 82; y += 20) {
      kit.box(0, y, 0, 46, 2, 13, WOOD);
      for (let x = -19; x < 18 && y < 80; x += 3.7)
        if (random() > 0.14)
          kit.box(x, y + 2, 0.6, 3.1, random.between(10, 16), 10, random.pick(TOYS), 0, random() > 0.85 ? 0.14 : 0);
    }
  }),
  sock: prop(9, (kit, random) => {
    const color = random.pick(TOYS);
    kit
      .add(new SphereGeometry(3.4, 12, 8).scale(1, 0.55, 2.4).translate(0, 1.8, 0), color)
      .add(new SphereGeometry(3.4, 12, 8).scale(1.9, 0.55, 1).translate(3.6, 1.8, 7), color);
    kit.add(
      new CylinderGeometry(3.5, 3.5, 2.4, 14)
        .scale(1, 1, 0.56)
        .rotateX(Math.PI / 2)
        .translate(0, 1.9, -7),
      WHITE,
    );
  }),
  yarn: prop(9, (kit) => {
    kit.ball(0, 7, 0, 7, 0xd9576a);
    for (let i = 0; i < 9; i++)
      kit.add(
        new TorusGeometry(7.05, 0.5, 6, 30)
          .rotateX(i * 0.7)
          .rotateY(i * 1.3)
          .translate(0, 7, 0),
        i % 2 ? 0xc23f54 : 0xef8fae,
      );
  }),
  trunk: prop(24, (kit) => {
    kit.box(0, 0, 0, 40, 16, 22, 0x8a5a36);
    kit.add(
      new CylinderGeometry(11, 11, 40, 20, 1, false, 0, Math.PI)
        .rotateZ(Math.PI / 2)
        .rotateX(-Math.PI / 2)
        .translate(0, 16, 0),
      0x9b6840,
    );
    for (const x of [-14, 14]) kit.box(x, 0, 0, 3, 16.4, 22.6, 0xf4bd3a);
    kit.box(0, 11, 11.4, 5, 6, 1, 0xf4bd3a);
  }),
  gramophone: prop(13, (kit) => {
    kit.box(0, 0, 0, 18, 8, 18, DARK).tube(0, 8, 0, 8, 8, 0.8, INK).tube(6, 8, -6, 0.9, 0.9, 11, 0xd9a23a, 8);
    kit.add(new CylinderGeometry(9, 1.2, 14, 22, 1, true).rotateX(0.9).translate(3, 23, 1), 0xd9a23a);
  }),
  globe: prop(11, (kit) => {
    kit.tube(0, 0, 0, 6, 7.6, 2.4, DARK).tube(0, 2, 0, 1, 1, 6, 0xd9a23a, 8).ball(0, 17, 0, 9.4, 0x3b8fd0);
    for (const [a, y, r] of [
      [0.3, 20, 3.8],
      [1.4, 15, 4.4],
      [2.9, 19, 3.4],
      [4.2, 14, 4],
      [5.4, 20, 3.6],
    ] as const)
      kit.ball(Math.cos(a) * 6.4, y, Math.sin(a) * 6.4, r, LEAF);
    kit.add(new TorusGeometry(10.6, 0.5, 6, 30, Math.PI * 1.1).rotateZ(-1.3).translate(0, 17, 0), 0xd9a23a);
  }),
  pencilCup: prop(8, (kit, random) => {
    kit.tube(0, 0, 0, 6, 6, 13, random.pick(TOYS)).tube(0, 12.6, 0, 5.4, 5.4, 0.8, INK);
    for (let i = 0; i < 6; i++)
      kit.place(Math.cos(i) * 2.6, 8, Math.sin(i) * 2.6, i, 1, (k) =>
        k.box(0, 0, 0, 1.3, 15, 1.3, random.pick(TOYS), 0, 0.13).cone(-2, 15, 0, 0.8, 2.6, CREAM, 6),
      );
  }),
  desk: prop(46, (kit) => {
    kit.box(0, 52, 0, 88, 3, 42, WOOD).box(30, 0, 0, 22, 52, 38, 0xcf9a66);
    for (let i = 0; i < 3; i++) kit.box(30, 4 + i * 16, 19.3, 19, 13, 0.8, CREAM).ball(30, 11 + i * 16, 20.4, 1, DARK);
    for (const z of [-18, 18]) kit.box(-41, 0, z, 3, 52, 3, DARK);
    kit.place(-14, 55, 0, 0.3, 1, (k) => k.box(0, 0, 0, 20, 1, 14, INK).box(0, 1, -7, 20, 13, 1, STEEL));
  }),

  // ---------- kitchen and dining room
  table: prop(46, (kit) => {
    legs(kit, 32, 22, 50, 2.4, DARK);
    kit.box(0, 50, 0, 76, 3, 54, WOOD).box(0, 53, 0, 40, 0.4, 56, 0xe0492f).box(0, 44, 28, 40, 9.4, 0.4, 0xe0492f);
    kit
      .tube(-14, 53, 6, 7, 5, 6, WHITE)
      .ball(-14, 60, 6, 4, 0xe0492f)
      .ball(-18, 60, 4, 4, 0x57a94f)
      .tube(14, 53, -4, 3, 3, 15, 0x9fdcf0);
  }),
  mug: prop(8, (kit, random) => {
    const color = random.pick(TOYS);
    kit.tube(0, 0, 0, 5.4, 4.8, 11, color).tube(0, 10.4, 0, 4.8, 4.8, 0.9, 0x5a3520);
    kit.add(new TorusGeometry(3.2, 0.9, 8, 18).translate(-6.4, 6, 0), color);
  }),
  cereal: prop(12, (kit, random) => {
    const color = random.pick([0xf4bd3a, 0xe0492f, 0x3b8fd0]);
    kit.box(0, 0, 0, 17, 27, 6, color).box(0, 17, 3.1, 14, 6, 0.4, WHITE).tube(0, 0, 0, 0, 0, 0.1, color, 3);
    kit.add(new CylinderGeometry(4.6, 4.6, 0.5, 20).rotateX(Math.PI / 2).translate(0, 9, 3.2), CREAM);
    for (let i = 0; i < 7; i++)
      kit.add(
        new TorusGeometry(1.1, 0.5, 6, 12).rotateX(1.57).translate(random.between(-9, 9), 0.5, random.between(5, 11)),
        0xe0a24c,
      );
  }),
  milk: prop(7, (kit) => {
    kit.box(0, 0, 0, 9, 17, 9, WHITE).box(0, 5, 0, 9.2, 5, 9.2, 0x3b8fd0);
    kit.add(new CylinderGeometry(0.4, 6.4, 6, 4).rotateY(Math.PI / 4).translate(0, 20, 0), 0x3b8fd0);
  }),
  apple: prop(6, (kit, random) => {
    kit.ball(0, 4.4, 0, 4.9, random.pick([0xe0302a, 0x86c04a]), 0.9).tube(0, 8, 0, 0.3, 0.4, 3, DARK, 6);
    kit.add(new SphereGeometry(1.6, 8, 6).scale(1.5, 0.3, 0.8).translate(1.9, 10.2, 0), LEAF);
  }),
  carrot: prop(9, (kit) => {
    kit.add(new ConeGeometry(2.6, 15, 12).rotateZ(Math.PI / 2).translate(-1, 2.5, 0), 0xf5801f);
    for (const a of [-0.5, 0, 0.5])
      kit.add(new ConeGeometry(0.9, 7, 6).rotateZ(-Math.PI / 2 + a).translate(9.6, 2.8 + a * 3, a * 3), LEAF);
  }),
  pan: prop(17, (kit) => {
    kit
      .tube(0, 0, 0, 11, 9.4, 3.4, INK)
      .tube(0, 3, 0, 10, 10, 0.6, 0x55555f)
      .add(new SphereGeometry(5.4, 16, 8).scale(1.2, 0.16, 1).translate(0, 3.8, 0), WHITE)
      .ball(0.6, 4.4, 0.4, 2.2, 0xf4bd3a, 0.6);
    kit.box(17, 2, 0, 14, 1.8, 2.4, DARK);
  }),
  cheese: prop(10, (kit) => {
    kit.add(new CylinderGeometry(13, 13, 8, 24, 1, false, 0, 1).translate(-5, 4, -7), 0xf4c53a);
    kit.ball(0.4, 6, -2.6, 1.8, 0xd9a01f).ball(3, 3, -3, 1.4, 0xd9a01f);
  }),
  jar: prop(7, (kit, random) => {
    kit
      .tube(0, 0, 0, 5.4, 5.4, 12, random.pick([0xb8263a, 0xe07b1f, 0x7a3f8f]))
      .tube(0, 3, 0, 5.5, 5.5, 5, CREAM)
      .tube(0, 12, 0, 5, 5, 2.6, 0xe0492f);
  }),
  fridge: prop(30, (kit) => {
    kit
      .box(0, 2, 0, 44, 112, 38, 0x9fdcd0)
      .box(0, 74, 19, 44.4, 1, 1, DARK)
      .box(-17, 82, 20, 2, 20, 2, STEEL)
      .box(-17, 40, 20, 2, 26, 2, STEEL);
    for (const [x, y, c] of [
      [2, 90, 0xe0492f],
      [10, 60, 0xf4bd3a],
      [-4, 50, 0x3b8fd0],
      [8, 98, 0x57a94f],
    ] as const)
      kit.box(x, y, 19.4, 5, 5, 1, c, 0, 0.2);
    kit.box(6, 28, 19.3, 14, 18, 0.5, WHITE, 0, -0.08);
  }),
  stove: prop(28, (kit) => {
    kit
      .box(0, 0, 0, 42, 58, 36, WHITE)
      .box(0, 10, 18.2, 32, 24, 0.8, INK)
      .box(0, 38, 19, 34, 1.6, 2, STEEL)
      .box(0, 58, -16, 42, 12, 3, WHITE);
    for (const x of [-15, -5, 5, 15])
      kit.add(new CylinderGeometry(1.8, 1.8, 1.6, 12).rotateX(Math.PI / 2).translate(x, 48, 18.8), 0xe0492f);
    kit.tube(-9, 58, 4, 8, 8, 9, 0xe0492f).tube(-9, 67, 4, 8.6, 8.6, 1, 0xe0492f).ball(-9, 69, 4, 1.2, INK);
  }),

  // ---------- bathroom and laundry
  duck: prop(9, (kit) => {
    kit
      .add(new SphereGeometry(6, 18, 12).scale(1, 0.75, 1.25).translate(0, 4.4, 0), 0xf7c824)
      .ball(0, 11, 4.4, 4, 0xf7c824);
    kit
      .add(
        new ConeGeometry(1.8, 3.4, 10)
          .rotateX(Math.PI / 2)
          .scale(1.2, 0.5, 1)
          .translate(0, 10.6, 9),
        0xf5801f,
      )
      .cone(0, 5, -7.4, 2, 5, 0xf7c824, 8);
    for (const s of [-1, 1]) kit.ball(s * 1.9, 12, 7.4, 0.6, INK);
  }),
  bathtub: prop(50, (kit) => {
    kit.add(new CylinderGeometry(24, 19, 36, 28, 1, true).scale(1.9, 1, 1).translate(0, 24, 0), WHITE).add(
      new TorusGeometry(24, 1.8, 8, 40)
        .rotateX(Math.PI / 2)
        .scale(1.9, 1, 1)
        .translate(0, 42, 0),
      WHITE,
    );
    kit.add(new CylinderGeometry(22, 22, 1, 28).scale(1.9, 1, 1).translate(0, 37, 0), 0x9fdcf0);
    for (let i = 0; i < 14; i++) kit.ball(Math.cos(i * 2.4) * 28, 40, Math.sin(i * 2.4) * 13, 3 + (i % 3) * 1.6, WHITE);
    for (const x of [-26, 26])
      for (const z of [-10, 10]) kit.ball(x, 3, z, 3.4, 0xd9a23a).tube(x, 3, z, 2.4, 1.6, 8, 0xd9a23a, 8);
    kit.tube(44, 36, 0, 1.4, 1.4, 16, STEEL, 10).box(39, 51, 0, 11, 2.4, 2.4, STEEL);
  }),
  shampoo: prop(6, (kit, random) => {
    const color = random.pick([0x57a94f, 0xef8fae, 0x3b8fd0, 0x9464c2]);
    kit
      .add(new SphereGeometry(4.6, 16, 10).scale(1, 2, 0.7).translate(0, 8.6, 0), color)
      .box(0, 6, 3, 5, 6, 0.6, WHITE)
      .tube(0, 16, 0, 2, 2, 3.6, WHITE);
  }),
  toothpaste: prop(12, (kit) => {
    kit
      .add(
        new CylinderGeometry(2.8, 3, 15, 16)
          .scale(1, 1, 0.8)
          .rotateZ(Math.PI / 2)
          .translate(0, 2.6, 0),
        WHITE,
      )
      .box(6.6, 1, 0, 3, 1.4, 6.4, 0x3b8fd0);
    kit
      .add(
        new CylinderGeometry(3.06, 3.06, 5, 16)
          .scale(1, 1, 0.8)
          .rotateZ(Math.PI / 2)
          .translate(0, 2.6, 0),
        0xe0492f,
      )
      .add(new CylinderGeometry(1.8, 1.8, 3, 12).rotateZ(Math.PI / 2).translate(-9, 2.6, 0), 0x3b8fd0);
  }),
  paperRoll: prop(7, (kit) =>
    kit.tube(0, 0, 0, 5.6, 5.6, 9.4, WHITE).tube(0, 9.2, 0, 2.2, 2.2, 0.5, DARK).box(5.3, 0, 5, 0.5, 9.4, 9, WHITE),
  ),
  soap: prop(7, (kit) => {
    kit.add(new SphereGeometry(4, 16, 10).scale(1.5, 0.6, 1).translate(0, 2.4, 0), 0xef8fae);
    for (let i = 0; i < 7; i++)
      kit.ball(Math.cos(i * 1.7) * 5, 1.4 + (i % 3) * 1.6, Math.sin(i * 1.7) * 4, 0.9 + (i % 3) * 0.5, 0xdff4fb);
  }),
  washer: prop(27, (kit) => {
    kit.box(0, 0, 0, 40, 56, 36, WHITE).box(0, 46, 18.3, 36, 7, 0.6, 0x9fdcf0);
    kit
      .add(new TorusGeometry(12, 1.8, 10, 30).translate(0, 25, 18.4), STEEL)
      .add(new CylinderGeometry(11, 11, 1, 28).rotateX(Math.PI / 2).translate(0, 25, 18.2), 0x4a7fa8);
    for (const [x, y, c] of [
      [-4, 21, 0xe0492f],
      [4, 20, 0xf4bd3a],
      [0, 27, 0xef8fae],
    ] as const)
      kit.ball(x, y, 18, 4, c, 0.8);
    for (const x of [-13, -8, 13])
      kit.add(new CylinderGeometry(1.7, 1.7, 1.4, 12).rotateX(Math.PI / 2).translate(x, 49.5, 18.8), INK);
  }),
  basket: prop(16, (kit, random) => {
    kit.tube(0, 0, 0, 14, 11, 17, 0xd2a566);
    for (const y of [3, 8, 13]) kit.ring(0, y, 0, 11.6 + y * 0.18, 0.7, 0x9c7440);
    for (let i = 0; i < 9; i++)
      kit.ball(
        random.between(-8, 8),
        random.between(17, 21),
        random.between(-8, 8),
        random.between(4, 6),
        random.pick(TOYS),
        0.6,
      );
  }),
  peg: prop(6, (kit, random) => {
    const color = random.pick(TOYS);
    for (const s of [-1, 1]) kit.box(0, 0.4, s * 1, 11, 1.8, 1.1, color, s * 0.08);
    kit.add(new TorusGeometry(0.9, 0.4, 6, 12).translate(0.6, 1.8, 0), STEEL);
  }),
  detergent: prop(9, (kit, random) => {
    kit
      .box(0, 0, 0, 12, 17, 7, random.pick([0x3b8fd0, 0xf5801f, 0x57a94f]))
      .box(0, 4, 3.6, 8, 7, 0.5, WHITE)
      .tube(-2.5, 17, 0, 2.4, 2.4, 3.4, WHITE);
  }),

  // ---------- workshop
  toolbox: prop(19, (kit) => {
    kit.box(0, 0, 0, 32, 13, 15, 0xd8302b).box(0, 13, 0, 33, 3, 16, 0xb52420).box(0, 8, 7.8, 4, 5, 1, STEEL);
    kit.add(new TorusGeometry(6, 0.9, 6, 18, Math.PI).translate(0, 16, 0), INK);
  }),
  hammer: prop(17, (kit) => {
    kit.box(2, 0.9, 0, 26, 2.2, 2.4, WOOD).box(-12, 0, 0, 4.6, 4.4, 12, STEEL).box(-12, 0.6, -8, 3, 3, 5, STEEL);
  }),
  wrench: prop(14, (kit) => {
    kit.box(0, 0.4, 0, 20, 1.4, 3, STEEL);
    for (const s of [-1, 1])
      kit.add(
        new TorusGeometry(2.8, 1.1, 6, 16, 5)
          .rotateX(Math.PI / 2)
          .rotateY(s < 0 ? 0.6 : 3.7)
          .translate(s * 12, 1.2, 0),
        STEEL,
      );
  }),
  screwdriver: prop(13, (kit, random) => {
    kit
      .add(new CylinderGeometry(1.9, 1.5, 10, 8).rotateZ(Math.PI / 2).translate(-6, 1.9, 0), random.pick(TOYS))
      .add(new CylinderGeometry(0.6, 0.6, 14, 8).rotateZ(Math.PI / 2).translate(6, 1.9, 0), STEEL);
  }),
  nuts: prop(7, (kit) => {
    for (const [x, z, y] of [
      [-3, 0, 0],
      [3, 2, 0],
      [0, 0.6, 2],
      [1, -4, 0],
    ] as const)
      kit.add(new TorusGeometry(2, 0.95, 4, 6).rotateX(Math.PI / 2).translate(x, y + 1, z), STEEL);
  }),
  paintCan: prop(10, (kit, random) => {
    const color = random.pick(TOYS);
    kit
      .tube(0, 0, 0, 7.6, 7.6, 15, STEEL)
      .tube(0, 4, 0, 7.7, 7.7, 7, WHITE)
      .tube(0, 15, 0, 7, 7, 0.5, color)
      .box(5.2, 7, 5.6, 2, 8.4, 0.5, color, 0.7)
      .tube(8, 0, 8, 4, 4, 0.2, color);
  }),
  spool: prop(11, (kit) => {
    kit.tube(0, 0, 0, 9, 9, 2, WOOD).tube(0, 2, 0, 5.4, 5.4, 11, 0xe0492f).tube(0, 13, 0, 9, 9, 2, WOOD);
  }),
  drill: prop(14, (kit) => {
    kit
      .add(new CylinderGeometry(4, 4, 16, 14).rotateZ(Math.PI / 2).translate(0, 16, 0), 0xf4bd3a)
      .box(-3, 2, 0, 5, 12, 4.6, INK)
      .box(-3, 0, 0, 10, 4, 7, 0xf4bd3a);
    kit
      .add(new CylinderGeometry(1.4, 2.6, 5, 10).rotateZ(-Math.PI / 2).translate(10, 16, 0), INK)
      .add(new CylinderGeometry(0.5, 0.5, 9, 6).rotateZ(Math.PI / 2).translate(16, 16, 0), STEEL);
  }),
  workbench: prop(48, (kit) => {
    legs(kit, 40, 16, 48, 3, DARK);
    kit
      .box(0, 48, 0, 92, 4, 42, WOOD)
      .box(0, 14, 0, 84, 2, 34, WOOD)
      .box(30, 52, 14, 14, 9, 10, 0x3b8fd0)
      .box(-24, 52, -8, 24, 10, 12, 0xd8302b);
  }),
  tyre: prop(16, (kit) => {
    kit
      .add(new TorusGeometry(10.6, 4.4, 12, 30).rotateX(Math.PI / 2).translate(0, 4.4, 0), INK)
      .tube(0, 1, 0, 7, 7, 6, STEEL)
      .ring(0, 12.6, 0, 10.6, 4.2, 0x3a3a42);
  }),
  cone: prop(6, (kit) =>
    kit.box(0, 0, 0, 9, 0.9, 9, 0xf5641e).cone(0, 0.9, 0, 3.6, 12, 0xf5641e).tube(0, 4.6, 0, 1.9, 2.6, 2.4, WHITE),
  ),

  // ---------- Christmas
  christmasTree: prop(32, (kit) => {
    kit.tube(0, 0, 0, 10, 8, 14, 0xc0302a).tube(0, 12, 0, 3.6, 4, 12, DARK);
    for (let i = 0; i < 6; i++) kit.cone(0, 20 + i * 14, 0, 33 - i * 5, 26, i % 2 ? 0x2f7d45 : 0x3a9152, 22);
    for (let i = 0; i < 46; i++) {
      const f = i / 46;
      const r = 31 * (1 - f) + 2;
      kit.ball(
        Math.cos(i * 2.4) * r,
        24 + f * 84,
        Math.sin(i * 2.4) * r,
        2,
        [0xe0302a, 0xf4bd3a, 0x3b8fd0, 0xef8fae][i % 4],
      );
    }
    for (let i = 0; i < 5; i++)
      kit.place(0, 118, 0, 0, 1, (k) =>
        k.add(new ConeGeometry(2.4, 9, 4).translate(0, 4.6, 0).rotateZ((i * Math.PI * 2) / 5), 0xf7d23a),
      );
  }),
  gift: prop(10, (kit, random) => {
    const [a, b] = random.pick([
      [0xe0302a, 0xf7d23a],
      [0x2f7d45, 0xe0302a],
      [0x3b8fd0, WHITE],
      [0xf7d23a, 0x9464c2],
      [WHITE, 0xe0302a],
    ] as const);
    const h = random.between(8, 15);
    const w = random.between(10, 14);
    kit
      .box(0, 0, 0, w, h, w, a)
      .box(0, 0, 0, w + 0.3, h + 0.2, 2.2, b)
      .box(0, 0, 0, 2.2, h + 0.2, w + 0.3, b);
    for (const s of [-1, 1])
      kit.add(
        new TorusGeometry(2, 0.7, 6, 14)
          .scale(1.3, 1, 1)
          .rotateZ(s * 0.6)
          .translate(s * 2.2, h + 1.8, 0),
        b,
      );
  }),
  candyCane: prop(5, (kit) => {
    for (let i = 0; i < 12; i++) kit.tube(0, i * 1.7, 0, 1.1, 1.1, 1.7, i % 2 ? WHITE : 0xe0302a, 12);
    for (let i = 0; i < 8; i++)
      kit.ball(
        3.4 - Math.cos((i / 7) * Math.PI) * 3.4,
        20.4 + Math.sin((i / 7) * Math.PI) * 3.4,
        0,
        1.15,
        i % 2 ? 0xe0302a : WHITE,
      );
  }),
  nutcracker: prop(7, (kit) => {
    for (const s of [-1, 1])
      kit
        .box(s * 1.8, 0, 0, 2.6, 10, 3, 0x1c3f8f)
        .box(s * 4.6, 11, 0, 2, 9, 2.6, 0xd8302b)
        .ball(s * 1.3, 25, 2.7, 0.5, INK);
    kit
      .box(0, 10, 0, 7.4, 11, 5, 0xd8302b)
      .box(0, 21, 0, 5.6, 6.4, 5, 0xf2c39b)
      .box(0, 21, 2.7, 4, 2.4, 0.6, WHITE)
      .tube(0, 27, 0, 3.4, 3.2, 7, INK)
      .box(0, 14, 2.6, 7.6, 1, 0.5, 0xf4bd3a);
  }),
  gingerbread: prop(16, (kit) => {
    kit.box(0, 0, 0, 20, 13, 16, 0xb5713c);
    for (const s of [-1, 1])
      kit.place(0, 0, 0, 0, 1, (k) => k.box(s * 6.4, 15.4, 0, 16, 1.8, 20, 0xc98448, 0, -s * 0.72));
    kit
      .box(0, 0, 8.2, 5, 8, 0.6, WHITE)
      .box(-6.4, 5, 8.2, 3.6, 3.6, 0.6, 0xf7d23a)
      .box(6.4, 5, 8.2, 3.6, 3.6, 0.6, 0xf7d23a);
    for (let i = 0; i < 7; i++)
      for (const s of [-1, 1]) kit.ball(s * (2 + i * 1.8), 22.2 - i * 1.55, 10, 1, i % 2 ? 0xe0302a : WHITE);
  }),
  snowman: prop(11, (kit) => {
    kit
      .ball(0, 7, 0, 7.6, WHITE)
      .ball(0, 17, 0, 5.4, WHITE)
      .ball(0, 25, 0, 4, WHITE)
      .tube(0, 28, 0, 4.6, 4.6, 0.8, INK)
      .tube(0, 28.8, 0, 3, 3, 5, INK)
      .ring(0, 21.6, 0, 3.8, 1, 0xe0302a);
    kit.add(new ConeGeometry(0.8, 4.4, 8).rotateX(Math.PI / 2).translate(0, 25, 5.6), 0xf5801f);
    for (const s of [-1, 1]) kit.ball(s * 1.4, 26.2, 3.6, 0.5, INK);
  }),
  fireplace: prop(38, (kit) => {
    kit
      .box(0, 0, 0, 66, 56, 16, 0xb5553c)
      .box(0, 56, 1, 74, 4, 22, WOOD)
      .box(0, 4, 8.2, 38, 34, 0.8, INK)
      .box(0, 0, 12, 50, 4, 12, STEEL);
    for (let y = 4; y < 54; y += 7)
      for (let x = -30; x <= 30; x += 10)
        if (Math.abs(x) > 18 || y > 38) kit.box(x + (y % 2) * 4 - 2, y, 8.2, 8, 5, 0.8, 0xc76a4e);
    for (const [x, h, c] of [
      [-7, 17, 0xe0492f],
      [0, 24, 0xf5801f],
      [7, 15, 0xf4bd3a],
    ] as const)
      kit.cone(x, 6, 10, 5, h, c, 8);
    for (const x of [-22, -8, 8, 22])
      kit
        .box(x, 40, 12.4, 6, 14, 2, 0xd8302b)
        .box(x + 2, 38, 12.4, 9, 5, 2, 0xd8302b)
        .box(x, 52, 12.4, 7, 4, 2.4, WHITE);
  }),
} satisfies Record<string, Prop>;
export type PropId = keyof typeof props;
