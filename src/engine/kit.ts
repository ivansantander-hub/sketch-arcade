import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  Mesh,
  MeshLambertMaterial,
  type MeshLambertMaterialParameters,
  NoBlending,
  type Object3D,
  Scene,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Collects simple shapes and melts them into one mesh, so a whole room is a single draw call. */
export class Kit {
  private readonly parts: BufferGeometry[] = [];
  private readonly color = new Color();

  add(shape: BufferGeometry, color: number) {
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    const count = geometry.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    this.color.set(color);
    for (let i = 0; i < count; i++) this.color.toArray(colors, i * 3);
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    geometry.deleteAttribute('uv');
    this.parts.push(geometry);
    return this;
  }

  /** A box that stands on y. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, turn = 0, tilt = 0) {
    return this.add(
      new BoxGeometry(w, h, d)
        .rotateZ(tilt)
        .rotateY(turn)
        .translate(x, y + h / 2, z),
      color,
    );
  }
  /** A cylinder that stands on y, with its radius at the top and at the bottom. */
  tube(x: number, y: number, z: number, top: number, bottom: number, h: number, color: number, sides = 20) {
    return this.add(new CylinderGeometry(top, bottom, h, sides).translate(x, y + h / 2, z), color);
  }
  cone(x: number, y: number, z: number, r: number, h: number, color: number, sides = 16) {
    return this.add(new ConeGeometry(r, h, sides).translate(x, y + h / 2, z), color);
  }
  /** A ball around its middle; `flat` squeezes its height. */
  ball(x: number, y: number, z: number, r: number, color: number, flat = 1) {
    return this.add(new SphereGeometry(r, 18, 12).scale(1, flat, 1).translate(x, y, z), color);
  }
  /** A ring that lies on the floor. */
  ring(x: number, y: number, z: number, r: number, thick: number, color: number) {
    return this.add(new TorusGeometry(r, thick, 8, 32).rotateX(Math.PI / 2).translate(x, y, z), color);
  }

  /** Runs `make` around the origin and moves everything it adds to a place of the world. */
  place(x: number, y: number, z: number, turn: number, scale: number, make: (kit: Kit) => void) {
    const start = this.parts.length;
    make(this);
    for (const part of this.parts.slice(start)) part.scale(scale, scale, scale).rotateY(turn).translate(x, y, z);
    return this;
  }

  build(material: MeshLambertMaterialParameters = {}) {
    if (!this.parts.length) this.box(0, -500, 0, 1, 1, 1, 0);
    const merged = mergeGeometries(this.parts);
    this.parts.forEach((part) => part.dispose());
    this.parts.length = 0;
    const mesh = new Mesh(merged, new MeshLambertMaterial({ vertexColors: true, ...material }));
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

/** Material for players and prizes: alpha .5 tells the styles to keep it in colour. It is not see-through. */
export const loud = (color: number, options: MeshLambertMaterialParameters = {}) =>
  new MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.22, side: DoubleSide, ...LOUD, ...options });
export const LOUD = { transparent: true, opacity: 0.5, blending: NoBlending } as const;

/** Sun and sky light. `reach` is half the side of the area with shadows. */
export function light(
  scene: Scene,
  reach: number,
  { sun = 0xfff0d0, power = 2.4, sky = 0xe6efff, ground = 0xc4b196, fill = 1.8, detail = 4096 } = {},
) {
  scene.add(new HemisphereLight(sky, ground, fill));
  const lamp = new DirectionalLight(sun, power);
  lamp.position.set(-0.55 * reach, 1.1 * reach, 0.6 * reach);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(detail, detail);
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = reach / 800;
  Object.assign(lamp.shadow.camera, {
    left: -reach,
    right: reach,
    top: reach,
    bottom: -reach,
    near: 1,
    far: reach * 3.5,
  });
  scene.add(lamp, lamp.target);
  return lamp;
}

/** Frees the memory of the graphics card. */
export function dispose(root: Object3D) {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    for (const material of [object.material].flat()) {
      if (material instanceof MeshLambertMaterial) material.map?.dispose();
      material.dispose();
    }
  });
}
