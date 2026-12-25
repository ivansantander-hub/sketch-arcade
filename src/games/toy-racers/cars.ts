import {
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  type Mesh,
  Shape,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { Kit, LOUD } from '../../engine/kit';

/**
 * Twenty-five die-cast cars of our own design. Each body is a side view cut out like a cookie and
 * thickened; the upper part is squeezed so the cabin leans inwards. The front is at -z.
 */
type Outline = readonly (readonly [z: number, y: number])[];

const CHROME = 0xdfe6ee;
const GLASS = 0x2b4a66;
const DARK = 0x26262c;
const GOLD = 0xf2b632;
const WHITE = 0xfff6e6;

function plate(kit: Kit, outline: Outline, width: number, color: number, { round = 0.14, squeeze = 0, from = 1 } = {}) {
  const shape = new Shape();
  // smooth corners: go from middle to middle of each side, bending at the corner
  const mid = (i: number) => {
    const a = outline[i % outline.length];
    const b = outline[(i + 1) % outline.length];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  };
  shape.moveTo(...mid(0));
  for (let i = 1; i <= outline.length; i++) shape.quadraticCurveTo(...outline[i % outline.length], ...mid(i));
  const body = new ExtrudeGeometry(shape, {
    depth: width - round * 2,
    bevelThickness: round,
    bevelSize: round,
    bevelOffset: -round,
    bevelSegments: 2,
    curveSegments: 5,
  });
  body.translate(0, 0, -width / 2 + round).rotateY(-Math.PI / 2);
  const position = body.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const over = Math.max(0, position.getY(i) - from);
    position.setX(i, position.getX(i) * (1 - squeeze * over));
  }
  body.computeVertexNormals();
  kit.add(body, color);
}

/** A flat sticker on both sides or on the roof and bonnet. */
const stripe = (kit: Kit, x: number, y: number, z: number, w: number, l: number, color: number, tilt = 0) =>
  kit.add(
    new ExtrudeGeometry(
      new Shape()
        .moveTo(-w / 2, -l / 2)
        .lineTo(w / 2, -l / 2)
        .lineTo(w / 2, l / 2)
        .lineTo(-w / 2, l / 2),
      { depth: 0.03, bevelEnabled: false },
    )
      .rotateX(-Math.PI / 2 - tilt)
      .translate(x, y, z),
    color,
  );

function flames(kit: Kit, side: number, y: number, z: number, size: number) {
  for (const [color, k] of [
    [GOLD, 1],
    [0xf5641e, 0.62],
  ] as const) {
    const s = new Shape();
    s.moveTo(0, -0.24 * k).lineTo(0, 0.26 * k);
    s.quadraticCurveTo(0.7 * k, 0.34 * k, 1.5 * k, 0.24 * k).quadraticCurveTo(0.95 * k, 0.2 * k, 0.8 * k, 0.08 * k);
    s.quadraticCurveTo(1.4 * k, 0.1 * k, 1.95 * k, 0).quadraticCurveTo(1.2 * k, -0.04 * k, 0.8 * k, -0.1 * k);
    s.quadraticCurveTo(1.1 * k, -0.18 * k, 1.35 * k, -0.24 * k);
    kit.add(
      new ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false })
        .scale(size, size, 1)
        .rotateY(-Math.PI / 2)
        .translate(side, y, z),
      color,
    );
  }
}

function engine(kit: Kit, y: number, z: number, pipes = true) {
  kit.box(0, y, z, 0.72, 0.34, 0.95, CHROME).box(0, y + 0.34, z, 0.5, 0.22, 0.7, 0x9aa4b0);
  kit.box(0, y + 0.56, z - 0.05, 0.62, 0.16, 0.5, 0xd8442b);
  for (const s of [-1, 1]) {
    if (!pipes) continue;
    for (let i = 0; i < 4; i++) {
      kit.add(
        new CylinderGeometry(0.075, 0.075, 0.6, 8).rotateZ(s * 1.05).translate(s * 0.55, y + 0.2, z - 0.36 + i * 0.24),
        CHROME,
      );
    }
  }
}
const lamps = (kit: Kit, y: number, front: number, back: number, x = 0.66) => {
  for (const s of [-1, 1]) {
    kit.add(new CylinderGeometry(0.17, 0.17, 0.1, 12).rotateX(Math.PI / 2).translate(s * x, y, front), 0xfff3b0);
    kit.box(s * x, y - 0.08, back, 0.36, 0.17, 0.08, 0xe0261c);
  }
};
const bumper = (kit: Kit, y: number, z: number, w = 1.9) => kit.box(0, y, z, w, 0.17, 0.2, CHROME);
const exhausts = (kit: Kit, y: number, z: number, x = 0.55) => {
  for (const s of [-1, 1])
    kit.add(new CylinderGeometry(0.11, 0.11, 0.42, 10).rotateX(Math.PI / 2).translate(s * x, y, z), CHROME);
};

function plate2(kit: Kit, x: number, outline: Outline, width: number, color: number) {
  kit.place(x, 0, 0, 0, 1, (part) => plate(part, outline, width, color, { round: 0.1 }));
}

/** Four doors and a boot: the base of the cab and the patrol car. */
function sedan(kit: Kit, paint: number, top: number) {
  plate(
    kit,
    [
      [-2.4, 0.36],
      [-2.44, 0.92],
      [-0.9, 1.08],
      [2.2, 1.12],
      [2.46, 0.96],
      [2.42, 0.36],
    ],
    1.98,
    paint,
  );
  plate(
    kit,
    [
      [-1, 1],
      [-0.34, 1.62],
      [1, 1.64],
      [1.6, 1],
    ],
    1.68,
    GLASS,
    { squeeze: 0.24 },
  );
  plate(
    kit,
    [
      [-0.5, 1.52],
      [-0.3, 1.72],
      [1, 1.74],
      [1.3, 1.52],
    ],
    1.68,
    top,
    { squeeze: 0.24, round: 0.06 },
  );
  for (const s of [-1, 1]) kit.box(s * 0.78, 1.04, 0.3, 0.1, 0.56, 0.12, top);
  kit.box(0, 0.52, -2.42, 1.1, 0.3, 0.1, CHROME);
  lamps(kit, 0.74, -2.44, 2.46, 0.76);
  bumper(kit, 0.32, -2.46, 2.04);
  bumper(kit, 0.32, 2.48, 2.04);
}

interface Model {
  paint: number;
  /** Radius and width of the wheels, and where they are. */
  front: readonly [radius: number, width: number, x: number, z: number];
  back: readonly [radius: number, width: number, x: number, z: number];
  rim: number;
  body(kit: Kit, paint: number): void;
}

const MODELS: readonly Model[] = [
  {
    // long bonnet, fastback, flames and an engine that does not fit inside
    paint: 0xe02b20,
    front: [0.46, 0.4, 0.93, -1.32],
    back: [0.56, 0.54, 0.95, 1.22],
    rim: GOLD,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.35, 0.34],
          [-2.42, 0.86],
          [-2.1, 1.02],
          [-0.5, 1.1],
          [1.9, 1.16],
          [2.28, 1.1],
          [2.3, 0.6],
          [2.15, 0.34],
        ],
        2,
        paint,
      );
      plate(
        kit,
        [
          [-0.62, 0.95],
          [-0.02, 1.62],
          [0.9, 1.7],
          [2.05, 1.12],
          [2, 0.95],
        ],
        1.66,
        GLASS,
        { squeeze: 0.3 },
      );
      plate(
        kit,
        [
          [-0.08, 1.5],
          [0.06, 1.7],
          [0.92, 1.74],
          [1.4, 1.52],
          [1, 1.46],
        ],
        1.62,
        paint,
        { squeeze: 0.3, round: 0.06 },
      );
      for (const s of [-1, 1]) flames(kit, s * 1.02 + (s < 0 ? 0 : 0.03), 0.78, -2, 0.92);
      engine(kit, 1.02, -1.3);
      kit.box(0, 1.18, 2.12, 1.9, 0.1, 0.44, paint, 0, 0);
      kit.box(0, 0.5, -2.42, 1.3, 0.3, 0.1, DARK);
      lamps(kit, 0.76, -2.4, 2.3);
      bumper(kit, 0.32, -2.4);
      exhausts(kit, 0.42, 2.3);
    },
  },
  {
    // a cruiser of the fifties: two tones, a lot of chrome and enormous fins
    paint: 0x1f7fd6,
    front: [0.45, 0.36, 0.95, -1.42],
    back: [0.45, 0.36, 0.95, 1.38],
    rim: CHROME,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.55, 0.36],
          [-2.62, 0.92],
          [-2.3, 1.06],
          [0, 1.08],
          [2.5, 1.08],
          [2.68, 0.9],
          [2.6, 0.36],
        ],
        2.08,
        paint,
      );
      plate(
        kit,
        [
          [-0.72, 0.98],
          [-0.3, 1.6],
          [0.95, 1.62],
          [1.32, 0.98],
        ],
        1.7,
        GLASS,
        { squeeze: 0.26 },
      );
      plate(
        kit,
        [
          [-0.4, 1.52],
          [-0.28, 1.7],
          [0.95, 1.72],
          [1.16, 1.5],
        ],
        1.72,
        WHITE,
        { squeeze: 0.26, round: 0.06 },
      );
      for (const s of [-1, 1]) {
        const fin = new Shape().moveTo(0.7, 0.95).quadraticCurveTo(1.9, 1.08, 2.86, 1.78).lineTo(2.6, 0.9);
        kit.add(
          new ExtrudeGeometry(fin, { depth: 0.12, bevelEnabled: false })
            .rotateY(-Math.PI / 2)
            .translate(s * 0.93 + 0.06, 0, 0),
          paint,
        );
        kit.cone(s * 0.93, 1.18, 2.72, 0.1, 0.3, 0xe0261c, 8);
        kit.box(s * 1.05, 0.72, 0.2, 0.05, 0.2, 4.2, WHITE);
        kit.box(s * 1.06, 0.9, 0.2, 0.05, 0.05, 4.7, CHROME);
      }
      kit.box(0, 0.56, -2.6, 1.7, 0.28, 0.1, CHROME);
      lamps(kit, 0.86, -2.6, 2.64, 0.74);
      bumper(kit, 0.3, -2.62, 2.1);
      bumper(kit, 0.3, 2.62, 2.1);
    },
  },
  {
    // a buggy for sand: open cage, huge back wheels, engine in the open
    paint: 0xf7a81b,
    front: [0.5, 0.36, 1.06, -1.45],
    back: [0.74, 0.62, 1.06, 1.12],
    rim: WHITE,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.2, 0.55],
          [-2.25, 0.8],
          [-1.5, 1.06],
          [-0.6, 1.14],
          [0.9, 1.1],
          [1.2, 0.8],
          [1, 0.46],
          [-1.6, 0.46],
        ],
        1.34,
        paint,
        { squeeze: 0.2, from: 0.8 },
      );
      for (const s of [-1, 1]) {
        for (const [z, tilt] of [
          [-0.68, 0.5],
          [0.72, -0.2],
        ] as const) {
          kit.add(new CylinderGeometry(0.065, 0.065, 1.05, 8).rotateX(tilt).translate(s * 0.6, 1.5, z), DARK);
        }
        kit.box(s * 0.6, 1.94, 0.18, 0.13, 0.13, 1.5, DARK);
        kit.add(
          new CylinderGeometry(0.2, 0.16, 0.16, 12).rotateX(Math.PI / 2).translate(s * 0.4, 2.16, -0.5),
          0xfff3b0,
        );
        kit.box(s * 0.99, 0.94, -1.45, 0.42, 0.07, 1.1, paint);
      }
      kit.box(0, 2.02, 0.18, 1.3, 0.07, 1.4, paint);
      kit.box(0, 1.1, 0.25, 0.8, 0.55, 0.24, 0x7a3b22);
      engine(kit, 0.84, 1.35, false);
      kit.add(new TorusGeometry(0.4, 0.17, 8, 18).translate(0, 1.32, 2), DARK);
      stripe(kit, 0, 1.17, -1.3, 0.34, 1.2, 0xd8442b, 0.18);
      lamps(kit, 0.78, -2.2, 1.98, 0.36);
      exhausts(kit, 0.62, 2.05, 0.3);
    },
  },
  {
    // a wedge, as low as a slice of cheese
    paint: 0x12a566,
    front: [0.43, 0.42, 0.98, -1.4],
    back: [0.5, 0.58, 0.98, 1.36],
    rim: CHROME,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.7, 0.28],
          [-2.72, 0.46],
          [-1, 0.92],
          [0.4, 1.02],
          [2.3, 1.06],
          [2.46, 0.8],
          [2.4, 0.28],
        ],
        2.1,
        paint,
        { round: 0.1 },
      );
      plate(
        kit,
        [
          [-1.15, 0.84],
          [0.05, 1.4],
          [0.8, 1.42],
          [2.1, 1.02],
          [2, 0.86],
        ],
        1.6,
        GLASS,
        { squeeze: 0.45, from: 0.95 },
      );
      plate(
        kit,
        [
          [0, 1.3],
          [0.08, 1.46],
          [0.8, 1.47],
          [1.1, 1.32],
        ],
        1.4,
        paint,
        { squeeze: 0.4, round: 0.05 },
      );
      for (const s of [-1, 1]) {
        kit.box(s * 0.72, 1.05, 2.12, 0.1, 0.46, 0.36, DARK);
        kit.box(s * 1.04, 0.52, 0.5, 0.06, 0.26, 0.9, DARK);
        stripe(kit, s * 0.3, 0.78, -1.65, 0.16, 1.7, WHITE, 0.24);
      }
      kit.box(0, 1.48, 2.16, 2.16, 0.09, 0.52, paint);
      for (let i = 0; i < 4; i++) kit.box(0, 1.2 - i * 0.06, 1.2 + i * 0.22, 1.1, 0.06, 0.12, DARK);
      kit.box(0, 0.24, -2.6, 2.1, 0.08, 0.4, DARK);
      lamps(kit, 0.72, -2.1, 2.44, 0.74);
      exhausts(kit, 0.4, 2.5, 0.2);
    },
  },
  {
    // a hot rod: no bonnet, no wings, no patience
    paint: 0xb4491f,
    front: [0.42, 0.28, 0.92, -1.72],
    back: [0.72, 0.66, 0.98, 1.2],
    rim: 0xe0261c,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2, 0.5],
          [-2, 0.66],
          [0, 0.72],
          [2, 0.7],
          [2, 0.5],
        ],
        0.9,
        DARK,
        { round: 0.06 },
      );
      plate(
        kit,
        [
          [-0.42, 0.6],
          [-0.46, 1.16],
          [0.2, 1.22],
          [1.5, 1.2],
          [1.92, 0.98],
          [1.84, 0.6],
        ],
        1.36,
        paint,
      );
      plate(
        kit,
        [
          [-0.34, 1.1],
          [-0.2, 1.62],
          [0.9, 1.64],
          [1.06, 1.1],
        ],
        1.2,
        GLASS,
        { squeeze: 0.16 },
      );
      plate(
        kit,
        [
          [-0.32, 1.54],
          [-0.24, 1.72],
          [0.94, 1.74],
          [1.02, 1.54],
        ],
        1.24,
        paint,
        { squeeze: 0.16, round: 0.06 },
      );
      engine(kit, 0.74, -1.02);
      kit.box(0, 0.62, -1.86, 0.78, 0.8, 0.14, CHROME);
      for (let i = -2; i <= 2; i++) kit.box(i * 0.14, 0.68, -1.95, 0.05, 0.68, 0.05, DARK);
      for (const s of [-1, 1]) {
        kit.add(new SphereGeometry(0.19, 12, 8).translate(s * 0.58, 1.12, -1.72), 0xfff3b0);
        flames(kit, s * 0.7 + (s < 0 ? 0 : 0.03), 0.92, -0.32, 0.72);
        kit.box(s * 0.5, 0.9, 1.94, 0.22, 0.14, 0.08, 0xe0261c);
      }
      kit.box(0, 0.58, -1.72, 1.7, 0.09, 0.12, CHROME);
    },
  },
  {
    // the car of the future, as they imagined it in 1965
    paint: 0x7d3fc0,
    front: [0.44, 0.4, 0.96, -1.34],
    back: [0.5, 0.5, 0.96, 1.3],
    rim: GOLD,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.6, 0.4],
          [-2.55, 0.66],
          [-1.5, 1],
          [0, 0.98],
          [1.7, 1.12],
          [2.5, 0.92],
          [2.45, 0.4],
        ],
        2.04,
        paint,
        { round: 0.2 },
      );
      kit.add(
        new SphereGeometry(0.86, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)
          .scale(0.88, 0.95, 1.28)
          .translate(0, 0.96, 0.1),
        0x9fe3f0,
      );
      kit.box(0, 0.98, 0.3, 0.9, 0.42, 0.24, WHITE);
      for (const s of [-1, 1]) {
        const fin = new Shape().moveTo(0.9, 1).quadraticCurveTo(1.9, 1.1, 2.7, 1.62).lineTo(2.4, 0.8);
        kit.add(
          new ExtrudeGeometry(fin, { depth: 0.1, bevelEnabled: false })
            .rotateY(-Math.PI / 2)
            .translate(s * 0.86 + 0.05, 0, 0),
          paint,
        );
        kit.add(new CylinderGeometry(0.26, 0.2, 0.9, 14).rotateX(Math.PI / 2).translate(s * 0.5, 0.86, 2.34), CHROME);
        kit.add(
          new CylinderGeometry(0.17, 0.17, 0.1, 12).rotateX(Math.PI / 2).translate(s * 0.5, 0.86, 2.78),
          0xf5641e,
        );
      }
      stripe(kit, 0, 0.96, -1.65, 0.3, 1.5, 0xf48fc0, 0.2);
      lamps(kit, 0.74, -2.42, 2.48, 0.7);
    },
  },
  {
    // somebody painted a smile on it
    paint: 0x4f86a8,
    front: [0.46, 0.42, 0.95, -1.2],
    back: [0.56, 0.54, 0.95, 1.2],
    rim: WHITE,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.75, 0.72],
          [-2.5, 1.06],
          [-1, 1.34],
          [0.6, 1.36],
          [2.2, 1.02],
          [2.4, 0.7],
          [2, 0.34],
          [-1.9, 0.34],
        ],
        1.94,
        paint,
        { round: 0.24 },
      );
      plate(
        kit,
        [
          [-2.4, 0.3],
          [-2.5, 0.6],
          [2, 0.62],
          [2, 0.28],
        ],
        1.96,
        WHITE,
        { round: 0.1 },
      );
      plate(
        kit,
        [
          [-0.9, 1.2],
          [-0.2, 1.7],
          [0.7, 1.68],
          [1.2, 1.2],
        ],
        1.36,
        GLASS,
        { squeeze: 0.34, from: 1.2 },
      );
      const fin = new Shape()
        .moveTo(0.1, 1.55)
        .quadraticCurveTo(0.8, 2, 1.42, 2.5)
        .quadraticCurveTo(1.26, 1.8, 1.6, 1.2);
      kit.add(
        new ExtrudeGeometry(fin, { depth: 0.16, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.08, 0, 0),
        paint,
      );
      const tail = new Shape()
        .moveTo(1.9, 0.9)
        .lineTo(3, 1.86)
        .quadraticCurveTo(2.62, 1.05, 2.9, 0.4)
        .lineTo(2.1, 0.62);
      kit.add(
        new ExtrudeGeometry(tail, { depth: 0.14, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.07, 0, 0),
        paint,
      );
      for (const s of [-1, 1]) {
        kit.add(new SphereGeometry(0.2, 12, 8).translate(s * 0.8, 1.02, -1.98), WHITE);
        kit.add(new SphereGeometry(0.11, 10, 6).translate(s * 0.9, 1.04, -2.1), 0x111114);
        for (let i = 0; i < 6; i++)
          kit.cone(s * (0.94 - (i === 0 ? 0.1 : 0)), 0.56, -2.3 + i * 0.24, 0.1, 0.22, 0xffffff, 4);
        for (let i = 0; i < 3; i++) kit.box(s * 0.98, 0.78, -0.5 + i * 0.2, 0.04, 0.36, 0.07, DARK);
      }
      exhausts(kit, 0.42, 2.3, 0.62);
    },
  },
  {
    // long tail for long straights, with a number and a wing
    paint: 0xf2f3f5,
    front: [0.45, 0.42, 0.98, -1.45],
    back: [0.52, 0.54, 0.98, 1.3],
    rim: GOLD,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.7, 0.3],
          [-2.75, 0.5],
          [-1.7, 0.98],
          [-0.8, 0.84],
          [0.8, 0.9],
          [1.5, 1.06],
          [2.7, 0.86],
          [2.8, 0.34],
        ],
        2.12,
        paint,
        { round: 0.18 },
      );
      plate(
        kit,
        [
          [-0.9, 0.8],
          [-0.1, 1.42],
          [0.5, 1.44],
          [1.5, 0.96],
        ],
        1.24,
        GLASS,
        { squeeze: 0.4, from: 0.9 },
      );
      plate(
        kit,
        [
          [-0.16, 1.34],
          [-0.06, 1.5],
          [0.6, 1.5],
          [1.7, 1.02],
          [1.2, 1],
        ],
        0.7,
        0x1c4fb8,
        { round: 0.05 },
      );
      for (const s of [-1, 1]) {
        stripe(kit, s * 0.3, 0.98, -1.75, 0.32, 1.5, s < 0 ? 0x1c4fb8 : 0xf0641e, 0.36);
        stripe(kit, s * 0.3, 1.02, 2.1, 0.32, 1, s < 0 ? 0x1c4fb8 : 0xf0641e, -0.16);
        kit.add(new CylinderGeometry(0.33, 0.33, 0.05, 20).rotateZ(Math.PI / 2).translate(s * 1.06, 0.7, -0.05), DARK);
        kit.box(s * 1.09, 0.56, -0.05, 0.03, 0.28, 0.09, WHITE);
        kit.box(s * 0.8, 0.9, 2.5, 0.09, 0.56, 0.4, 0xf0641e);
      }
      kit.box(0, 1.44, 2.5, 2.1, 0.09, 0.56, 0x1c4fb8);
      lamps(kit, 0.72, -2.3, 2.78, 0.78);
      exhausts(kit, 0.42, 2.8, 0.24);
    },
  },
  {
    // night cab
    paint: 0xf6c41c,
    front: [0.44, 0.34, 0.94, -1.36],
    back: [0.44, 0.34, 0.94, 1.34],
    rim: CHROME,
    body(kit, paint) {
      sedan(kit, paint, paint);
      for (let i = 0; i < 16; i++)
        for (const s of [-1, 1]) kit.box(s * 1.02, i % 2 ? 0.76 : 0.88, -1.8 + i * 0.24, 0.05, 0.12, 0.24, DARK);
      kit.box(0, 1.76, 0.2, 0.86, 0.28, 0.32, WHITE).box(0, 1.82, 0.2, 0.6, 0.14, 0.36, DARK);
    },
  },
  {
    // a van with boards on the roof
    paint: 0x2bb7a9,
    front: [0.44, 0.34, 0.94, -1.34],
    back: [0.44, 0.34, 0.94, 1.34],
    rim: WHITE,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.2, 0.36],
          [-2.3, 1.05],
          [2.3, 1.12],
          [2.3, 0.36],
        ],
        2,
        paint,
        { round: 0.2 },
      );
      plate(
        kit,
        [
          [-2.16, 1],
          [-1.8, 1.95],
          [2.1, 2],
          [2.26, 1],
        ],
        1.9,
        WHITE,
        { round: 0.16, squeeze: 0.1 },
      );
      for (let i = 0; i < 4; i++)
        for (const s of [-1, 1]) kit.box(s * 0.94, 1.24, -1.3 + i * 0.9, 0.08, 0.42, 0.66, GLASS);
      kit.box(0, 1.24, -2.04, 1.5, 0.46, 0.14, GLASS, 0);
      kit.add(new CylinderGeometry(0.34, 0.34, 0.08, 20).rotateX(Math.PI / 2).translate(0, 0.82, -2.26), WHITE);
      for (const [x, color] of [
        [-0.4, 0xf5641e],
        [0.4, 0xf7c331],
      ] as const)
        kit.add(new SphereGeometry(0.34, 14, 8).scale(1, 0.18, 5.4).translate(x, 2.14, 0.2), color);
      lamps(kit, 0.74, -2.24, 2.3, 0.72);
      bumper(kit, 0.32, -2.28, 2);
    },
  },
  {
    // fire engine
    paint: 0xd81f26,
    front: [0.5, 0.4, 0.94, -1.6],
    back: [0.5, 0.5, 0.94, 1.36],
    rim: CHROME,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.6, 0.4],
          [-2.62, 1.7],
          [-1.1, 1.8],
          [-1, 0.4],
        ],
        1.96,
        paint,
        { round: 0.12 },
      );
      kit.box(0, 0.42, 0.85, 1.94, 1, 3.7, paint).box(0, 0.86, 0.85, 1.98, 0.14, 3.7, WHITE);
      kit.box(0, 1.16, -2.56, 1.6, 0.46, 0.1, GLASS);
      for (const s of [-1, 1]) {
        kit.box(s * 0.96, 1.16, -1.86, 0.08, 0.46, 0.9, GLASS).box(s * 0.32, 1.78, 0.7, 0.1, 0.12, 4.3, CHROME);
        kit.box(s * 0.98, 0.5, 0.2, 0.05, 0.34, 0.8, CHROME).ball(s * 0.55, 1.86, -1.8, 0.2, 0x2f8fe0);
      }
      for (let i = 0; i < 9; i++) kit.box(0, 1.8, -1.2 + i * 0.48, 0.64, 0.08, 0.08, CHROME);
      lamps(kit, 0.66, -2.62, 2.7, 0.7);
      bumper(kit, 0.34, -2.66, 2);
    },
  },
  {
    // monster truck
    paint: 0x3c8f3f,
    front: [0.86, 0.72, 1.16, -1.42],
    back: [0.86, 0.72, 1.16, 1.42],
    rim: GOLD,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.3, 1.1],
          [-2.36, 1.62],
          [-0.8, 1.74],
          [2.3, 1.74],
          [2.34, 1.1],
        ],
        1.86,
        paint,
      );
      plate(
        kit,
        [
          [-0.8, 1.66],
          [-0.36, 2.36],
          [0.6, 2.36],
          [0.74, 1.66],
        ],
        1.58,
        GLASS,
        { squeeze: 0.18, from: 1.7 },
      );
      plate(
        kit,
        [
          [-0.42, 2.26],
          [-0.34, 2.46],
          [0.6, 2.46],
          [0.66, 2.26],
        ],
        1.5,
        paint,
        { round: 0.06, squeeze: 0.18, from: 1.7 },
      );
      for (const s of [-1, 1]) {
        flames(kit, s * 0.95 + (s < 0 ? 0 : 0.03), 1.42, -2, 0.9);
        kit.box(s * 0.6, 1.72, 0.95, 0.1, 0.94, 0.12, CHROME).box(s * 0.4, 2.5, 0, 0.3, 0.2, 0.2, 0xfff3b0);
        for (const z of [-1.42, 1.42]) kit.box(s * 0.5, 0.7, z, 0.12, 0.6, 0.12, GOLD);
      }
      kit.box(0, 2.6, 0.95, 1.3, 0.1, 0.12, CHROME).box(0, 1.76, 1.55, 1.5, 0.04, 1.3, DARK);
      lamps(kit, 1.42, -2.36, 2.36);
      bumper(kit, 1.08, -2.36);
    },
  },
  {
    // smaller than its driver's lunch
    paint: 0xef6f9f,
    front: [0.42, 0.34, 0.84, -0.92],
    back: [0.42, 0.34, 0.84, 0.92],
    rim: WHITE,
    body(kit, paint) {
      plate(
        kit,
        [
          [-1.6, 0.34],
          [-1.62, 0.9],
          [-1.1, 1.14],
          [1.2, 1.16],
          [1.6, 0.9],
          [1.56, 0.34],
        ],
        1.76,
        paint,
        { round: 0.22 },
      );
      plate(
        kit,
        [
          [-1, 1],
          [-0.64, 1.86],
          [0.7, 1.9],
          [1.3, 1],
        ],
        1.6,
        GLASS,
        { round: 0.18, squeeze: 0.2 },
      );
      plate(
        kit,
        [
          [-0.7, 1.72],
          [-0.5, 1.98],
          [0.7, 2],
          [0.94, 1.72],
        ],
        1.5,
        WHITE,
        { squeeze: 0.18 },
      );
      kit.add(new CylinderGeometry(0.05, 0.05, 0.5, 6).translate(0, 2.2, 1.15), CHROME);
      kit.add(new CylinderGeometry(0.2, 0.2, 0.12, 4).rotateX(Math.PI / 2).translate(0.32, 1.12, 1.62), CHROME);
      lamps(kit, 0.8, -1.62, 1.6, 0.58);
      bumper(kit, 0.32, -1.62, 1.6);
    },
  },
  {
    // single seater
    paint: 0xe8362c,
    front: [0.46, 0.46, 1.04, -1.7],
    back: [0.52, 0.62, 1.02, 1.5],
    rim: GOLD,
    body(kit, paint) {
      plate(
        kit,
        [
          [-3, 0.36],
          [-3, 0.5],
          [-0.8, 0.98],
          [0, 0.9],
          [0.4, 1.34],
          [2.2, 0.8],
          [2.3, 0.36],
        ],
        0.72,
        paint,
        { round: 0.16 },
      );
      for (const s of [-1, 1]) {
        plate2(
          kit,
          s * 0.62,
          [
            [-0.5, 0.34],
            [-0.4, 0.78],
            [1.4, 0.7],
            [1.9, 0.34],
          ],
          0.56,
          paint,
        );
        kit.box(s * 0.6, 0.46, -1.7, 0.9, 0.06, 0.08, DARK).box(s * 0.6, 0.5, 1.5, 0.9, 0.06, 0.1, DARK);
        kit.box(s * 0.98, 0.3, -2.9, 0.06, 0.36, 0.6, DARK).box(s * 0.92, 0.84, 2.3, 0.06, 0.66, 0.6, DARK);
      }
      kit.box(0, 0.3, -2.9, 2, 0.07, 0.54, WHITE).box(0, 1.4, 2.3, 1.86, 0.08, 0.5, WHITE);
      kit.ball(0, 1.12, -0.28, 0.3, 0x1c4fb8).box(0, 1.1, -0.52, 0.4, 0.12, 0.12, DARK);
      stripe(kit, 0, 0.88, -1.7, 0.2, 1.7, WHITE, 0.2);
    },
  },
  {
    // a rocket that never got off the floor
    paint: 0xf2f3f5,
    front: [0.4, 0.34, 0.9, -1.5],
    back: [0.5, 0.44, 0.98, 1.5],
    rim: 0xe0261c,
    body(kit, paint) {
      kit.add(new CylinderGeometry(0.72, 0.62, 3.6, 20).rotateX(-Math.PI / 2).translate(0, 1, 0.2), paint);
      kit.add(new SphereGeometry(0.75, 20, 14).scale(1, 1, 1.9).translate(0, 1, -1.6), 0xe0261c);
      for (const z of [-0.7, 1.1])
        kit.add(new CylinderGeometry(0.735, 0.735, 0.16, 20).rotateX(Math.PI / 2).translate(0, 1, z), 0x1c4fb8);
      kit.add(new SphereGeometry(0.42, 16, 10).scale(0.8, 0.7, 1.4).translate(0, 1.62, -0.3), 0x9fe3f0);
      for (const a of [0, 2.2, -2.2])
        kit.add(
          new ExtrudeGeometry(new Shape().moveTo(0.8, 0.6).lineTo(2.5, 1.7).lineTo(2.3, 0.4), {
            depth: 0.1,
            bevelEnabled: false,
          })
            .rotateY(-Math.PI / 2)
            .translate(0.05, 0, 0)
            .rotateZ(a)
            .translate(0, 1, 0),
          0xe0261c,
        );
      kit.add(new CylinderGeometry(0.42, 0.62, 0.5, 18).rotateX(-Math.PI / 2).translate(0, 1, 2.2), CHROME);
      kit.add(new SphereGeometry(0.4, 14, 10).scale(1, 1, 2).translate(0, 1, 2.6), 0xf7a81b);
      for (const z of [-1.5, 1.5]) kit.box(0, 0.4, z, 1.7, 0.12, 0.2, DARK);
    },
  },
  {
    // a coach for vampires
    paint: 0x4a2f68,
    front: [0.46, 0.36, 0.94, -1.7],
    back: [0.52, 0.4, 0.94, 1.5],
    rim: GOLD,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.7, 0.36],
          [-2.74, 0.96],
          [-0.9, 1.1],
          [2.6, 1.14],
          [2.66, 0.36],
        ],
        1.96,
        paint,
      );
      plate(
        kit,
        [
          [-0.9, 1],
          [-0.5, 1.86],
          [2.3, 1.94],
          [2.6, 1],
        ],
        1.7,
        GLASS,
        { squeeze: 0.12 },
      );
      plate(
        kit,
        [
          [-0.6, 1.7],
          [-0.4, 2.02],
          [2.3, 2.1],
          [2.5, 1.72],
        ],
        1.72,
        paint,
        { squeeze: 0.12 },
      );
      for (const s of [-1, 1]) {
        for (const z of [0, 0.86, 1.72]) kit.box(s * 0.84, 1.06, z, 0.1, 0.84, 0.14, GOLD);
        for (const z of [-0.4, 2.2])
          kit.tube(s * 0.7, 2.04, z, 0.07, 0.1, 0.34, GOLD, 8).ball(s * 0.7, 2.44, z, 0.12, 0xf5641e);
      }
      const bat = new Shape()
        .moveTo(0, 0.1)
        .lineTo(0.16, 0.3)
        .lineTo(0.26, 0.14)
        .lineTo(0.9, 0.34)
        .lineTo(0.66, -0.08)
        .lineTo(0.4, 0)
        .lineTo(0, -0.26);
      bat.lineTo(-0.4, 0).lineTo(-0.66, -0.08).lineTo(-0.9, 0.34).lineTo(-0.26, 0.14).lineTo(-0.16, 0.3);
      kit.add(new ExtrudeGeometry(bat, { depth: 0.06, bevelEnabled: false }).translate(0, 1.42, -2.6), GOLD);
      lamps(kit, 0.76, -2.72, 2.66, 0.74);
      bumper(kit, 0.32, -2.74, 2);
    },
  },
  {
    // patrol car
    paint: 0x1d3f9c,
    front: [0.46, 0.36, 0.95, -1.36],
    back: [0.46, 0.36, 0.95, 1.34],
    rim: CHROME,
    body(kit, paint) {
      sedan(kit, paint, WHITE);
      for (const s of [-1, 1]) {
        kit.box(s * 1.01, 0.5, 0.2, 0.05, 0.5, 1.5, WHITE);
        kit.add(new CylinderGeometry(0.2, 0.2, 0.05, 5).rotateZ(Math.PI / 2).translate(s * 1.05, 0.78, 0.2), GOLD);
        kit.box(s * 0.4, 1.74, 0.2, 0.66, 0.22, 0.34, s < 0 ? 0xe0261c : 0x2f8fe0);
      }
      kit.box(0, 0.34, -2.5, 1.2, 0.46, 0.12, DARK);
    },
  },
  {
    // ice cream
    paint: 0xf9b8cf,
    front: [0.44, 0.34, 0.92, -1.4],
    back: [0.44, 0.34, 0.92, 1.36],
    rim: 0x8fdccb,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.4, 0.36],
          [-2.44, 0.98],
          [-1.7, 1.12],
          [-1.2, 1.12],
          [-1.2, 0.36],
        ],
        1.9,
        paint,
        { round: 0.18 },
      );
      plate(
        kit,
        [
          [-1.7, 0.9],
          [-1.3, 1.9],
          [-0.8, 1.94],
          [-0.8, 0.9],
        ],
        1.76,
        GLASS,
      );
      kit.box(0, 0.4, 0.75, 2, 1.76, 3.1, 0xfff6e6).box(0, 0.42, 0.75, 2.04, 0.5, 3.14, paint);
      for (let i = 0; i < 7; i++)
        kit.box(1.24, 1.72, -0.4 + i * 0.36, 0.5, 0.08, 0.36, i % 2 ? WHITE : 0xe0261c, 0, -0.3);
      kit.box(1, 1.1, 0.7, 0.06, 0.56, 2.2, GLASS);
      kit.add(new ConeGeometry(0.42, 1.1).rotateX(Math.PI).translate(0, 2.66, 0.75), 0xd99a4e);
      kit
        .ball(-0.24, 3.3, 0.75, 0.44, 0xf48fc0)
        .ball(0.26, 3.34, 0.75, 0.42, 0x8a5636)
        .ball(0.05, 3.84, 0.75, 0.14, 0xe0261c);
      lamps(kit, 0.72, -2.42, 2.32, 0.66);
      bumper(kit, 0.32, -2.44);
    },
  },
  {
    // tow truck
    paint: 0xf5801f,
    front: [0.5, 0.4, 0.95, -1.5],
    back: [0.54, 0.6, 0.95, 1.4],
    rim: WHITE,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.6, 0.4],
          [-2.64, 1.14],
          [-1.5, 1.3],
          [0, 1.3],
          [0.04, 0.4],
        ],
        1.94,
        paint,
      );
      plate(
        kit,
        [
          [-1.6, 1.2],
          [-1.24, 2],
          [-0.14, 2.02],
          [0, 1.2],
        ],
        1.72,
        GLASS,
        { squeeze: 0.12, from: 1.3 },
      );
      plate(
        kit,
        [
          [-1.3, 1.88],
          [-1.2, 2.12],
          [-0.14, 2.12],
          [-0.08, 1.88],
        ],
        1.7,
        paint,
        { round: 0.06, squeeze: 0.12, from: 1.3 },
      );
      kit.box(0, 0.46, 1.3, 1.9, 0.4, 2.5, DARK).box(0, 0.84, 0.3, 1.8, 0.5, 0.4, WHITE);
      for (const s of [-1, 1])
        kit.add(new CylinderGeometry(0.09, 0.09, 2.6, 8).rotateX(0.95).translate(s * 0.4, 1.55, 1.5), GOLD);
      kit.box(0, 2.24, 2.5, 1, 0.14, 0.14, GOLD).box(0, 1.4, 2.56, 0.05, 0.86, 0.05, DARK);
      kit.add(new TorusGeometry(0.17, 0.05, 6, 14, 4.4).translate(0, 1.26, 2.56), CHROME);
      kit.box(0, 2.1, -0.7, 1.1, 0.18, 0.3, 0xf7c331);
      lamps(kit, 0.84, -2.62, 2.54, 0.7);
      bumper(kit, 0.36, -2.66, 2.1);
    },
  },
  {
    // dragster
    paint: 0x15a9c9,
    front: [0.34, 0.16, 0.62, -3],
    back: [0.8, 0.8, 0.98, 1.5],
    rim: CHROME,
    body(kit, paint) {
      plate(
        kit,
        [
          [-3.4, 0.36],
          [-3.4, 0.46],
          [-0.4, 0.96],
          [0.5, 1.02],
          [0.7, 0.4],
        ],
        0.62,
        paint,
        { round: 0.1 },
      );
      kit.box(0, 0.4, 1.3, 0.8, 0.3, 1.8, DARK).box(0, 0.36, -3, 1.2, 0.08, 0.08, CHROME);
      kit.ball(0, 1.14, 0.12, 0.3, 0xe0261c);
      for (const s of [-1, 1])
        kit.add(new TorusGeometry(0.52, 0.06, 8, 16, Math.PI).translate(0, 1, 0.5 + s * 0.1), DARK);
      engine(kit, 0.72, 1.2);
      for (const s of [-1, 1]) kit.box(s * 0.5, 0.9, 2.4, 0.08, 1.3, 0.1, CHROME);
      kit.box(0, 2.16, 2.4, 2, 0.1, 0.72, paint);
      stripe(kit, 0, 0.84, -1.6, 0.22, 2.6, GOLD, 0.15);
    },
  },
  {
    // lunch on wheels
    paint: 0xe39a3b,
    front: [0.46, 0.4, 0.98, -1],
    back: [0.46, 0.4, 0.98, 1],
    rim: 0xe0261c,
    body(kit, paint) {
      const slice = (y: number, r: number, hgt: number, color: number) =>
        kit.add(new CylinderGeometry(r, r, hgt, 26).scale(0.9, 1, 1.3).translate(0, y, 0), color);
      slice(0.6, 1.32, 0.42, paint);
      slice(0.92, 1.42, 0.26, 0x6b3a22);
      kit.add(new CylinderGeometry(1.4, 1.4, 0.07, 4).rotateY(0.3).scale(1, 1, 1.3).translate(0, 1.08, 0), 0xf7c331);
      slice(1.18, 1.4, 0.12, 0xd8302b);
      for (let i = 0; i < 18; i++)
        kit.ball(Math.sin(i * 0.35) * 1.24, 1.3, Math.cos(i * 0.35) * 1.78, 0.2, 0x6cc04a, 0.4);
      kit.add(
        new SphereGeometry(1.34, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.72, 1.3).translate(0, 1.34, 0),
        paint,
      );
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4;
        const r = 0.18 + (i / 22) * 0.75;
        kit.ball(
          Math.sin(a) * r,
          1.36 + 0.97 * Math.sqrt(Math.max(0, 1 - (r / 1.22) ** 2)),
          Math.cos(a) * r * 1.4,
          0.075,
          0xfff3d0,
        );
      }
      kit.tube(0.2, 2.1, 0, 0.03, 0.03, 1, CHROME, 6).box(0.2, 2.8, 0.26, 0.04, 0.36, 0.5, 0xe0261c);
      lamps(kit, 0.66, -1.72, 1.7, 0.4);
    },
  },
  {
    // dinosaur
    paint: 0x5fae45,
    front: [0.5, 0.42, 0.94, -1.1],
    back: [0.58, 0.5, 0.94, 1.1],
    rim: GOLD,
    body(kit, paint) {
      plate(
        kit,
        [
          [-1.7, 0.4],
          [-1.8, 1],
          [-0.6, 1.5],
          [0.8, 1.44],
          [2, 0.96],
          [3.3, 0.8],
          [3.2, 0.62],
          [1.8, 0.36],
        ],
        1.56,
        paint,
        { round: 0.3 },
      );
      plate(
        kit,
        [
          [-1.2, 1],
          [-1.8, 1.9],
          [-2.7, 1.86],
          [-2.9, 2.2],
          [-2.6, 2.66],
          [-1.5, 2.72],
          [-0.7, 2.1],
          [-0.2, 1.3],
        ],
        1.06,
        paint,
        { round: 0.24 },
      );
      kit.box(0, 1.84, -2.4, 0.98, 0.1, 0.86, WHITE);
      for (const s of [-1, 1]) {
        kit.ball(s * 0.5, 2.5, -1.9, 0.19, WHITE).ball(s * 0.6, 2.52, -1.98, 0.1, 0x111114);
        for (let i = 0; i < 3; i++) kit.ball(s * 0.72, 1.12 - i * 0.12, -0.4 + i * 0.6, 0.18, 0x3a7d2c, 0.8);
        kit.box(s * 0.62, 1.1, -1.5, 0.16, 0.16, 0.5, paint);
      }
      for (let i = 0; i < 9; i++)
        kit.cone(0, [2.66, 2.5, 2.06, 1.7, 1.46, 1.42, 1.24, 1, 0.84][i], -1.7 + i * 0.52, 0.2, 0.48, 0xf5641e, 4);
    },
  },
  {
    // a shoe in a hurry
    paint: 0xe23b4e,
    front: [0.46, 0.42, 0.92, -1.36],
    back: [0.46, 0.42, 0.92, 1.36],
    rim: 0xf7c331,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.7, 0.38],
          [-2.74, 0.8],
          [2.4, 0.84],
          [2.5, 0.38],
        ],
        1.96,
        WHITE,
        { round: 0.2 },
      );
      plate(
        kit,
        [
          [-1.6, 0.76],
          [-1, 1.2],
          [0.2, 2],
          [1, 2.06],
          [2.1, 2.24],
          [2.36, 0.76],
        ],
        1.7,
        paint,
        { round: 0.24, squeeze: 0.1 },
      );
      kit.add(
        new SphereGeometry(0.92, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2)
          .scale(0.94, 0.6, 1.1)
          .translate(0, 0.78, -1.62),
        WHITE,
      );
      plate(
        kit,
        [
          [0.5, 1.9],
          [0.7, 2.1],
          [2, 2.2],
          [2.04, 1.9],
        ],
        1.1,
        DARK,
        { round: 0.1 },
      );
      for (let i = 0; i < 4; i++) kit.box(0, 1.28 + i * 0.22, -0.84 + i * 0.34, 1.2, 0.09, 0.14, WHITE);
      for (const s of [-1, 1]) {
        kit.add(new TorusGeometry(0.28, 0.06, 6, 14).rotateX(1.2).translate(s * 0.26, 2.06, 0.1), WHITE);
        const bolt = new Shape()
          .moveTo(-0.2, 1.7)
          .lineTo(1, 1.4)
          .lineTo(0.6, 1.3)
          .lineTo(1.7, 0.9)
          .lineTo(0.2, 1.16)
          .lineTo(0.6, 1.3);
        kit.add(
          new ExtrudeGeometry(bolt, { depth: 0.06, bevelEnabled: false })
            .rotateY(-Math.PI / 2)
            .translate(s * 0.86 + 0.03, 0, 0),
          GOLD,
        );
      }
      kit.box(0, 1.2, 2.32, 0.5, 0.8, 0.1, WHITE);
    },
  },
  {
    // boxy rally hatchback
    paint: 0xf4f1e8,
    front: [0.46, 0.38, 0.95, -1.24],
    back: [0.46, 0.38, 0.95, 1.2],
    rim: GOLD,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.1, 0.34],
          [-2.16, 1],
          [-0.7, 1.12],
          [2, 1.14],
          [2.06, 0.34],
        ],
        1.98,
        paint,
        { round: 0.08 },
      );
      plate(
        kit,
        [
          [-0.8, 1.04],
          [-0.2, 1.8],
          [1.6, 1.82],
          [2, 1.04],
        ],
        1.7,
        GLASS,
        { round: 0.08, squeeze: 0.18 },
      );
      plate(
        kit,
        [
          [-0.3, 1.7],
          [-0.2, 1.9],
          [1.6, 1.92],
          [1.7, 1.7],
        ],
        1.7,
        paint,
        { round: 0.06, squeeze: 0.18 },
      );
      const colors = [0x1c4fb8, 0x2bb7c9, 0xe0261c];
      colors.forEach((color, i) => {
        for (const s of [-1, 1]) kit.box(s * 1, 0.5 + i * 0.16, 0.4 + i * 0.16, 0.05, 0.16, 3, color);
        stripe(kit, -0.4 + i * 0.4, 1.12, -1.4, 0.3, 1.2, color, 0.08);
      });
      for (let i = 0; i < 4; i++)
        kit.add(
          new CylinderGeometry(0.2, 0.2, 0.14, 14).rotateX(Math.PI / 2).translate(-0.66 + i * 0.44, 1.2, -2.06),
          0xfff3b0,
        );
      kit
        .box(0, 1.2, -2, 1.7, 0.08, 0.08, DARK)
        .box(0, 1.92, 1.72, 1.7, 0.1, 0.4, 0xe0261c)
        .box(0.4, 1.9, 0.5, 0.5, 0.14, 0.7, DARK);
      lamps(kit, 0.74, -2.16, 2.06, 0.74);
      exhausts(kit, 0.36, 2.1, 0.6);
    },
  },
  {
    // explorer with six wheels' worth of luggage
    paint: 0xc9b27a,
    front: [0.6, 0.44, 0.98, -1.4],
    back: [0.6, 0.44, 0.98, 1.36],
    rim: 0x5b6b3a,
    body(kit, paint) {
      plate(
        kit,
        [
          [-2.3, 0.56],
          [-2.34, 1.3],
          [-0.9, 1.36],
          [2.2, 1.36],
          [2.24, 0.56],
        ],
        1.9,
        paint,
        { round: 0.07 },
      );
      plate(
        kit,
        [
          [-0.9, 1.3],
          [-0.7, 2.1],
          [2.06, 2.12],
          [2.16, 1.3],
        ],
        1.78,
        GLASS,
        { round: 0.06 },
      );
      plate(
        kit,
        [
          [-0.8, 2],
          [-0.76, 2.24],
          [2.1, 2.26],
          [2.1, 2],
        ],
        1.86,
        WHITE,
        { round: 0.05 },
      );
      for (const z of [-0.1, 0.9]) for (const s of [-1, 1]) kit.box(s * 0.88, 1.32, z, 0.1, 0.8, 0.12, paint);
      for (const s of [-1, 1]) kit.box(s * 0.84, 2.36, 0.7, 0.06, 0.08, 2.6, DARK);
      kit
        .box(-0.3, 2.28, 0.1, 0.9, 0.42, 0.8, 0x8a5636)
        .box(0.42, 2.28, 1.1, 0.66, 0.5, 0.9, 0xc0392b)
        .box(-0.4, 2.28, 1.3, 0.7, 0.32, 0.7, 0x5b6b3a);
      kit.add(new CylinderGeometry(0.54, 0.54, 0.3, 18).rotateX(Math.PI / 2).translate(0, 1.24, 2.42), DARK);
      kit.add(new CylinderGeometry(0.26, 0.26, 0.34, 12).rotateX(Math.PI / 2).translate(0, 1.24, 2.43), WHITE);
      kit.box(0.98, 0.9, -0.7, 0.14, 1.5, 0.14, DARK);
      for (let i = 0; i < 5; i++) kit.box(-0.3 + i * 0.15, 0.8, -2.34, 0.07, 0.42, 0.08, DARK);
      lamps(kit, 1.02, -2.34, 2.24, 0.66);
      bumper(kit, 0.5, -2.42, 2);
    },
  },
];

/** Tyre with a red line, a bright rim and five spokes. */
function wheel([radius, width]: readonly [number, number, ...number[]], rim: number) {
  const kit = new Kit();
  const across = (r: number, w: number, color: number, sides = 20) =>
    kit.add(new CylinderGeometry(r, r, w, sides).rotateZ(Math.PI / 2), color);
  across(radius, width * 0.8, DARK);
  across(radius * 0.93, width, DARK);
  across(radius * 0.8, width + 0.02, 0xe0261c);
  across(radius * 0.75, width + 0.03, DARK);
  across(radius * 0.66, width + 0.05, rim);
  across(radius * 0.52, width + 0.06, 0x3a3a42);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    kit.add(
      new CylinderGeometry(radius * 0.09, radius * 0.13, radius * 0.6, 6)
        .translate(0, radius * 0.32, 0)
        .scale((width + 0.12) / (radius * 0.24), 1, 1)
        .rotateX(a),
      rim,
    );
  }
  across(radius * 0.17, width + 0.18, CHROME, 10);
  return kit.build(LOUD);
}

export interface Car {
  group: Group;
  paint: number;
  wheels: { hub: Group; tyre: Mesh; radius: number; front: boolean }[];
}

/** @param paint Another colour for the body, instead of its own. */
export function buildCar(index: number, paint?: number): Car {
  const model = MODELS[index % MODELS.length];
  const kit = new Kit();
  model.body(kit, paint || model.paint);
  kit.box(0, 0.3, 0, 1.5, 0.16, 3.6, DARK);
  const group = new Group();
  group.add(kit.build(LOUD));
  const wheels = [model.front, model.back].flatMap((spec) =>
    [-1, 1].map((side) => {
      const hub = new Group();
      hub.position.set(side * spec[2], spec[0], spec[3]);
      const tyre = wheel(spec, model.rim);
      hub.add(tyre);
      group.add(hub);
      return { hub, tyre, radius: spec[0], front: spec === model.front };
    }),
  );
  return { group, paint: paint || model.paint, wheels };
}
export const CAR_COUNT = MODELS.length;
