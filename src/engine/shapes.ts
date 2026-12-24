import { CanvasTexture, ExtrudeGeometry, Mesh, MeshLambertMaterial, PlaneGeometry, Shape, SRGBColorSpace } from 'three';
import { TAU } from './math';

export type Dot = readonly [x: number, y: number];

const circle = (n: number, r = 1): Dot[] =>
  Array.from({ length: n }, (_, i) => [Math.sin((i / n) * TAU) * r, Math.cos((i / n) * TAU) * r] as const);

/** Flat figures about two units wide, as lists of corners. */
export const figures = {
  circle: circle(26),
  square: [
    [-0.88, -0.88],
    [0.88, -0.88],
    [0.88, 0.88],
    [-0.88, 0.88],
  ],
  triangle: [
    [0, 1.05],
    [-1.05, -0.8],
    [1.05, -0.8],
  ],
  star: Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 0.48 : 1.15;
    return [Math.sin((i * TAU) / 10) * r, Math.cos((i * TAU) / 10) * r] as const;
  }),
  heart: Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * TAU;
    return [
      Math.sin(a) ** 3 * 1.05,
      (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 15.5,
    ] as const;
  }),
  diamond: [
    [0, 1.2],
    [-0.8, 0],
    [0, -1.2],
    [0.8, 0],
  ],
  arrow: [
    [0, 1.1],
    [-1, 0.05],
    [-0.42, 0.05],
    [-0.42, -0.95],
    [0.42, -0.95],
    [0.42, 0.05],
    [1, 0.05],
  ],
} satisfies Record<string, readonly Dot[]>;
export type Figure = keyof typeof figures;

/** A figure with some thickness, standing upright and centred. */
export function plate(points: readonly Dot[], size = 1, depth = 0.3) {
  const shape = new Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x * size, y * size) : shape.moveTo(x * size, y * size)));
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

/** A flat floor painted on a canvas. `draw` works in units of the world, with z growing down the canvas. */
export function ground(width: number, draw: (canvas: CanvasRenderingContext2D) => void, dots = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = dots;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser has no 2D canvas');
  context.scale(dots / width, dots / width);
  context.translate(width / 2, width / 2);
  draw(context);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 16;
  const mesh = new Mesh(new PlaneGeometry(width, width).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map }));
  mesh.receiveShadow = true;
  return mesh;
}
export const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
