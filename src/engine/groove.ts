import { random } from './math';
import type { Sound } from './sound';

export interface Tune {
  /** Beats per minute. */
  tempo: number;
  /** Frequency of the lowest note of the tune. */
  root: number;
  /** Steps of the scale, in semitones. */
  scale: readonly number[];
  lead: OscillatorType;
  seed: number;
  /** Which sixteenths of a bar have a bass drum and a snare. */
  kick: string;
  snare: string;
}

export const SCALES = {
  happy: [0, 2, 4, 7, 9, 12],
  sly: [0, 3, 5, 6, 7, 10, 12],
  east: [0, 1, 5, 7, 8, 12],
  sunny: [0, 2, 4, 5, 7, 9, 11, 12],
} as const;

/** A small band that never repeats somebody else's song: it makes up eight bars from a seed. */
export class Groove {
  /** Beats since the start; whole numbers fall on the bass drum. */
  beat = 0;
  playing = true;
  private last = -1;
  private readonly melody: (number | undefined)[];
  private readonly bass: number[];

  constructor(
    private readonly sound: Sound,
    readonly tune: Tune,
  ) {
    const rnd = random(tune.seed);
    const phrase = () =>
      Array.from({ length: 16 }, (_, i) =>
        rnd() < (i % 4 === 0 ? 0.85 : i % 2 ? 0.16 : 0.45) ? Math.floor(rnd() * tune.scale.length) : undefined,
      );
    const [a, b, c] = [phrase(), phrase(), phrase()];
    this.melody = [a, b, a, c, a, b, c, a].flat();
    this.bass = Array.from({ length: 8 }, (_, i) => (i % 4 === 0 ? 0 : tune.scale[Math.floor(rnd() * 4)]));
  }

  reset() {
    this.beat = 0;
    this.last = -1;
    this.playing = true;
  }

  /** Seconds that a beat lasts. */
  get length() {
    return 60 / this.tune.tempo;
  }

  update(dt: number, silent: boolean, speed = 1) {
    if (!this.playing) return;
    this.beat += (dt / this.length) * speed;
    const step = Math.floor(this.beat * 4);
    if (step === this.last) return;
    this.last = step;
    if (!silent) this.play(step);
  }

  private play(step: number) {
    const { sound, tune, melody, bass } = this;
    const at = step % 16;
    if (tune.kick[at] === 'x') sound.tone(120, 0.16, 0.2, 'sine', 0, 42);
    if (tune.snare[at] === 'x') sound.noise(0.1, 0.07, 1900);
    if (at % 2 === 0) sound.noise(0.03, 0.022, 7000);
    if (at % 4 === 0 || at % 16 === 10)
      sound.tone((tune.root / 2) * 2 ** (bass[Math.floor(step / 16) % 8] / 12), 0.2, 0.09, 'triangle');
    const note = melody[step % melody.length];
    if (note !== undefined) sound.tone(tune.root * 2 * 2 ** (tune.scale[note] / 12), 0.2, 0.045, tune.lead);
  }
}
