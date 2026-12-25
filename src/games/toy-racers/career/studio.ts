import { clamp, lerp, smooth } from '../../../engine/math';
import type { Sound } from '../../../engine/sound';

const PAPER = '#f3eee2';
const INK = '#2b2a2c';
const RED = '#d2431f';
const SIZE = 2400;
const LENGTH = 6.2;
/** The seven that the car draws with its tyres. */
const SEVEN = [
  [1540, 1010],
  [1900, 1010],
  [1690, 1430],
] as const;

/**
 * The logo of the studio. It lies on a sheet of paper that is shown like the floors of the old consoles:
 * every row of the screen is one row of the sheet, stretched by its distance.
 */
export class StudioLogo {
  time = 0;
  readonly canvas = document.createElement('canvas');
  private readonly sheet = document.createElement('canvas');
  private readonly clean = document.createElement('canvas');
  private sounded = 0;

  constructor(private readonly sound: Sound) {
    this.canvas.className = 'studio';
    for (const canvas of [this.sheet, this.clean]) canvas.width = canvas.height = SIZE;
    const c = this.clean.getContext('2d');
    if (!c) return;
    c.fillStyle = PAPER;
    c.fillRect(0, 0, SIZE, SIZE);
    c.strokeStyle = '#7fa8c955';
    c.lineWidth = 4;
    for (let i = 0; i <= SIZE; i += 100) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i, SIZE);
      c.moveTo(0, i);
      c.lineTo(SIZE, i);
      c.stroke();
    }
    c.fillStyle = INK;
    c.font = `700 400px "Cabin Sketch"`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('MODO', 960, 1225, 1040);
  }

  get finished() {
    return this.time >= LENGTH;
  }

  update(dt: number) {
    this.time += dt;
    const { time, sound } = this;
    // scratches of the pencil, the tyres, and a chord when the seven is ready
    const step = Math.floor(time * 8);
    if (step !== this.sounded && time < 3.6) {
      this.sounded = step;
      if (time < 1.6) sound.tone(90 + time * 60, 0.2, 0.05, 'sawtooth');
      else sound.noise(0.16, 0.07, 1700 + (step % 3) * 500);
    }
    if (time - dt < 3.7 && time >= 3.7) sound.chord([196, 294, 392, 587, 784], 0.09, 0.12);
    this.drawSheet(smooth(1.5, 3.5, time));
    this.project(smooth(0.6, 3.7, time));
  }

  private drawSheet(drawn: number) {
    const c = this.sheet.getContext('2d');
    if (!c) return;
    c.drawImage(this.clean, 0, 0);
    const [a, b, d] = SEVEN;
    const first = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const total = first + Math.hypot(d[0] - b[0], d[1] - b[1]);
    const gone = drawn * total;
    const p = clamp(gone / first, 0, 1);
    const q = clamp((gone - first) / (total - first), 0, 1);
    const corner = [lerp(a[0], b[0], p), lerp(a[1], b[1], p)] as const;
    const end = q > 0 ? ([lerp(b[0], d[0], q), lerp(b[1], d[1], q)] as const) : corner;
    if (drawn > 0) {
      c.lineJoin = 'miter';
      c.lineCap = 'butt';
      for (const [width, color] of [
        [126, INK],
        [110, RED],
      ] as const) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(a[0], a[1]);
        c.lineTo(corner[0], corner[1]);
        if (q > 0.02) c.lineTo(end[0], end[1]);
        c.stroke();
      }
    }
    const away = smooth(3.4, 4, this.time) * 1400;
    const angle = q > 0 ? Math.atan2(d[1] - b[1], d[0] - b[0]) : 0;
    const enter = (1 - smooth(0.3, 1.6, this.time)) * -1300;
    this.drawCar(c, end[0] + enter + Math.cos(angle) * away, end[1] + Math.sin(angle) * away, angle);
  }

  private drawCar(c: CanvasRenderingContext2D, x: number, y: number, angle: number) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.lineWidth = 7;
    c.strokeStyle = INK;
    c.fillStyle = INK;
    for (const s of [-1, 1]) for (const l of [-66, 58]) c.fillRect(l - 26, s * 62 - 15, 52, 30);
    c.fillStyle = '#1f7fd6';
    c.beginPath();
    c.roundRect(-110, -58, 230, 116, 38);
    c.fill();
    c.stroke();
    c.fillStyle = PAPER;
    c.fillRect(-106, -13, 222, 26);
    c.fillStyle = '#2b4a66';
    c.beginPath();
    c.roundRect(-52, -46, 100, 92, 22);
    c.fill();
    c.stroke();
    c.fillStyle = '#1f7fd6';
    c.fillRect(-34, -38, 52, 76);
    c.restore();
  }

  /** From flying low over the sheet to looking straight down at it. */
  private project(t: number) {
    const { canvas, sheet } = this;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    const width = Math.max(2, Math.round(innerWidth * ratio));
    const height = Math.max(2, Math.round(innerHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    const c = canvas.getContext('2d');
    if (!c) return;
    const focal = height * 0.8;
    const pitch = lerp(0.24, Math.PI / 2, t);
    // at the end the whole logo fits, whatever the shape of the screen
    const far = Math.max((1840 * focal) / width, (900 * focal) / height);
    const high = lerp(130, far, t);
    const x = lerp(900, 1210, t);
    const y = lerp(1900, 1215, t);
    c.fillStyle = PAPER;
    c.fillRect(0, 0, width, height);
    for (let row = 0; row < height; row++) {
      const v = (row - height / 2) / focal;
      const down = Math.sin(pitch) + v * Math.cos(pitch);
      if (down < 0.03) continue;
      const ahead = Math.cos(pitch) - v * Math.sin(pitch);
      const reach = high / down;
      const sy = y - ahead * reach;
      const half = (width / 2 / focal) * reach;
      if (sy < 0 || sy >= SIZE) continue;
      c.globalAlpha = 1 - smooth(1500, 2300, reach) * (1 - t);
      c.drawImage(sheet, x - half, sy, half * 2, Math.max(1, reach / focal), 0, row, width, 1.4);
    }
    c.globalAlpha = 1;
    // soft edges, like the light of a desk lamp
    const lamp = c.createRadialGradient(width / 2, height / 2, height * 0.4, width / 2, height / 2, width * 0.75);
    lamp.addColorStop(0, '#0000');
    lamp.addColorStop(1, '#5b3d1f55');
    c.fillStyle = lamp;
    c.fillRect(0, 0, width, height);
    const curtain = 1 - smooth(0, 0.5, this.time) + smooth(LENGTH - 0.5, LENGTH, this.time);
    if (curtain > 0) {
      c.fillStyle = `rgb(20 19 22 / ${curtain})`;
      c.fillRect(0, 0, width, height);
    }
  }
}
