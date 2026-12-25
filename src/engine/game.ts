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
  /** Draws dials in a 380 × 230 canvas. */
  gauge?(canvas: CanvasRenderingContext2D, accent: string): void;
  /** Puts everything back at the start. */
  reset(): void;
  update(dt: number): void;
}

export interface Selection {
  level: number;
  choice: number;
}

/** What a game with its own screens can ask from the application. */
export interface StoryHost {
  /** Where the game puts its screens. */
  readonly panel: HTMLElement;
  /** Share of the width that the picture moves to the right, to make room for a panel. */
  shift: number;
  ink(): string;
  /** Leaves a session running behind the screens. */
  show(session: Session): void;
  /** Hands the session over to the player. */
  play(session: Session): void;
  toggleFullscreen(): void;
  switchLanguage(): void;
  exit(): void;
}

/** A game that starts like one from a shop: with its own title, story and saved progress. */
export interface Story {
  /** The rules of what is being played, for the pause. */
  brief: Text | undefined;
  open(): void;
  close(): void;
  /** Draws the current screen again: the language or the device has changed. */
  refresh(): void;
  /** Runs in every frame in which nobody is playing. */
  update(dt: number): void;
  finished(): void;
  abandoned(): void;
}

export interface GameModule {
  create(context: Context, selection: Selection): Session;
  /** With it, the catalogue opens the story; an address with a level still opens that level alone. */
  story?(context: Context, host: StoryHost): Story;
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
