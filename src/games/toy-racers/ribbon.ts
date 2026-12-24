import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { mod } from '../../engine/math';
import { HALF, type Track } from './track';

const RAIL = 1.05;

/** The plastic itself: a flat floor, two rails and clips where the pieces join. */
export function buildRibbon(track: Track, color: number) {
  const positions: number[] = [];
  const colors: number[] = [];
  const normals: number[] = [];
  const base = new Color(color);
  const pale = base.clone().lerp(new Color(0xffe9a8), 0.3);
  const deep = base.clone().multiplyScalar(0.6);
  const clip = new Color(0x2a55c8);
  const white = new Color(0xffffff);
  const ink = new Color(0x2c2c33);
  const n = track.samples.length;
  const corner = (i: number, side: number, height: number) => {
    const s = track.samples[mod(i, n)];
    return s.p.clone().addScaledVector(s.r, side).addScaledVector(s.u, height);
  };
  const quad = (i: number, x0: number, y0: number, x1: number, y1: number, paint: Color) => {
    const a = corner(i, x0, y0);
    const b = corner(i, x1, y1);
    const c = corner(i + 1, x0, y0);
    const d = corner(i + 1, x1, y1);
    const normal = new Vector3().subVectors(c, a).cross(new Vector3().subVectors(b, a)).normalize().negate();
    for (const p of [a, b, d, a, d, c]) {
      positions.push(p.x, p.y, p.z);
      colors.push(paint.r, paint.g, paint.b);
      normals.push(normal.x, normal.y, normal.z);
    }
  };
  for (let i = 0; i < n; i++) {
    const joint = i % 26 < 2;
    if (i < 3) {
      const w = (HALF * 2) / 12;
      for (let k = 0; k < 12; k++) quad(i, -HALF + k * w, 0, -HALF + (k + 1) * w, 0, (k + i) % 2 ? ink : white);
    } else {
      const dash = i % 10 < 5;
      quad(i, -HALF, 0, -HALF + 0.8, 0, joint ? clip : deep);
      quad(i, -HALF + 0.8, 0, -0.28, 0, joint ? base : pale);
      quad(i, -0.28, 0, 0.28, 0, dash ? white : pale);
      quad(i, 0.28, 0, HALF - 0.8, 0, joint ? base : pale);
      quad(i, HALF - 0.8, 0, HALF, 0, joint ? clip : deep);
    }
    for (const s of [-1, 1]) {
      const paint = joint ? clip : base;
      quad(i, s * HALF, 0, s * HALF, RAIL, paint);
      quad(i, s * HALF, RAIL, s * (HALF + 0.45), RAIL, joint ? clip : white);
      quad(i, s * (HALF + 0.45), RAIL, s * (HALF + 0.45), -0.4, paint);
    }
    quad(i, -HALF - 0.45, -0.4, HALF + 0.45, -0.4, deep);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  const mesh = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
