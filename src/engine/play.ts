import { Scene, Vector3 } from 'three';
import type { Context, Result, Session } from './game';
import { currentLanguage, t, type Text } from './i18n';
import { PAD } from './input';
import { ease } from './math';

export type Flick = 'left' | 'right' | 'up' | 'down';
export const FLICKS: readonly Flick[] = ['left', 'up', 'right', 'down'];

/** What the player, or the autopilot, wants in this step. */
export interface Hand {
  /** Right and up are positive. */
  x: number;
  y: number;
  /** The action button was just pressed. */
  press: boolean;
  /** The action button is down. */
  hold: boolean;
  /** A direction was just pushed. */
  flick?: Flick | undefined;
}
export const STILL: Hand = { x: 0, y: 0, press: false, hold: false };

export const LEVELS: readonly Text[] = [
  { en: 'Easy', es: 'Fácil' },
  { en: 'Medium', es: 'Medio' },
  { en: 'Hard', es: 'Difícil' },
];

/**
 * What the party games have in common: one hand for keyboard, controller, touch and autopilot, lives, big words,
 * cheerful sounds, a camera that follows softly and an ending with a moment to celebrate.
 */
export abstract class Play implements Session {
  readonly scene = new Scene();
  autopilot = false;
  demo = false;
  result: Result | undefined;
  protected clock = 0;
  protected points = 0;
  protected lives = 3;
  protected hand: Hand = STILL;
  /** Set by `finish`; the game keeps moving for a moment before the menu appears. */
  protected outcome: Result | undefined;
  protected ending = 0;
  protected shake = 0;
  private wait = 0;
  private words = '';
  private wordsTime = 0;
  private frame = -1;
  private armed = true;
  private snap = true;
  private readonly look = new Vector3();

  constructor(
    protected readonly context: Context,
    /** 0 easy, 1 medium, 2 hard. */
    protected readonly level: number,
  ) {}

  /** Puts everything back at the start. */
  protected abstract begin(): void;
  protected abstract step(dt: number): void;
  protected abstract pilot(dt: number): Hand;
  abstract hud(): string[];

  reset() {
    this.clock = this.points = this.ending = this.shake = this.wordsTime = 0;
    this.lives = 3;
    this.outcome = this.result = undefined;
    this.snap = true;
    this.hand = STILL;
    this.begin();
  }

  update(dt: number) {
    this.wordsTime -= dt;
    this.shake = Math.max(0, this.shake - dt * 2.5);
    if (this.outcome) {
      this.ending += dt;
      this.hand = STILL;
      if (this.ending > this.wait) {
        if (this.demo) return this.reset();
        this.result = this.outcome;
      }
    } else {
      this.clock += dt;
      this.hand = this.autopilot ? this.pilot(dt) : this.read();
    }
    this.step(dt);
    this.context.stage.castShadows();
  }

  private read(): Hand {
    const { input } = this.context;
    const { x, y } = input;
    const hold = input.key('Space', 'Enter') || input.button(PAD.A) > 0.3 || input.button(PAD.RT) > 0.3;
    if (input.frame === this.frame) return { x, y, press: false, hold };
    this.frame = input.frame;
    const press = input.hitKey('Space', 'Enter') || input.hitButton(PAD.A, PAD.RT) || input.tap;
    let flick: Flick | undefined;
    if (input.hitKey('ArrowLeft', 'KeyA')) flick = 'left';
    else if (input.hitKey('ArrowRight', 'KeyD')) flick = 'right';
    else if (input.hitKey('ArrowUp', 'KeyW')) flick = 'up';
    else if (input.hitKey('ArrowDown', 'KeyS')) flick = 'down';
    else if (input.device !== 'keyboard') {
      const size = Math.max(Math.abs(x), Math.abs(y));
      if (size < 0.3) this.armed = true;
      else if (size > 0.55 && this.armed) {
        this.armed = false;
        flick = Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y > 0 ? 'up' : 'down';
      }
    }
    return { x, y, press, hold, flick };
  }

  protected finish(won: boolean, title: Text, score: number, wait = 1.8) {
    if (this.outcome) return;
    this.outcome = { won, title, score };
    this.wait = wait;
    if (won) this.chord([392, 494, 587, 784, 988]);
    else this.chord([392, 330, 262]);
  }

  /** Takes a life; returns true when it was the last one. */
  protected hurt() {
    this.lives--;
    this.shake = 1;
    this.tone(200, 0.35, 0.18, 'square', 70);
    this.rumble(280, 0.8);
    return this.lives <= 0;
  }

  protected hearts() {
    return '♥'.repeat(Math.max(0, this.lives)) + '♡'.repeat(Math.max(0, 3 - this.lives));
  }
  protected say(text: Text | string, time = 0.9) {
    this.words = typeof text === 'string' ? text : t(text);
    this.wordsTime = time;
  }
  message() {
    return this.wordsTime > 0 ? this.words : '';
  }
  protected label(en: string, es: string) {
    return currentLanguage() === 'es' ? es : en;
  }

  // ---------- sounds: none behind the menu

  protected tone(from: number, length = 0.2, volume = 0.13, type: OscillatorType = 'triangle', to = from) {
    if (!this.demo) this.context.sound.tone(from, length, volume, type, 0, to);
  }
  protected noise(length = 0.2, volume = 0.1, frequency = 1200) {
    if (!this.demo) this.context.sound.noise(length, volume, frequency);
  }
  protected chord(notes: number[], step = 0.09) {
    if (!this.demo) this.context.sound.chord(notes, step, 0.12);
  }
  /** A happy note that climbs with a streak. */
  protected ding(streak = 0) {
    const n = [0, 2, 4, 7, 9][streak % 5] + 12 * Math.min(1, Math.floor(streak / 5));
    this.chord([523 * 2 ** (n / 12), 784 * 2 ** (n / 12)], 0.05);
    this.rumble(80, 0.35);
  }
  protected rumble(milliseconds: number, power: number) {
    if (!this.demo) this.context.input.rumble(milliseconds, power);
  }

  /** Moves the camera softly towards a place and a point to look at. */
  protected film(
    dt: number,
    place: readonly [number, number, number],
    at: readonly [number, number, number],
    rate = 5,
  ) {
    const { camera } = this.context.stage;
    const lag = this.snap ? 1 : ease(rate, dt);
    this.snap = false;
    camera.position.x += (place[0] - camera.position.x) * lag;
    camera.position.y += (place[1] - camera.position.y) * lag;
    camera.position.z += (place[2] - camera.position.z) * lag;
    this.look.x += (at[0] - this.look.x) * lag;
    this.look.y += (at[1] - this.look.y) * lag;
    this.look.z += (at[2] - this.look.z) * lag;
    const jolt = this.shake * this.shake * 0.6;
    camera.lookAt(
      this.look.x + Math.sin(this.clock * 71) * jolt,
      this.look.y + Math.sin(this.clock * 57) * jolt,
      this.look.z,
    );
  }
}
