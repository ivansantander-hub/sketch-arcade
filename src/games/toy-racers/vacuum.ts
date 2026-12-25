import { CylinderGeometry, Group, type Mesh, TorusGeometry } from 'three';
import { Kit, LOUD } from '../../engine/kit';
import { newRacer, type Racer } from './driving';

export interface Vacuum {
  group: Group;
  racer: Racer;
  spin(clock: number, dt: number): void;
}

/** The robot vacuum that hunts racers at night. The front is at -z. */
export function buildVacuum({ pace, hold }: { pace: number; hold: number }): Vacuum {
  const group = new Group();
  const kit = new Kit();
  kit.tube(0, 0.5, 0, 4.7, 5, 2, 0x33343c, 32);
  kit.tube(0, 2.5, 0, 4.3, 4.7, 0.5, 0xe9e6dd, 32);
  kit.tube(0, 3, 0, 1.5, 1.7, 1, 0x33343c, 24);
  kit.tube(0, 4, 0, 1.2, 1.4, 0.2, 0xf7c331, 24);
  kit.ring(0, 1.5, 0, 5, 0.28, 0xe0492f);
  // two angry eyes and a mouth full of bristles
  for (const s of [-1, 1]) {
    kit.add(new CylinderGeometry(0.75, 0.75, 0.3, 18).rotateX(Math.PI / 2).translate(s * 1.7, 2.1, -4.75), 0xfff3b0);
    kit.add(new CylinderGeometry(0.32, 0.32, 0.36, 12).rotateX(Math.PI / 2).translate(s * 1.5, 1.95, -4.85), 0x26262c);
    kit.box(s * 1.7, 2.75, -4.7, 1.9, 0.3, 0.5, 0x26262c, 0, s * 0.35);
  }
  for (let i = -4; i <= 4; i++) kit.box(i * 0.6, 0.15, -4.85 + Math.abs(i) * 0.12, 0.26, 0.9, 0.24, 0xf4f1e8);
  group.add(kit.build(LOUD));
  const lamp = (x: number, color: number) => {
    const light = new Kit().ball(x, 3.5, 1.9, 0.75, color).build({ ...LOUD, emissive: color, emissiveIntensity: 0.7 });
    group.add(light);
    return light;
  };
  const lamps = [lamp(-1.8, 0xe0261c), lamp(1.8, 0x2f6fe0)];
  const brushes: Mesh[] = [-1, 1].map((s) => {
    const brush = new Kit()
      .tube(0, 0.1, 0, 0.35, 0.35, 0.4, 0xf7c331)
      .add(new TorusGeometry(0.3, 0.1, 6, 12).rotateX(Math.PI / 2).translate(0, 0.3, 0), 0x26262c);
    for (let i = 0; i < 3; i++) brush.box(0, 0.15, 0, 3, 0.1, 0.18, 0xf4f1e8, (i / 3) * Math.PI);
    const mesh = brush.build(LOUD);
    mesh.position.set(s * 3.9, 0, -3.6);
    group.add(mesh);
    return mesh;
  });
  return {
    group,
    racer: newRacer(-40, 0, 0, pace, hold),
    spin(clock, dt) {
      lamps.forEach((light, i) => light.scale.setScalar(Math.floor(clock * 6) % 2 === i ? 1.12 : 0.8));
      brushes.forEach((brush, i) => (brush.rotation.y += dt * (i ? -14 : 14)));
    },
  };
}
