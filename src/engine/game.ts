import type { Scene } from 'three';
import type { Text } from './i18n';
import type { Input } from './input';
import type { Sound } from './sound';
import type { Stage } from './stage';
import type { StyleId } from './styles';

export interface Context {
  stage: Stage;
  input: Input;
  sound: Sound;
}

export interface Result {
  won: boolean;
  title: Text;
  /** Seconds, points or strokes, as the game's `score` says. Without it nothing is recorded. */
  score?: number;
}

/** One place that is ready to be played. */
export interface Session {
  scene: Scene;
  /** Plays by itself: behind the menus and in the tests. */
  autopilot: boolean;
  /** Runs behind the menu: no sounds, no end, a prettier camera. */
  demo: boolean;
  /** Set when the game is over. */
  result: Result | undefined;
  /** Short facts for the top of the screen. */
  hud(): string[];
  /** Big text in the middle, such as a countdown. */
  message?(): string;
  /** Draws a small map in a 340 × 292 canvas. */
  map?(canvas: CanvasRenderingContext2D): void;
  /** Puts everything back at the start. */
  reset(): void;
  update(dt: number): void;
}

export interface Selection {
  level: number;
  choice: number;
}

export interface GameModule {
  create(context: Context, selection: Selection): Session;
  /** Draws the button of a level in a 120 × 90 canvas. */
  drawLevel?(canvas: CanvasRenderingContext2D, level: number): void;
}

export interface Control {
  action: Text;
  keys: string;
  /** Buttons between braces are renamed for PlayStation controllers: {A}, {RT}… */
  pad: string;
}

export interface GameInfo {
  id: string;
  style: StyleId;
  title: Text;
  /** One line for the catalogue. */
  tagline: Text;
  goal: Text;
  touch: Text;
  controls: readonly Control[];
  /** What is recorded, and whether more (points) or less (time, strokes) is better. */
  score: 'time' | 'points' | 'strokes';
  levels: readonly Text[];
  choices?: { label: Text; names: readonly Text[] };
  load(): Promise<GameModule>;
}
