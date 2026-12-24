import {
  CanvasTexture,
  Color,
  ConeGeometry,
  Euler,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  type Scene,
  SRGBColorSpace,
  Vector3,
} from 'three';
import type { Sky } from '../../engine/stage';
import { Kit, light } from '../../engine/kit';
import { random, TAU, type Random } from '../../engine/math';
import { props, type Prop, type PropId } from './props';
import { HALF, type Track } from './track';

export const WORLD = 344;
const EDGE = 168;
const PIXELS = 2048;

type Painter = (c: CanvasRenderingContext2D, random: Random) => void;

interface Place {
  sky: Sky;
  walls: { kind: 'room' | 'fence' | 'house'; color: number; trim: number };
  floor: Painter;
  /** Largest first: each looks for free floor between the bends. */
  big: readonly PropId[];
  small: readonly PropId[];
  /** Colours of the blocks under the bridges. */
  blocks: readonly number[];
  grass?: readonly number[];
}

// ---------- floors, painted from above; coordinates in world units
const rect = (c: CanvasRenderingContext2D, color: string, x: number, z: number, w: number, d: number) => {
  c.fillStyle = color;
  c.fillRect(x, z, w, d);
};
const disc = (c: CanvasRenderingContext2D, color: string, x: number, z: number, rx: number, rz = rx) => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, z, rx, rz, 0, 0, TAU);
  c.fill();
};
const M = WORLD / 2;

const boards =
  (light: string, dark: string, line: string, width = 11): Painter =>
  (c, r) => {
    for (let x = -M; x < M; x += width) {
      rect(c, r() > 0.5 ? light : dark, x, -M, width, WORLD);
      rect(c, line, x, -M, 0.4, WORLD);
      for (let z = -M - r() * 60; z < M; z += 60) rect(c, line, x, z, width, 0.4);
    }
  };
const tiles =
  (a: string, b: string, line: string, size: number): Painter =>
  (c) => {
    rect(c, line, -M, -M, WORLD, WORLD);
    for (let i = 0; i * size < WORLD; i++)
      for (let j = 0; j * size < WORLD; j++)
        rect(c, (i + j) % 2 ? a : b, -M + i * size + 0.3, -M + j * size + 0.3, size - 0.6, size - 0.6);
  };
const spots =
  (base: string, a: string, b: string, count = 900): Painter =>
  (c, r) => {
    rect(c, base, -M, -M, WORLD, WORLD);
    for (let i = 0; i < count; i++) disc(c, i % 2 ? a : b, r.between(-M, M), r.between(-M, M), r.between(1, 4.6));
  };
const rug = (c: CanvasRenderingContext2D, x: number, z: number, r: number, colors: readonly string[], flat = 0.75) =>
  colors.forEach((color, i) => disc(c, color, x, z, r * (1 - i / colors.length), r * flat * (1 - i / colors.length)));
const both =
  (...painters: Painter[]): Painter =>
  (c, r) =>
    painters.forEach((paint) => paint(c, r));

const DAY: Sky = { top: 0x5fb4e6, low: 0xd9f0f5, cloud: 0xffffff };
const WARM: Sky = { top: 0xf6cf8f, low: 0xfff0cf, cloud: 0xfff9e8 };
const LAWN = [0x5fae4b, 0x7cc25c, 0x4a9646];

const PLACES = {
  garden: {
    sky: DAY,
    walls: { kind: 'house', color: 0xf6ecd2, trim: 0x3b8fd0 },
    floor: both(boards('#e6bd8a', '#d9a970', '#8a5f3a'), (c, r) => {
      rug(c, 20, -62, 44, ['#d9576a', '#f6ecd2', '#4a9bc9', '#f4bd3a', '#d9576a']);
      rect(c, '#a9d37c', -M, 0, WORLD, M);
      for (let i = 0; i < 700; i++)
        disc(c, i % 2 ? '#9bc96e' : '#b7dd8b', r.between(-M, M), r.between(6, M), r.between(1, 4.4));
      for (let x = -M; x < M; x += 17) (rect(c, '#8d8371', x, 0, 17, 17), rect(c, '#e4d9c2', x + 0.5, 0.5, 16, 16));
    }),
    big: ['sofa', 'tree', 'chair', 'floorLamp', 'wateringCan', 'hose', 'ball', 'pot', 'pot', 'gnome'],
    small: ['bear', 'blocks', 'mushroom', 'daisy', 'daisy', 'crayon', 'snail', 'daisy', 'dominoes', 'daisy'],
    blocks: [0xe0492f, 0x3b8fd0, 0xf4bd3a, 0x57a94f],
    grass: LAWN,
  },
  kitchen: {
    sky: WARM,
    walls: { kind: 'room', color: 0xbfe3d3, trim: 0xffffff },
    floor: tiles('#f6efe0', '#e0674c', '#b9a78c', 21.5),
    big: ['table', 'fridge', 'stove', 'chair', 'chair', 'pan', 'chair'],
    small: ['mug', 'cereal', 'milk', 'apple', 'cheese', 'carrot', 'jar', 'soda', 'apple', 'mug'],
    blocks: [0xb8263a, 0xe07b1f, 0xf6ecd2, 0x57a94f],
  },
  pool: {
    sky: { top: 0x3ea7e8, low: 0xc8f0f6, cloud: 0xffffff },
    walls: { kind: 'fence', color: 0xffffff, trim: 0x6bb8d8 },
    floor: both(tiles('#f0e4cb', '#e8d8b8', '#cbb78f', 24.6), (c, r) => {
      for (const [x, z, w, d] of [
        [-60, -84, 36, 26],
        [64, -40, 44, 62],
        [40, 72, 46, 30],
        [-112, 20, 16, 40],
      ] as const) {
        disc(c, '#ffffff', x, z, w + 3, d + 3);
        disc(c, '#4cc3e0', x, z, w, d);
        for (let i = 0; i < 26; i++)
          disc(
            c,
            i % 2 ? '#7fdcee' : '#36aed2',
            x + r.between(-0.65, 0.65) * w,
            z + r.between(-0.65, 0.65) * d,
            r.between(3, 8),
            1,
          );
      }
    }),
    big: ['parasol', 'lounger', 'parasol', 'lounger', 'duckRing', 'icebox', 'ball'],
    small: ['duckRing', 'flipflop', 'soda', 'ball', 'flipflop', 'pot', 'bucket', 'soda'],
    blocks: [0x3b8fd0, 0xffffff, 0xf4bd3a],
  },
  bedroom: {
    sky: { top: 0x8f9ff0, low: 0xf4dff2, cloud: 0xffffff },
    walls: { kind: 'room', color: 0xb9cdf2, trim: 0xffffff },
    floor: both(boards('#efcf9f', '#e4bd86', '#a87c4c', 14), (c) => {
      rug(c, 40, 30, 62, ['#9464c2', '#f6ecd2', '#ef8fae', '#f6ecd2', '#9464c2'], 0.9);
      rug(c, -90, -70, 36, ['#3b8fd0', '#9fdcf0', '#3b8fd0'], 1);
    }),
    big: ['bed', 'wardrobe', 'shelf', 'chair', 'rocket', 'robot', 'floorLamp'],
    small: ['bear', 'blocks', 'bricks', 'crayon', 'sock', 'ball', 'dominoes', 'robot', 'books', 'bricks'],
    blocks: [0xe0492f, 0x3b8fd0, 0xf4bd3a, 0x57a94f, 0x9464c2],
  },
  workshop: {
    sky: { top: 0xb8c0c4, low: 0xefe6d2, cloud: 0xfdf8ec },
    walls: { kind: 'room', color: 0xc9b79a, trim: 0x8a5f3a },
    floor: both(spots('#b9bdbb', '#adb2b1', '#c6c9c6', 700), (c, r) => {
      for (let i = 0; i < 8; i++)
        disc(c, '#7d8283', r.between(-140, 140), r.between(-140, 140), r.between(5, 13), r.between(4, 9));
      for (let z = -M; z < M; z += 86) rect(c, '#8f9594', -M, z, WORLD, 0.7);
      for (let i = -9; i < 9; i++) rect(c, '#e8b92f', i * 19, 146, 11, 5);
    }),
    big: ['workbench', 'toolbox', 'tyre', 'drill', 'tyre', 'shelf', 'paintCan', 'spool'],
    small: ['hammer', 'wrench', 'screwdriver', 'nuts', 'cone', 'paintCan', 'cone', 'spool', 'nuts'],
    blocks: [0xb9814f, 0xd2a566, 0x8a5f3a],
  },
  bathroom: {
    sky: { top: 0x9fdcf0, low: 0xf2fbfb, cloud: 0xffffff },
    walls: { kind: 'room', color: 0x9adbe0, trim: 0xffffff },
    floor: both(tiles('#ffffff', '#a9dbe6', '#78b4c4', 17.2), (c) => {
      rug(c, 70, 104, 34, ['#ef8fae', '#ffffff', '#ef8fae'], 0.6);
      for (const [x, z, r] of [
        [-20, -40, 17],
        [90, -30, 12],
        [-100, 80, 14],
      ] as const)
        (disc(c, '#5fc4df', x, z, r, r * 0.7), disc(c, '#8fdff0', x - 2, z - 2, r * 0.6, r * 0.4));
    }),
    big: ['bathtub', 'basket', 'washer', 'duck', 'duckRing', 'basket'],
    small: ['duck', 'shampoo', 'toothpaste', 'paperRoll', 'soap', 'shampoo', 'flipflop', 'duck'],
    blocks: [0xffffff, 0xef8fae, 0x3b8fd0],
  },
  christmas: {
    sky: { top: 0x27356e, low: 0xf0b98a, cloud: 0xfbe3c4 },
    walls: { kind: 'room', color: 0xd9574a, trim: 0xf6ecd2 },
    floor: both(boards('#c98d57', '#ba7c48', '#7c4c28'), (c) => {
      rug(c, 0, 40, 66, ['#2f7d45', '#f6ecd2', '#c0302a', '#f4bd3a', '#c0302a'], 0.8);
      rug(c, 20, -70, 40, ['#c0302a', '#f6ecd2', '#2f7d45']);
    }),
    big: ['christmasTree', 'fireplace', 'sofa', 'gingerbread', 'snowman', 'chair'],
    small: ['gift', 'candyCane', 'nutcracker', 'gift', 'bear', 'gift', 'candyCane', 'mug', 'gift', 'snowman'],
    blocks: [0xc0302a, 0x2f7d45, 0xf4bd3a, 0xffffff],
  },
  attic: {
    sky: { top: 0x7a6aa8, low: 0xf6c98f, cloud: 0xfbe6c0 },
    walls: { kind: 'room', color: 0xa9795a, trim: 0x6d4a31 },
    floor: both(boards('#b98a5e', '#a87a50', '#5f3f26', 19), (c) => {
      rug(c, -50, 30, 44, ['#7a3f8f', '#d9a23a', '#7a3f8f', '#d9a23a'], 0.7);
      c.fillStyle = '#ffe9a855';
      c.beginPath();
      c.moveTo(20, -M);
      c.lineTo(80, -M);
      c.lineTo(150, 60);
      c.lineTo(40, 60);
      c.fill();
    }),
    big: ['trunk', 'gramophone', 'shelf', 'trunk', 'chair', 'globe', 'floorLamp'],
    small: ['books', 'yarn', 'bear', 'globe', 'robot', 'trunk', 'yarn', 'nutcracker', 'books'],
    blocks: [0x8a5a36, 0xb98a5e, 0x7a3f8f, 0xd9a23a],
  },
  study: {
    sky: { top: 0x86b8c8, low: 0xf9ecce, cloud: 0xffffff },
    walls: { kind: 'room', color: 0x5f8f7a, trim: 0xd2a566 },
    floor: both(spots('#c8553d', '#bd4c36', '#d2624a', 1100), (c) => {
      for (const i of [0, 1, 2]) {
        c.strokeStyle = i % 2 ? '#c8553d' : '#f4d58a';
        c.lineWidth = 3;
        c.strokeRect(-150 + i * 7, -150 + i * 7, 300 - i * 14, 300 - i * 14);
      }
      rug(c, 0, 0, 40, ['#f4d58a', '#3f6f7a', '#f4d58a', '#3f6f7a'], 1);
    }),
    big: ['desk', 'shelf', 'shelf', 'globe', 'chair', 'floorLamp'],
    small: ['books', 'pencilCup', 'crayon', 'books', 'mug', 'crayon', 'globe', 'books', 'bricks'],
    blocks: [0xe0492f, 0x3b8fd0, 0xf4bd3a, 0xf6ecd2],
  },
  laundry: {
    sky: { top: 0xa9b8f0, low: 0xf6f2ff, cloud: 0xffffff },
    walls: { kind: 'room', color: 0xf4e08a, trim: 0xffffff },
    floor: both(tiles('#dcd3f0', '#f8f4ff', '#a99fc4', 28.6), (c) => {
      for (const [x, z, r] of [
        [30, -40, 16],
        [-90, 80, 12],
        [100, 20, 14],
      ] as const)
        disc(c, '#cdeaf6', x, z, r, r * 0.7);
    }),
    big: ['washer', 'washer', 'basket', 'basket', 'shelf', 'basket'],
    small: ['sock', 'peg', 'detergent', 'sock', 'peg', 'soap', 'sock', 'detergent', 'yarn'],
    blocks: [0x3b8fd0, 0xf5801f, 0xffffff],
  },
  beach: {
    sky: { top: 0x35a8d8, low: 0xffe9c0, cloud: 0xffffff },
    walls: { kind: 'fence', color: 0xb9814f, trim: 0xe0492f },
    floor: both(spots('#f2d596', '#ebca84', '#f8e0a9', 1400), (c, r) => {
      disc(c, '#fff6df', 0, -8, 47, 40);
      disc(c, '#58c4d8', 0, -8, 43, 36);
      for (let i = 0; i < 34; i++)
        disc(c, i % 2 ? '#8fe0ea' : '#3fb0c8', r.between(-28, 28), r.between(-30, 14), r.between(3, 8), 0.8);
    }),
    big: ['sandcastle', 'parasol', 'sandcastle', 'lounger', 'icebox', 'sandcastle', 'ball'],
    small: ['bucket', 'spade', 'starfish', 'shell', 'flipflop', 'soda', 'starfish', 'shell', 'bucket'],
    blocks: [0xe6c17e, 0xf0cf90],
  },
  terrace: {
    sky: { top: 0xf08a5a, low: 0xffe0a0, cloud: 0xfff0d0 },
    walls: { kind: 'fence', color: 0xc9704a, trim: 0x8a4a30 },
    floor: tiles('#d98a5f', '#cf7c50', '#a55c38', 21.5),
    big: ['grill', 'table', 'parasol', 'chair', 'pot', 'icebox', 'pot'],
    small: ['soda', 'pot', 'carrot', 'soda', 'jar', 'apple', 'cone', 'snail'],
    blocks: [0xcc6b43, 0xb9814f, 0xf4bd3a],
  },
} satisfies Record<string, Place>;
export type PlaceId = keyof typeof PLACES;

/** Builds the surroundings of a track. The same circuit always gets the same room. */
export function buildPlace(scene: Scene, id: PlaceId, track: Track, seed: number): Sky {
  const place: Place = PLACES[id];
  const rnd = random(seed * 977 + 13);
  const kit = new Kit();

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PIXELS;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('This browser has no 2D canvas');
  c.scale(PIXELS / WORLD, PIXELS / WORLD);
  c.translate(M, M);
  place.floor(c, rnd);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 16;
  const floor = new Mesh(new PlaneGeometry(WORLD, WORLD).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map }));
  floor.receiveShadow = true;
  scene.add(floor);

  walls(kit, place, track, rnd);

  // furniture first, then a crowd of small things
  const taken: { x: number; z: number; r: number }[] = [];
  const free = (x: number, z: number, r: number) =>
    Math.abs(x) + r < EDGE - 5 &&
    Math.abs(z) + r < EDGE - 5 &&
    (place.walls.kind !== 'house' || Math.abs(z) > r + 5) &&
    taken.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r) &&
    track.room(x, z) > r;
  const tryToPlace = (prop: Prop, scales: readonly number[], tries: number) => {
    for (const scale of scales) {
      const r = prop.radius * scale;
      for (let i = 0; i < tries; i++) {
        const x = rnd.between(-EDGE, EDGE);
        const z = rnd.between(-EDGE, EDGE);
        if (!free(x, z, r)) continue;
        taken.push({ x, z, r });
        kit.place(
          x,
          0,
          z,
          rnd.between(-0.6, 0.6) + (x > 60 ? -1.2 : x < -60 ? 1.2 : z > 60 ? Math.PI : 0),
          scale,
          (k) => prop.make(k, rnd),
        );
        return;
      }
    }
  };
  for (const name of place.big) tryToPlace(props[name], [1, 0.85, 0.7, 0.55, 0.42], 90);
  for (let i = 0; i < 46; i++) tryToPlace(props[place.small[i % place.small.length]], [1.15, 0.8], 14);

  supports(kit, track, place.blocks);
  scene.add(kit.build());
  if (place.grass) grass(scene, track, rnd, place.grass, place.walls.kind === 'house' ? 20 : -EDGE);
  light(scene, 235);
  return place.sky;
}

function walls(kit: Kit, { walls: { kind, color, trim } }: Place, track: Track, rnd: Random) {
  const sides = [0, 1, 2, 3].map((i) => (i * Math.PI) / 2);
  const fence = (k: Kit, z: number, from: number, to: number) => {
    for (let x = from; x <= to; x += 10.4) k.box(x, 0, z, 9.2, 38 + rnd() * 5, 2, color);
    for (const y of [9, 29]) k.box((from + to) / 2, y, z - 1.4, to - from + 10, 4, 1.4, trim);
  };
  if (kind === 'fence') {
    for (const turn of sides) kit.place(0, 0, 0, turn, 1, (k) => fence(k, -EDGE - 2, -EDGE + 2, EDGE - 2));
    return;
  }
  const room = (k: Kit, i: number) => {
    k.box(0, 0, -EDGE - 3, EDGE * 2 + 8, 104, 4, color).box(0, 0, -EDGE - 0.6, EDGE * 2, 7, 1.4, trim);
    const at = [-104, -34, 40, 108][i];
    k.box(at, 38, -EDGE - 1, 54, 50, 2, trim);
    for (const s of [-1, 1]) for (const y of [41, 64]) k.box(at + s * 12.5, y, -EDGE, 22, 20, 1, 0xbfe8f5);
    k.box(at, 35, -EDGE + 2, 62, 3, 7, trim);
    for (let n = 0; n < 3; n++) {
      const x = at + 62 + n * 44 > 140 ? at - 62 - n * 44 : at + 62 + n * 44;
      if (Math.abs(x) > 142) continue;
      k.box(x, 48 + n * 5, -EDGE - 0.6, 30, 24, 1.6, 0x6d4a31).box(
        x,
        51 + n * 5,
        -EDGE,
        24,
        18,
        1.4,
        rnd.pick([0xe0492f, 0x3b8fd0, 0xf4bd3a, 0x57a94f, 0xef8fae]),
      );
      k.ball(x - 4, 58 + n * 5, -EDGE + 0.8, 4, 0xfff6df, 0.9);
    }
  };
  if (kind === 'room') {
    sides.forEach((turn, i) => kit.place(0, 0, 0, turn, 1, (k) => room(k, i)));
    return;
  }
  // half room, half garden: the wall between them opens wherever the track goes through
  kit.place(0, 0, 0, 0, 1, (k) => room(k, 0));
  for (const s of [-1, 1]) {
    kit.box(s * (EDGE + 3), 0, -EDGE / 2, 4, 104, EDGE, color).box(s * (EDGE + 0.6), 0, -EDGE / 2, 1.4, 7, EDGE, trim);
    kit.place(0, 0, 0, (-s * Math.PI) / 2, 1, (k) => fence(k, -EDGE - 2, s > 0 ? 6 : -EDGE + 2, s > 0 ? EDGE - 2 : -6));
  }
  kit.place(0, 0, 0, Math.PI, 1, (k) => fence(k, -EDGE - 2, -EDGE + 2, EDGE - 2));
  const doors = track.samples
    .filter((s) => Math.abs(s.p.z) < 5)
    .map((s) => s.p.x)
    .sort((a, b) => a - b)
    .reduce<[number, number][]>((list, x) => {
      const last = list.at(-1);
      if (last && x - 19 < last[1] + 8) last[1] = x + 19;
      else list.push([x - 19, x + 19]);
      return list;
    }, []);
  let from = -EDGE;
  for (const [a, b] of [...doors, [EDGE, EDGE] as const]) {
    if (a > from) {
      kit.box((from + a) / 2, 0, 0, a - from, 104, 4, color);
      if (a - from > 60) {
        const x = (from + a) / 2;
        kit
          .box(x, 36, 0, 50, 44, 5, trim)
          .box(x - 12, 39, 0, 21, 38, 6, 0xbfe8f5)
          .box(x + 12, 39, 0, 21, 38, 6, 0xbfe8f5)
          .box(x, 33, 0, 58, 3, 11, 0xffffff);
      }
    }
    if (b > a) {
      kit.box((a + b) / 2, 60, 0, b - a, 44, 4, color).box((a + b) / 2, 57, 0, b - a + 3, 3, 6, trim);
      kit.box(a, 0, 0, 3, 58, 6, trim).box(b, 0, 0, 3, 58, 6, trim);
    }
    from = b;
  }
}

/** Towers of toy blocks hold the track up wherever nothing passes below. */
function supports(kit: Kit, track: Track, colors: readonly number[]) {
  let last = -99;
  track.samples.forEach((s, i) => {
    const d = i * track.step;
    if (s.loop || s.p.y < 2.6 || d - last < 17) return;
    const blocked = track.samples.some((o) => o.p.y < s.p.y - 3 && Math.hypot(o.p.x - s.p.x, o.p.z - s.p.z) < HALF + 6);
    if (blocked) return;
    last = d;
    const turn = Math.atan2(s.r.x, s.r.z) + Math.PI / 2;
    const top = s.p.y - Math.abs(s.r.y) * 4 - 0.6;
    for (let y = 0, n = 0; y < top - 0.05; n++) {
      const h = Math.min(3.6, top - y);
      kit.box(s.p.x, y, s.p.z, 8, h, 4, colors[(n + i) % colors.length], turn);
      y += h;
    }
  });
}

function grass(scene: Scene, track: Track, rnd: Random, colors: readonly number[], from: number) {
  const spots: [number, number][] = [];
  for (let i = 0; i < 7000 && spots.length < 2300; i++) {
    const x = rnd.between(-EDGE, EDGE);
    const z = rnd.between(from, EDGE);
    if (track.room(x, z) > 0.2) spots.push([x, z]);
  }
  const blades = new InstancedMesh(
    new ConeGeometry(0.42, 1, 4).translate(0, 0.5, 0),
    new MeshLambertMaterial(),
    spots.length,
  );
  const matrix = new Matrix4();
  spots.forEach(([x, z], i) => {
    const lean = new Quaternion().setFromEuler(new Euler(rnd.between(-0.3, 0.3), rnd() * 3, rnd.between(-0.3, 0.3)));
    blades.setMatrixAt(i, matrix.compose(new Vector3(x, 0, z), lean, new Vector3(1, 1.4 + rnd() * rnd() * 5, 1)));
    blades.setColorAt(i, new Color(rnd.pick(colors)));
  });
  blades.frustumCulled = false;
  scene.add(blades);
}
