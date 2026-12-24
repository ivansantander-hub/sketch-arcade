import {
  CircleGeometry,
  type Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Scene,
  Shape,
  ShapeGeometry,
  Vector3,
} from 'three';
import type { Context, GameModule, Result, Selection, Session } from '../../engine/game';
import { currentLanguage, seconds } from '../../engine/i18n';
import { PAD } from '../../engine/input';
import { Kit, LOUD, loud } from '../../engine/kit';
import { clamp, ease, mod, random, smooth, TAU } from '../../engine/math';
import { buildCar, CAR_COUNT, type Car } from './cars';
import { CIRCUITS } from './circuits';
import { autopilot, drive, driveRival, LAPS, newRacer, type Pedals, type Racer } from './driving';
import { buildPlace, WORLD } from './places';
import { buildRibbon } from './ribbon';
import { HALF, Track } from './track';

const RIVALS = 5;
const PUDDLES = [0xe0492f, 0x9464c2, 0x3b8fd0, 0xef8fae, 0x57a94f];

interface Entry {
  car: Car;
  racer: Racer;
  shadow: Mesh;
  roll: number;
  pitch: number;
}

class Race implements Session {
  readonly scene = new Scene();
  autopilot = false;
  demo = false;
  result: Result | undefined;
  private readonly track: Track;
  private readonly entries: Entry[];
  private readonly puddles: { mesh: Mesh; distance: number; side: number; wait: number }[];
  private readonly outline: [number, number][];
  private clock = 0;
  private countdown = 0;
  private beat = 0;
  private ending = 0;
  private place = 0;
  private stamps = 0;
  private flash = '';
  private flashTime = 0;
  private snap = true;
  private readonly spot = new Vector3();
  private readonly look = new Vector3();
  private readonly forward = new Vector3();
  private readonly up = new Vector3();
  private readonly right = new Vector3();
  private readonly basis = new Matrix4();
  private readonly turn = new Quaternion();

  constructor(
    private readonly context: Context,
    { level, choice }: Selection,
  ) {
    const circuit = CIRCUITS[level];
    this.track = new Track(circuit);
    const sky = buildPlace(this.scene, circuit.place, this.track, level + 1);
    this.scene.add(buildRibbon(this.track, circuit.color), this.gate());
    context.stage.begin({ width: WORLD, sky, reveal: true, seed: level });
    // the player's car and five others, different ones on each circuit
    const rnd = random(level * 31 + 5);
    const models = [choice];
    while (models.length <= RIVALS) {
      const model = Math.floor(rnd() * CAR_COUNT);
      if (!models.includes(model)) models.push(model);
    }
    this.entries = models.map((model) => {
      const car = buildCar(model);
      const shadow = new Mesh(
        new CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(1.35, 1, 2.6),
        new MeshBasicMaterial({ color: 0x3c3a40, ...LOUD }),
      );
      this.scene.add(car.group, shadow);
      return { car, shadow, racer: newRacer(0, 0), roll: 0, pitch: 0 };
    });
    this.puddles = [0.09, 0.2, 0.34, 0.45, 0.58, 0.69, 0.81, 0.92].map((at, i) =>
      this.puddle(this.freeSpot(at * this.track.length), i),
    );
    this.outline = this.track.samples.filter((_, i) => i % 4 === 0).map((s) => [s.p.x, s.p.z]);
    this.reset();
  }

  /** Puddles stay off loops and ramps, where nobody could choose to take them. */
  private freeSpot(distance: number) {
    let d = distance;
    while (
      this.track.at(d).loop ||
      this.track.at(d - 8).loop ||
      this.track.at(d + 8).loop ||
      Math.abs(this.track.at(d).t.y) > 0.2
    )
      d += 6;
    return d;
  }

  private puddle(distance: number, i: number) {
    const side = [2.8, -2.8, 0, 2.6, -2.6, 0, 2.8, -2.8][i];
    const shape = new Shape();
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * TAU;
      const r = 1.9 + 0.34 * Math.sin(a * 5 + i) + 0.2 * Math.sin(a * 3);
      if (k) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const mesh = new Mesh(new ShapeGeometry(shape), loud(PUDDLES[i % PUDDLES.length]));
    this.stand(mesh, distance, side, 0.12, 0);
    mesh.rotateX(-Math.PI / 2);
    this.scene.add(mesh);
    return { mesh, distance, side, wait: 0 };
  }

  private gate() {
    const kit = new Kit();
    const wide = HALF + 1.6;
    for (const s of [-1, 1])
      for (let i = 0; i < 5; i++) kit.tube(s * wide, i * 2.6, 0, 0.8, 0.8, 2.6, i % 2 ? 0xffffff : 0xe0492f, 14);
    for (let i = 0; i < 16; i++)
      for (const y of [0, 1])
        kit.box(
          -wide + (i + 0.5) * (wide / 8),
          10.2 + y * 1.5,
          0,
          wide / 8,
          1.5,
          0.7,
          (i + y) % 2 ? 0xffffff : 0x2c2c33,
        );
    const gate = kit.build();
    this.stand(gate, 1.5, 0, 0, 0);
    return gate;
  }

  /** Puts an object on the track with its front along the road. */
  private stand(object: Mesh | Group, distance: number, side: number, height: number, angle: number) {
    this.track.locate(distance, side, height, object.position);
    this.track.axes(distance, this.forward, this.up);
    this.right.crossVectors(this.forward, this.up).normalize();
    this.basis.makeBasis(this.right, this.up, this.forward.negate());
    object.quaternion.setFromRotationMatrix(this.basis);
    if (angle) object.quaternion.multiply(this.turn.setFromAxisAngle(new Vector3(0, 1, 0), -angle));
  }

  reset() {
    this.entries.forEach((entry, i) => {
      const slot = i === 0 ? RIVALS : i - 1;
      entry.racer = newRacer(
        -5 - slot * 4.4,
        slot % 2 ? 2.7 : -2.7,
        [0, -3, 2.8, -1, 1.2, 3.4][i],
        i ? 48.8 - i * 0.7 : 0,
      );
    });
    this.result = undefined;
    this.clock = this.ending = 0;
    this.countdown = this.demo ? 0 : 3.4;
    this.beat = 4;
    this.place = RIVALS + 1;
    this.flash = '';
    this.snap = true;
    for (const p of this.puddles) p.wait = 0;
    this.context.stage.paint.clear();
    this.context.stage.setColor(0, 0);
  }

  private order() {
    return this.entries
      .map((entry) => entry.racer)
      .sort((a, b) =>
        a.finished && b.finished ? a.finished - b.finished : a.finished ? -1 : b.finished ? 1 : b.distance - a.distance,
      );
  }

  hud() {
    const racer = this.entries[0].racer;
    const place = racer.finished ? this.place : this.order().indexOf(racer) + 1;
    const lap = clamp(Math.floor(racer.distance / this.track.length) + 1, 1, LAPS);
    const es = currentLanguage() === 'es';
    return [
      `${place}/${this.entries.length}`,
      `${es ? 'Vuelta' : 'Lap'} ${lap}/${LAPS}`,
      seconds(racer.finished || this.clock),
    ];
  }

  message() {
    if (this.countdown > 0) return this.countdown > 3 ? '' : String(Math.ceil(this.countdown));
    if (this.clock < 0.8) return currentLanguage() === 'es' ? '¡Ya!' : 'Go!';
    return this.flashTime > 0 ? this.flash : '';
  }

  map(c: CanvasRenderingContext2D) {
    drawOutline(c, this.outline, 340, 292, 9, 0.93);
    for (const entry of [...this.entries].reverse()) {
      const { p } = this.track.at(entry.racer.distance);
      c.fillStyle = `#${entry.car.paint.toString(16).padStart(6, '0')}`;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(170 + p.x * 0.86, 146 + p.z * 0.86, entry === this.entries[0] ? 12 : 8, 0, TAU);
      c.fill();
      c.stroke();
    }
  }

  private pedals(): Pedals {
    const { input } = this.context;
    if (this.autopilot || this.entries[0].racer.finished) return autopilot(this.entries[0].racer, this.track);
    const touch = input.device === 'touch';
    return {
      steer: input.x,
      gas: Math.max(input.key('ArrowUp', 'KeyW') || touch ? 1 : 0, input.button(PAD.RT), input.button(PAD.A)),
      brake: Math.max(input.key('ArrowDown', 'KeyS') ? 1 : 0, input.button(PAD.LT), input.button(PAD.B)),
      drift:
        input.key('Space') ||
        input.button(PAD.X) > 0 ||
        input.button(PAD.RB) > 0 ||
        (touch && Math.abs(input.x) > 0.96),
    };
  }

  update(dt: number) {
    const { sound, input, stage } = this.context;
    if (this.countdown > 0) {
      this.countdown -= dt;
      const beat = Math.ceil(this.countdown);
      if (beat < this.beat && beat < 4) {
        this.beat = beat;
        sound.tone(beat > 0 ? 440 : 880, 0.3);
      }
    } else {
      this.clock += dt;
      this.flashTime -= dt;
      this.race(dt);
    }
    const me = this.entries[0].racer;
    this.paint(me);
    for (const entry of this.entries) this.pose(entry, dt);
    for (const puddle of this.puddles) {
      puddle.wait -= dt;
      puddle.mesh.visible = puddle.wait <= 0;
    }
    if (me.finished) {
      this.ending += dt;
      stage.setColor(smooth(0.2, 2.6, this.ending), 1);
      if (this.ending > 3.2 && !this.result) {
        const title =
          this.place === 1
            ? { en: 'You won!', es: '¡Ganaste!' }
            : {
                en: `You came ${this.place}${['st', 'nd', 'rd'][this.place - 1] ?? 'th'}`,
                es: `Llegaste ${this.place}.º`,
              };
        this.result = { won: this.place <= 3, title, score: me.finished };
      }
    } else stage.setColor(0, clamp(this.clock / 40, 0, 0.8));
    this.film(me, dt);
    if (!this.demo) sound.engine(56 + Math.abs(me.speed) * 3.4 + (me.boost > 0 ? 42 : 0), 0.034);
    if (input.hitKey('KeyR') && !me.finished) Object.assign(me, { side: 0, angle: 0 });
  }

  private race(dt: number) {
    const { sound, input } = this.context;
    const me = this.entries[0].racer;
    const racers = this.entries.map((entry) => entry.racer);
    const events = drive(me, this.track, this.pedals(), dt);
    for (const racer of racers.slice(1)) driveRival(racer, this.track, racers, me, this.clock, dt);
    if (this.demo) {
      if (me.distance > this.track.length * 30) this.reset();
    } else {
      if (events.scrape && Math.random() < 0.2) {
        sound.noise(0.1, 0.05, 2200);
        input.rumble(60, 0.25);
      }
      if (events.landed) {
        sound.tone(85, 0.18, 0.2, 'square', 0, 40);
        input.rumble(150, 0.6);
      }
      if (events.turbo) this.celebrate(events.turbo > 1 ? '★★' : '★');
    }
    // bumping into each other pushes both aside
    for (const racer of racers.slice(1)) {
      const along = me.distance - racer.distance;
      const across = me.side - racer.side;
      if (Math.abs(along) > 4.4 || Math.abs(across) > 2.1 || Math.abs(me.height - racer.height) > 1.6) continue;
      const push = (2.1 - Math.abs(across)) * Math.sign(across || 1);
      me.side = clamp(me.side + push * 0.5, -HALF + 1.15, HALF - 1.15);
      racer.side = clamp(racer.side - push * 0.6, -HALF + 1.2, HALF - 1.2);
      if (Math.abs(along) > 3.2) {
        const [front, rear] = along > 0 ? [me, racer] : [racer, me];
        if (rear.speed > front.speed) [front.speed, rear.speed] = [rear.speed * 0.98, front.speed * 0.94];
      }
      if (!this.demo && Math.random() < 0.2) {
        sound.tone(170, 0.08, 0.1, 'square');
        input.rumble(80, 0.4);
      }
    }
    for (const puddle of this.puddles) {
      const away = mod(me.distance - puddle.distance + 6, this.track.length) - 6;
      if (puddle.wait > 0 || Math.abs(away) > 2.4 || Math.abs(me.side - puddle.side) > 2.4 || me.height > 1) continue;
      puddle.wait = 6;
      me.boost = Math.max(me.boost, 1.3);
      this.context.stage.paint.burst(puddle.mesh.position.x, puddle.mesh.position.z, 74);
      if (!this.demo) this.celebrate('');
    }
    for (const racer of racers) {
      if (racer.finished || racer.distance < LAPS * this.track.length || this.demo) continue;
      racer.finished = this.clock;
      if (racer !== me) continue;
      this.place = this.order().indexOf(me) + 1;
      sound.chord([523, 659, 784, 1046], 0.13);
      input.rumble(400, 0.8);
    }
  }

  private celebrate(text: string) {
    this.flash = text;
    this.flashTime = 0.7;
    this.context.sound.chord([330, 440, 660], 0.06);
    this.context.input.rumble(240, 0.75);
  }

  private paint(me: Racer) {
    const { paint } = this.context.stage;
    const { p } = this.track.at(me.distance);
    paint.stamp(p.x, p.z, me.boost > 0 ? 28 : 20, 0.2);
    const other = this.entries[1 + (this.stamps++ % RIVALS)].racer;
    const { p: q } = this.track.at(other.distance);
    paint.stamp(q.x, q.z, 12, 0.3);
  }

  private pose(entry: Entry, dt: number) {
    const { car, racer, shadow } = entry;
    const drifting = racer.drift * 0.42;
    this.stand(car.group, racer.distance, racer.side, 0.06 + racer.height, racer.angle + drifting);
    const lean = racer.airborne ? clamp(racer.fall / 60, -0.3, 0.3) - this.track.at(racer.distance).t.y : 0;
    entry.pitch += (lean - entry.pitch) * Math.min(1, dt * 9);
    entry.roll += (racer.steer * clamp(racer.speed / 45, 0, 1) * 0.1 - entry.roll) * Math.min(1, dt * 8);
    car.group.rotateX(entry.pitch).rotateZ(entry.roll);
    for (const wheel of car.wheels) {
      wheel.tyre.rotation.x -= (racer.speed * dt) / wheel.radius;
      if (wheel.front) wheel.hub.rotation.y = -(racer.steer * 0.4 - racer.drift * 0.3);
    }
    this.stand(shadow, racer.distance, racer.side, 0.08, racer.angle + drifting);
  }

  /** The camera rides on the track behind the car, so it also goes around the loops. */
  private film(me: Racer, dt: number) {
    const { camera } = this.context.stage;
    if (this.demo) {
      // behind the menu the camera walks around the chosen car
      const a = this.clock * 0.35 + 2.4;
      this.stand(this.entries[0].shadow, me.distance, me.side, 0.08, me.angle);
      this.track.axes(me.distance, this.forward, this.up);
      this.right.crossVectors(this.forward, this.up);
      this.track.locate(me.distance, me.side, me.height + 1, this.look);
      this.spot
        .copy(this.look)
        .addScaledVector(this.forward, Math.cos(a) * 7.4)
        .addScaledVector(this.right, Math.sin(a) * 5)
        .addScaledVector(this.up, 2.2);
      camera.position.copy(this.spot);
      camera.up.copy(this.up);
      camera.lookAt(this.look);
      this.setFov(52, 1);
      this.snap = true;
      return;
    }
    const fast = clamp(me.speed / 55, 0, 1);
    this.track.locate(
      me.distance - 8.4 - fast * 1.2,
      me.side * 0.82 - me.angle * 3 - me.drift,
      3.5 + me.height * 0.75,
      this.spot,
    );
    camera.position.lerp(this.spot, this.snap ? 1 : ease(16, dt));
    this.track.locate(me.distance + 7, me.side * 0.9 + me.angle * 3, 1.3 + me.height * 0.8, this.spot);
    this.look.lerp(this.spot, this.snap ? 1 : ease(18, dt));
    this.track.axes(me.distance, this.forward, this.up);
    camera.up.lerp(this.up, this.snap ? 1 : ease(9, dt)).normalize();
    camera.lookAt(this.look);
    this.setFov(66 + fast * 12 + (me.boost > 0 ? 8 : 0), this.snap ? 1 : ease(5, dt));
    this.snap = false;
  }

  private setFov(goal: number, amount: number) {
    const { camera } = this.context.stage;
    if (Math.abs(goal - camera.fov) < 0.02) return;
    camera.fov += (goal - camera.fov) * amount;
    camera.updateProjectionMatrix();
  }

  /** For the tests. */
  facts() {
    const { racer } = this.entries[0];
    const behind = this.entries.slice(1).map((e) => Math.round(e.racer.distance - racer.distance));
    return { ...racer, lap: racer.distance / this.track.length, length: this.track.length, behind };
  }
}

function drawOutline(
  c: CanvasRenderingContext2D,
  line: readonly (readonly [number, number])[],
  w: number,
  h: number,
  thick: number,
  fill: number,
) {
  const k = (Math.min(w, h) * fill) / (WORLD - 24);
  c.lineJoin = 'round';
  c.lineWidth = thick;
  c.beginPath();
  for (const [x, z] of line) c.lineTo(w / 2 + x * k, h / 2 + z * k);
  c.closePath();
  c.stroke();
}

const outlines = new Map<number, [number, number][]>();

const toyRacers: GameModule = {
  create: (context, selection) => new Race(context, selection),
  drawLevel(c, level) {
    let line = outlines.get(level);
    if (!line) {
      line = new Track(CIRCUITS[level]).samples.filter((_, i) => i % 5 === 0).map((s) => [s.p.x, s.p.z]);
      outlines.set(level, line);
    }
    drawOutline(c, line, 120, 90, 5, 1);
  },
};
export const create = toyRacers.create;
export const drawLevel = toyRacers.drawLevel;
