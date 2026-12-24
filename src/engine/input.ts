import { clamp } from './math';

export const PAD = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  BACK: 8,
  START: 9,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
};

/** Values below the dead zone are noise of the stick; above it the answer grows gently. */
export const deadZone = (v: number) => (Math.abs(v) < 0.15 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.15) / 0.85) ** 1.35);

export type Device = 'keyboard' | 'pad' | 'touch';

/** Keyboard, controller and one finger. Call `poll` once per frame before reading. */
export class Input {
  device: Device = 'keyboard';
  playstation = false;
  /** Left stick, d-pad, arrows, WASD or a dragged finger, -1 to 1. Up is positive. */
  x = 0;
  y = 0;
  /** Only the keys, for games in which up means something else than the stick. */
  keyX = 0;
  keyY = 0;
  stickX = 0;
  aimX = 0;
  aimY = 0;
  touching = false;
  /** Grows by one in every poll, so that a hit can be read only once. */
  frame = 0;
  /** True after the controller in use was unplugged. */
  lost = false;
  /** Keeps arrows and space from scrolling the page. */
  capture = false;
  onDevice: () => void = () => {};

  private keys = new Set<string>();
  private keyHits = new Set<string>();
  private pendingKeys = new Set<string>();
  private pad: Gamepad | undefined;
  private padIndex: number | undefined;
  private was: boolean[] = [];
  private padHits = new Set<number>();
  private drag: { id: number; x: number; y: number; dx: number; dy: number; time: number } | undefined;
  private tapped = false;
  private pendingTap = false;

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!e.repeat) this.pendingKeys.add(e.code);
      this.keys.add(e.code);
      this.use('keyboard');
      const onControl = e.target instanceof HTMLButtonElement || e.target instanceof HTMLSelectElement;
      if (this.capture && !onControl && /^(Arrow|Space)/.test(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    surface.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      this.use('touch');
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, time: performance.now() };
    });
    addEventListener('pointermove', (e) => {
      if (this.drag?.id !== e.pointerId) return;
      this.drag.dx = e.clientX - this.drag.x;
      this.drag.dy = e.clientY - this.drag.y;
    });
    const release = (e: PointerEvent) => {
      if (this.drag?.id !== e.pointerId) return;
      if (performance.now() - this.drag.time < 260 && Math.hypot(this.drag.dx, this.drag.dy) < 14)
        this.pendingTap = true;
      this.drag = undefined;
    };
    addEventListener('pointerup', release);
    addEventListener('pointercancel', release);
  }

  private use(device: Device) {
    if (this.device === device) return;
    this.device = device;
    this.onDevice();
  }

  key = (...codes: string[]) => codes.some((code) => this.keys.has(code));
  hitKey = (...codes: string[]) => codes.some((code) => this.keyHits.has(code));
  /** Pressure of a controller button, 0 to 1. */
  button = (index: number) => this.pad?.buttons[index]?.value ?? 0;
  hitButton = (...indexes: number[]) => indexes.some((index) => this.padHits.has(index));
  /** A short touch. */
  get tap() {
    return this.tapped;
  }

  poll() {
    this.frame++;
    this.keyHits = this.pendingKeys;
    this.pendingKeys = new Set();
    this.tapped = this.pendingTap;
    this.pendingTap = false;
    this.lost = false;
    this.readPad();
    const axis = (low: string[], high: string[]) => (this.key(...high) ? 1 : 0) - (this.key(...low) ? 1 : 0);
    this.keyX = axis(['ArrowLeft', 'KeyA'], ['ArrowRight', 'KeyD']);
    this.keyY = axis(['ArrowDown', 'KeyS'], ['ArrowUp', 'KeyW']);
    const axes = this.pad?.axes ?? [];
    this.stickX = clamp(deadZone(axes[0] ?? 0) + this.button(PAD.RIGHT) - this.button(PAD.LEFT), -1, 1);
    const stickY = clamp(-deadZone(axes[1] ?? 0) + this.button(PAD.UP) - this.button(PAD.DOWN), -1, 1);
    this.aimX = deadZone(axes[2] ?? 0);
    this.aimY = -deadZone(axes[3] ?? 0);
    this.touching = !!this.drag;
    const finger = (d: number) => clamp(d / 62, -1, 1);
    this.x = clamp(this.keyX + this.stickX + finger(this.drag?.dx ?? 0), -1, 1);
    this.y = clamp(this.keyY + stickY - finger(this.drag?.dy ?? 0), -1, 1);
  }

  /** Forgets what was just pressed: the button that starts a game is not its first move. */
  forget() {
    this.keyHits.clear();
    this.padHits.clear();
    this.pendingKeys.clear();
    this.tapped = this.pendingTap = false;
  }

  private readPad() {
    this.padHits = new Set();
    const pads = [...(navigator.getGamepads?.() ?? [])].filter((pad) => pad !== null && pad.connected);
    const busy = (pad: Gamepad) =>
      pad.buttons.some((b) => b.pressed) || Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0) > 0.4;
    const pad = pads.find((p) => p && busy(p)) ?? pads.find((p) => p?.index === this.padIndex) ?? pads[0];
    if (!pad) {
      if (this.padIndex !== undefined) {
        this.lost = this.device === 'pad';
        this.padIndex = undefined;
        this.pad = undefined;
        this.use('keyboard');
      }
      return;
    }
    const pressed = pad.buttons.map((b) => b.pressed);
    if (pad.index === this.padIndex) {
      pressed.forEach((down, i) => {
        if (down && !this.was[i]) this.padHits.add(i);
      });
    } else {
      this.padIndex = pad.index;
      this.playstation = /054c|dualsense|dualshock|playstation/i.test(pad.id);
      this.use('pad');
    }
    if (busy(pad)) this.use('pad');
    this.was = pressed;
    this.pad = pad;
  }

  rumble(milliseconds: number, power: number) {
    if (this.device !== 'pad') return;
    const effect = { duration: milliseconds, strongMagnitude: power, weakMagnitude: power };
    this.pad?.vibrationActuator?.playEffect?.('dual-rumble', effect).catch(() => {});
  }
}
