import { Mesh, MeshLambertMaterial, Scene, type Object3D } from 'three';
import type { Context, Session } from '../../../engine/game';
import { dispose, Kit, light } from '../../../engine/kit';
import { random, TAU } from '../../../engine/math';
import { buildCar, type Car } from '../cars';

/** A corner of the workshop table with a turntable, where cars are looked at. */
export class Showroom implements Session {
  readonly scene = new Scene();
  autopilot = false;
  demo = true;
  result = undefined;
  private readonly table;
  private car: Car | undefined;
  private shown = '';
  private clock = 0;
  private drop = 0;

  constructor(private readonly context: Context) {
    context.stage.begin({ width: 60, sky: { top: 0xcfd9de, low: 0xf3e4c4, cloud: 0xffffff }, reveal: false });
    light(this.scene, 16, { detail: 2048 });
    this.scene.add(this.room());
    this.table = new Kit()
      .tube(0, 0, 0, 3.5, 3.7, 0.5, 0xf5801f, 48)
      .tube(0, 0.5, 0, 3.3, 3.3, 0.08, 0xfff6e6, 48)
      .ring(0, 0.55, 0, 2.9, 0.07, 0xe0492f)
      .build();
    this.scene.add(this.table);
  }

  private room() {
    const kit = new Kit();
    const rnd = random(7);
    // planks, a wall of drawers, pencils in a mug, paint pots, a ruler and a roll of tape
    for (let i = -9; i <= 9; i++) kit.box(i * 2.6, -0.6, 0, 2.52, 0.6, 44, [0xc79a62, 0xbd8f58, 0xd0a46d][(i + 9) % 3]);
    kit.box(0, 0, -13, 50, 22, 1, 0x6e93a3);
    for (let x = -4; x <= 4; x++)
      for (let y = 0; y < 4; y++) {
        kit.box(x * 4.4, y * 3 + 0.3, -12.2, 4.1, 2.7, 0.8, rnd.pick([0xe9dcc0, 0xdcc89e, 0xd8553c, 0xf0c14b]));
        kit.box(x * 4.4, y * 3 + 1.4, -11.6, 1.2, 0.35, 0.4, 0x5a4634);
      }
    kit.tube(-8.4, 0, -6.4, 1.5, 1.35, 3.6, 0x3b8fd0, 28);
    for (let i = 0; i < 6; i++) {
      const color = [0xf7c331, 0xe0492f, 0x57a94f, 0x9464c2, 0xef8fae, 0x2f8fe0][i];
      kit.place(-8.4 + rnd.between(-0.7, 0.7), 2, -6.4 + rnd.between(-0.7, 0.7), rnd() * TAU, 1, (k) =>
        k.box(0, 0, 0, 0.36, 4 + rnd() * 1.6, 0.36, color, 0, 0.16).cone(-0.7, 4.3, 0, 0.26, 0.7, 0xe8c99a, 6),
      );
    }
    [0xe0492f, 0xf7c331, 0x3b8fd0, 0x57a94f].forEach((color, i) => {
      const x = 5.6 + i * 2.2;
      const z = -7.4 + (i % 2) * 1.9;
      kit.tube(x, 0, z, 0.95, 0.95, 1.7, 0xdfe6ee, 24).tube(x, 1.7, z, 0.82, 0.82, 0.12, color, 24);
      kit.tube(x, 0.5, z, 0.98, 0.98, 0.7, color, 24);
    });
    kit.box(7.6, 0, 3.4, 1.2, 0.14, 9, 0xf0c14b, 0.5);
    kit.ring(-5.4, 0.5, -3.6, 1.2, 0.5, 0xdcc089);
    kit.box(-7.4, 0, 3.4, 1.6, 0.8, 0.8, 0xef8fae, 0.4).box(-6.4, 0, 3.84, 0.8, 0.82, 0.82, 0x3b8fd0, 0.4);
    return kit.build();
  }

  /** @param hidden Only its silhouette, for cars that are still locked. */
  show(index: number, paint = 0, hidden = false) {
    const key = `${index}:${paint}:${hidden}`;
    if (key === this.shown) return;
    const another = this.shown.split(':')[0] !== String(index);
    this.shown = key;
    if (this.car) {
      this.car.group.removeFromParent();
      dispose(this.car.group);
    }
    this.car = buildCar(index, paint);
    if (hidden) this.car.group.traverse(darken);
    this.car.group.rotation.y = 2.5;
    this.scene.add(this.car.group);
    if (another) {
      this.drop = 1;
      this.context.sound.tone(150, 0.12, 0.1, 'square', 0, 70);
    }
  }

  hud = () => [];
  reset() {}

  update(dt: number) {
    this.clock += dt;
    this.drop = Math.max(0, this.drop - dt * 3.6);
    if (this.car) {
      this.car.group.rotation.y += dt * 0.42;
      this.car.group.position.y = 0.58 + this.drop ** 2 * 3;
      this.table.rotation.y = this.car.group.rotation.y;
    }
    const { stage } = this.context;
    stage.castShadows();
    stage.camera.position.set(Math.sin(this.clock * 0.2) * 0.7, 3.7, 9.6);
    stage.camera.lookAt(0, 1.05, 0);
    if (stage.camera.fov !== 46) {
      stage.camera.fov = 46;
      stage.camera.updateProjectionMatrix();
    }
  }
}

function darken(object: Object3D) {
  if (object instanceof Mesh && object.material instanceof MeshLambertMaterial) object.material.color.set(0x15151a);
}
