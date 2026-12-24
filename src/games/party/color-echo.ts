import { ConeGeometry, Group, SphereGeometry, TorusGeometry } from 'three';
import type { Context, Selection } from '../../engine/game';
import { integer } from '../../engine/i18n';
import { Kit, light, LOUD } from '../../engine/kit';
import { ease, random, TAU } from '../../engine/math';
import { type Flick, FLICKS, type Hand, Play, STILL } from '../../engine/play';
import { css, figures, ground, plate } from '../../engine/shapes';

const GOAL = [6, 9, 12];
const BEAT = [0.62, 0.48, 0.36];
const NOTES: Record<Flick, number> = { left: 392, up: 523, right: 659, down: 294 };
const COLORS: Record<Flick, number> = { left: 0x2f7ff0, up: 0xffc22e, right: 0xe8362e, down: 0x35b84a };
const PLACES: Record<Flick, readonly [number, number]> = {
  left: [-9.5, 0],
  up: [0, -8],
  right: [9.5, 0],
  down: [0, 7],
};

/** Four birds sing a tune of colours that grows by one note each time: sing it back. */
class Echo extends Play {
  private readonly birds: Record<Flick, { group: Group; wings: Group[]; glow: number }>;
  private readonly song: Flick[] = [];
  private at = 0;
  private listening = false;
  private timer = 0;
  private think = 0;

  constructor(context: Context, { level }: Selection) {
    super(context, level);
    const rnd = random(18);
    this.scene.add(
      ground(160, (c) => {
        c.fillStyle = '#e6d6f4';
        c.fillRect(-80, -80, 160, 160);
        for (let r = 60; r > 3; r -= 4) {
          c.fillStyle = css([0xd8b8f0, 0xfbe6b8, 0xb8dcf4, 0xf6c0c8][(r / 4) % 4]);
          c.beginPath();
          for (let i = 0; i <= 120; i++) {
            const a = (i / 120) * TAU;
            const w = r + Math.sin(a * 12) * r * 0.07;
            c.lineTo(Math.cos(a) * w, Math.sin(a) * w);
          }
          c.fill();
        }
      }),
    );
    const kit = new Kit();
    for (let i = 0; i < 11; i++) {
      const x = -50 + i * 10;
      kit
        .box(x, 0, -28, 1.6, 34, 1.6, 0xf4e6c8)
        .add(new TorusGeometry(4.6, 0.7, 6, 20, Math.PI).translate(x + 5, 26, -28), 0xf4e6c8);
      const color = rnd.pick([0x5f8fe8, 0xe87a9a, 0x7fd08a, 0xf2b84a, 0xa884e0]);
      kit
        .box(x + 5, 0, -30, 8, 26, 0.4, color)
        .add(new SphereGeometry(4, 16, 10).scale(1, 1, 0.1).translate(x + 5, 26, -30), color);
      for (let f = 0; f < 6; f++)
        kit.add(
          new SphereGeometry(1.1, 8, 6)
            .scale(1, 1, 0.3)
            .translate(x + 5 + Math.cos(f * 1.05) * 1.7, 24 + Math.sin(f * 1.05) * 1.7, -29.6),
          0xffffff,
        );
    }
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU;
      const x = Math.cos(a) * 23;
      const z = Math.sin(a) * 17 - 3;
      if (z > 8) continue;
      kit.tube(x, 0, z, 0.2, 0.2, 3, 0x2f8f4f, 6);
      for (let p = 0; p < 6; p++)
        kit.add(
          new SphereGeometry(0.8, 8, 6)
            .scale(1.2, 0.4, 0.7)
            .translate(0.9, 0, 0)
            .rotateZ(0.3)
            .rotateY(p * 1.05)
            .translate(x, 3.2, z),
          rnd.pick([0xff8fb0, 0xffd25f, 0x9fb8ff]),
        );
      kit.ball(x, 3.4, z, 0.5, 0xffb52e);
    }
    this.scene.add(kit.build());
    this.birds = { left: this.bird('left'), up: this.bird('up'), right: this.bird('right'), down: this.bird('down') };
    light(this.scene, 50, { sun: 0xfff0c8, power: 2.3, sky: 0xf0e8ff, ground: 0xb08ac0, fill: 2.1, detail: 2048 });
    context.stage.begin({
      width: 200,
      sky: { top: 0x4f6fd8, low: 0xf6c890, cloud: 0xffe9b8, haze: 260 },
      reveal: false,
      seed: 6,
    });
    this.reset();
  }

  private bird(name: Flick) {
    const color = COLORS[name];
    const [x, z] = PLACES[name];
    const kit = new Kit().tube(0, 0, 0, 3, 3.5, 1.6, 0xf4e6c8).ring(0, 1.6, 0, 3, 0.25, color);
    kit
      .ball(0, 4, 0, 2.2, color, 1.1)
      .ball(0, 3.6, 0.7, 1.7, 0xfff4da, 1.05)
      .ball(0, 6.9, 0.1, 1.55, color)
      .add(new ConeGeometry(0.5, 1.3, 6).rotateX(Math.PI / 2).translate(0, 6.7, 1.9), 0xff9a2e);
    for (const s of [-1, 1]) kit.ball(s * 0.62, 7.3, 1.2, 0.42, 0xffffff).ball(s * 0.62, 7.3, 1.56, 0.2, 0x1d1722);
    for (let i = -1; i <= 1; i++)
      kit.add(new ConeGeometry(0.32, 1.6, 5).rotateZ(i * 0.5).translate(-i * 0.5, 8.9, 0), 0xfff4da);
    for (let i = -2; i <= 2; i++)
      kit.add(
        new SphereGeometry(1, 8, 6)
          .scale(0.5, 2.1, 0.2)
          .rotateZ(i * 0.45)
          .translate(-i * 1.1, 4.6, -2),
        i % 2 ? 0xfff4da : color,
      );
    // the arrow that belongs to the bird, on its pedestal
    const turn = { up: 0, left: Math.PI / 2, down: Math.PI, right: -Math.PI / 2 }[name];
    kit.add(plate(figures.arrow, 0.62, 0.3).rotateZ(turn).translate(0, 0.85, 3.35), color);
    const group = new Group();
    group.add(kit.build(LOUD));
    const wings = [-1, 1].map((s) => {
      const wing = new Group();
      wing.add(
        new Kit().add(new SphereGeometry(1, 10, 8).scale(0.4, 1.8, 1.1).translate(0, -1.4, 0), color).build(LOUD),
      );
      wing.position.set(s * 2.1, 5.2, 0);
      group.add(wing);
      return wing;
    });
    group.position.set(x, 0, z);
    this.scene.add(group);
    return { group, wings, glow: 0 };
  }

  protected begin() {
    this.song.length = 0;
    this.grow();
  }

  private grow() {
    const last = this.song.at(-1);
    const choices = FLICKS.filter((f) => f !== last || Math.random() < 0.3);
    this.song.push(choices[Math.floor(Math.random() * choices.length)]);
    this.at = 0;
    this.listening = false;
    this.timer = 0.9;
  }

  hud() {
    const turn = this.listening ? this.label('Your turn', 'Te toca') : this.label('Listen', 'Escucha');
    return [
      `♪ ${integer(this.song.length)}/${GOAL[this.level]}`,
      turn,
      '●'.repeat(this.listening ? this.at : 0) + '○'.repeat(this.listening ? this.song.length - this.at : 0) || '…',
      this.hearts(),
    ];
  }

  protected pilot(dt: number): Hand {
    if (!this.listening) return STILL;
    this.think += dt;
    if (this.think < 0.32) return STILL;
    this.think = 0;
    return { ...STILL, flick: this.song[this.at] };
  }

  private sing(name: Flick) {
    this.birds[name].glow = 1;
    this.tone(NOTES[name], 0.42, 0.17, 'triangle', NOTES[name] * 1.01);
    this.tone(NOTES[name] * 2, 0.25, 0.05, 'sine');
  }

  protected step(dt: number) {
    if (this.listening) {
      if (this.hand.flick) this.answer(this.hand.flick);
    } else if (!this.outcome) {
      this.timer -= dt;
      if (this.timer < 0) {
        if (this.at < this.song.length) {
          this.sing(this.song[this.at]);
          this.at++;
          this.timer = BEAT[this.level];
        } else {
          this.listening = true;
          this.at = 0;
          this.think = -0.1;
          this.say({ en: 'Your turn!', es: '¡Te toca!' }, 0.7);
        }
      }
    }
    this.pose(dt);
  }

  private answer(name: Flick) {
    if (name !== this.song[this.at]) {
      this.birds[name].glow = 0.4;
      this.say({ en: 'Listen again', es: 'Escucha otra vez' });
      this.at = 0;
      this.listening = false;
      this.timer = 1.3;
      if (this.hurt())
        this.finish(false, { en: 'What a catchy tune', es: 'Qué canción tan pegajosa' }, this.song.length - 1);
      return;
    }
    this.sing(name);
    this.rumble(70, 0.4);
    this.at++;
    if (this.at < this.song.length) return;
    this.listening = false;
    if (this.song.length >= GOAL[this.level])
      return this.finish(true, { en: 'A whole song!', es: '¡Una canción completa!' }, this.song.length);
    this.say({ en: 'Bravo!', es: '¡Bravo!' }, 0.7);
    this.grow();
  }

  private pose(dt: number) {
    for (const name of FLICKS) {
      const bird = this.birds[name];
      bird.glow = Math.max(0, bird.glow - dt * 2.3);
      const g = this.outcome?.won ? Math.abs(Math.sin(this.ending * 7 + NOTES[name])) : bird.glow;
      bird.group.position.y += (g * 1.6 - bird.group.position.y) * ease(18, dt);
      bird.group.scale.setScalar(1 + g * 0.22);
      bird.wings.forEach(
        (wing, i) =>
          (wing.rotation.z = (i ? 1 : -1) * (0.15 + g * 1.9 + Math.sin(this.clock * 2 + NOTES[name]) * 0.05)),
      );
      bird.group.rotation.y = Math.sin(this.clock * 1.2 + NOTES[name]) * 0.09;
    }
    this.film(dt, [Math.sin(this.clock * 0.25) * 2, 22, 30], [0, 4, -2], 4);
  }
}

export const create = (context: Context, selection: Selection) => new Echo(context, selection);
