import { random, TAU } from '../../../engine/math';
import type { Who } from './story';

const INK = '#2b2a2c';
type Dot = readonly [x: number, y: number];

/** Draws like a hand: each line twice and never quite straight, with colour that misses the outline a little. */
class Pen {
  private readonly rnd;
  constructor(
    private readonly c: CanvasRenderingContext2D,
    seed: number,
  ) {
    this.rnd = random(seed);
    c.lineCap = c.lineJoin = 'round';
  }

  private trace(dots: readonly Dot[], closed: boolean, shake: number) {
    const { c, rnd } = this;
    const at = dots.map(([x, y]) => [x + rnd.between(-shake, shake), y + rnd.between(-shake, shake)] as const);
    const mid = (a: Dot, b: Dot) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
    c.beginPath();
    if (closed) {
      c.moveTo(...mid(at[at.length - 1], at[0]));
      at.forEach((dot, i) => c.quadraticCurveTo(...dot, ...mid(dot, at[(i + 1) % at.length])));
      c.closePath();
    } else {
      c.moveTo(...at[0]);
      for (let i = 1; i < at.length - 1; i++) c.quadraticCurveTo(...at[i], ...mid(at[i], at[i + 1]));
      c.lineTo(...at[at.length - 1]);
    }
  }

  shape(dots: readonly Dot[], fill: string, width = 3) {
    const { c } = this;
    c.save();
    c.translate(3, 3);
    this.trace(dots, true, 1);
    c.fillStyle = fill;
    c.fill();
    // hatching on the side away from the light
    c.clip();
    c.strokeStyle = INK;
    c.globalAlpha = 0.16;
    c.lineWidth = 2;
    const xs = dots.map(([x]) => x);
    const right = Math.max(...xs);
    const wide = right - Math.min(...xs);
    c.beginPath();
    for (let i = 0; i < 40; i++) {
      c.moveTo(right - wide * 0.34 + i * 7, -10);
      c.lineTo(right - wide * 0.34 + i * 7 - 90, 270);
    }
    c.stroke();
    c.restore();
    this.line(dots, width, true);
  }

  line(dots: readonly Dot[], width = 3, closed = false, color = INK) {
    const { c } = this;
    c.strokeStyle = color;
    for (const [w, alpha] of [
      [width, 0.9],
      [width * 0.6, 0.55],
    ]) {
      this.trace(dots, closed, 1.6);
      c.lineWidth = w;
      c.globalAlpha = alpha;
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  round(x: number, y: number, rx: number, ry = rx): Dot[] {
    return Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * TAU;
      return [x + Math.cos(a) * rx * 1.04, y + Math.sin(a) * ry * 1.04];
    });
  }
  ball(x: number, y: number, rx: number, ry: number, fill: string, width = 3) {
    this.shape(this.round(x, y, rx, ry), fill, width);
  }
  dot(x: number, y: number, r: number, color = INK) {
    this.c.fillStyle = color;
    this.c.beginPath();
    this.c.arc(x, y, r, 0, TAU);
    this.c.fill();
  }
  eye(x: number, y: number, r: number, look = 0, lid = 0) {
    this.ball(x, y, r, r * 1.1, '#fffdf6', 2.5);
    this.dot(x + look * r * 0.4, y + 2, r * 0.45);
    this.dot(x + look * r * 0.4 + r * 0.16, y - r * 0.12, r * 0.15, '#fff');
    if (lid)
      this.line(
        [
          [x - r * 1.15, y - r * (0.7 + lid)],
          [x + r * 1.15, y - r * (0.7 - lid)],
        ],
        6,
      );
  }
}

/** Doubles the corners, so that the smooth line stays sharp there. */
const sharp = (dots: readonly Dot[]): Dot[] => dots.flatMap((dot) => [dot, dot, dot]);

const DRAWINGS: Record<Who, (pen: Pen, c: CanvasRenderingContext2D) => void> = {
  wind(pen) {
    // a wind-up mouse with its key and a mechanic's cap
    pen.line(
      [
        [176, 150],
        [204, 146],
        [214, 146],
      ],
      7,
    );
    pen.ball(222, 132, 13, 15, '#c9ced6');
    pen.ball(222, 162, 13, 15, '#c9ced6');
    pen.shape(
      [
        [50, 236],
        [56, 186],
        [92, 160],
        [150, 160],
        [184, 188],
        [190, 236],
      ],
      '#3f78b5',
    );
    pen.line(
      [
        [88, 164],
        [92, 236],
      ],
      4,
    );
    pen.line(
      [
        [150, 164],
        [146, 236],
      ],
      4,
    );
    pen.ball(56, 74, 30, 32, '#b9b2ab');
    pen.ball(58, 76, 17, 19, '#f0b3b0', 2);
    pen.ball(178, 74, 30, 32, '#b9b2ab');
    pen.ball(176, 76, 17, 19, '#f0b3b0', 2);
    pen.shape(
      [
        [118, 50],
        [172, 76],
        [176, 124],
        [146, 158],
        [118, 170],
        [90, 158],
        [60, 124],
        [64, 76],
      ],
      '#cfc8c0',
    );
    pen.shape(
      [
        [66, 78],
        [76, 44],
        [118, 32],
        [160, 44],
        [170, 78],
        [118, 66],
      ],
      '#d2431f',
    );
    pen.shape(
      [
        [62, 82],
        [118, 66],
        [176, 82],
        [118, 90],
      ],
      '#a8351a',
    );
    pen.eye(96, 112, 14, 0.4);
    pen.eye(142, 112, 14, 0.4);
    pen.ball(119, 140, 9, 7, '#2b2a2c');
    pen.line(
      [
        [100, 152],
        [112, 158],
        [119, 150],
        [128, 158],
        [142, 150],
      ],
      3,
    );
    for (const s of [-1, 1]) {
      pen.line(
        [
          [119 + s * 22, 142],
          [119 + s * 62, 134],
        ],
        1.6,
      );
      pen.line(
        [
          [119 + s * 22, 147],
          [119 + s * 62, 150],
        ],
        1.6,
      );
    }
    pen.dot(76, 142, 5, '#2b2a2c66');
  },
  spark(pen) {
    pen.shape(
      sharp([
        [96, 132],
        [144, 132],
        [148, 240],
        [92, 240],
      ]),
      '#e6c48a',
    );
    pen.shape(
      [
        [120, 2],
        [142, 44],
        [176, 30],
        [170, 78],
        [186, 112],
        [150, 158],
        [90, 158],
        [54, 112],
        [70, 78],
        [64, 38],
        [98, 50],
      ],
      '#f7a81b',
    );
    pen.shape(
      [
        [120, 34],
        [138, 64],
        [160, 76],
        [162, 118],
        [140, 150],
        [100, 150],
        [78, 118],
        [80, 80],
        [104, 66],
      ],
      '#e0492f',
    );
    pen.eye(102, 104, 14, 0.2, 0.35);
    pen.eye(142, 104, 14, 0.2, -0.35);
    pen.shape(
      [
        [90, 128],
        [122, 134],
        [154, 126],
        [146, 146],
        [122, 150],
        [98, 146],
      ],
      '#fffdf6',
    );
    for (const x of [106, 122, 138])
      pen.line(
        [
          [x, 130],
          [x, 147],
        ],
        2,
      );
    pen.shape(
      sharp([
        [88, 176],
        [152, 172],
        [152, 194],
        [88, 198],
      ]),
      '#2b2a2c',
    );
    pen.line(
      [
        [150, 186],
        [178, 204],
        [184, 226],
      ],
      9,
      false,
      '#2b2a2c',
    );
  },
  bubbles(pen) {
    pen.shape(
      [
        [34, 206],
        [40, 164],
        [96, 152],
        [160, 158],
        [212, 134],
        [222, 176],
        [196, 226],
        [110, 240],
        [56, 236],
      ],
      '#f7c331',
    );
    pen.shape(
      [
        [110, 184],
        [162, 172],
        [192, 188],
        [160, 212],
        [120, 210],
      ],
      '#e9ab1c',
    );
    pen.ball(100, 100, 58, 56, '#f9cf45');
    pen.shape(
      [
        [44, 108],
        [18, 110],
        [10, 124],
        [40, 134],
        [74, 128],
        [74, 112],
      ],
      '#f5801f',
    );
    pen.line(
      [
        [14, 122],
        [44, 122],
        [70, 120],
      ],
      3,
    );
    // big sunglasses and a bathing cap with flowers
    pen.shape(
      [
        [46, 78],
        [92, 76],
        [90, 104],
        [68, 112],
        [48, 102],
      ],
      '#2b2a2c',
    );
    pen.shape(
      [
        [98, 76],
        [146, 78],
        [142, 104],
        [120, 112],
        [100, 102],
      ],
      '#2b2a2c',
    );
    pen.line(
      [
        [54, 84],
        [66, 84],
      ],
      3,
      false,
      '#ffffffaa',
    );
    pen.line(
      [
        [108, 84],
        [122, 84],
      ],
      3,
      false,
      '#ffffffaa',
    );
    pen.shape(
      [
        [42, 76],
        [54, 40],
        [100, 24],
        [146, 42],
        [160, 78],
        [100, 64],
      ],
      '#ef6f9f',
    );
    for (const [x, y] of [
      [72, 48],
      [104, 38],
      [136, 52],
    ] as const) {
      for (let i = 0; i < 5; i++)
        pen.dot(x + Math.cos((i / 5) * TAU) * 7, y + Math.sin((i / 5) * TAU) * 7, 5, '#fffdf6');
      pen.dot(x, y, 4, '#f7c331');
    }
    for (const [x, y, r] of [
      [196, 60, 15],
      [218, 96, 9],
      [184, 100, 7],
    ] as const)
      pen.ball(x, y, r, r, '#bfe8f5', 2);
  },
  sergeant(pen) {
    pen.shape(
      sharp([
        [56, 240],
        [62, 180],
        [92, 166],
        [148, 166],
        [178, 180],
        [184, 240],
      ]),
      '#c92f22',
    );
    pen.line(
      [
        [74, 176],
        [166, 238],
      ],
      9,
      false,
      '#fffdf6',
    );
    pen.line(
      [
        [166, 176],
        [74, 238],
      ],
      9,
      false,
      '#fffdf6',
    );
    pen.shape(
      [
        [44, 184],
        [60, 170],
        [88, 176],
        [82, 194],
        [54, 200],
      ],
      '#f7c331',
    );
    pen.shape(
      [
        [196, 184],
        [180, 170],
        [152, 176],
        [158, 194],
        [186, 200],
      ],
      '#f7c331',
    );
    pen.shape(
      [
        [84, 96],
        [156, 96],
        [160, 140],
        [142, 168],
        [98, 168],
        [80, 140],
      ],
      '#e8bf95',
    );
    pen.shape(
      sharp([
        [80, 14],
        [160, 14],
        [164, 96],
        [76, 96],
      ]),
      '#2f3038',
    );
    pen.shape(
      [
        [72, 92],
        [120, 102],
        [168, 92],
        [160, 110],
        [120, 116],
        [80, 110],
      ],
      '#17171b',
    );
    pen.shape(
      [
        [120, 34],
        [136, 50],
        [130, 74],
        [110, 74],
        [104, 50],
      ],
      '#f7c331',
    );
    pen.shape(
      [
        [112, 12],
        [108, -8],
        [120, -20],
        [132, -8],
        [128, 12],
      ],
      '#c92f22',
    );
    pen.eye(102, 126, 9, 0, 0.3);
    pen.eye(138, 126, 9, 0, -0.3);
    pen.shape(
      [
        [120, 144],
        [146, 138],
        [166, 146],
        [148, 156],
        [120, 152],
        [92, 156],
        [74, 146],
        [94, 138],
      ],
      '#5a3a22',
    );
    pen.line(
      [
        [80, 110],
        [84, 160],
        [118, 166],
        [156, 160],
        [160, 110],
      ],
      3,
    );
  },
  shade(pen, c) {
    // the light of a flashlight behind a sock
    const glow = c.createRadialGradient(120, 110, 20, 120, 110, 130);
    glow.addColorStop(0, '#ffe9a8');
    glow.addColorStop(1, '#ffe9a800');
    c.fillStyle = glow;
    c.fillRect(0, 0, 240, 240);
    pen.shape(
      [
        [74, 240],
        [80, 170],
        [60, 130],
        [62, 74],
        [96, 34],
        [146, 34],
        [180, 74],
        [180, 128],
        [160, 170],
        [168, 240],
      ],
      '#33304a',
    );
    pen.shape(
      [
        [78, 128],
        [120, 118],
        [164, 128],
        [150, 152],
        [120, 146],
        [92, 152],
      ],
      '#17151f',
    );
    pen.shape(
      [
        [84, 84],
        [100, 74],
        [114, 86],
        [100, 96],
      ],
      '#f7e27a',
      2,
    );
    pen.shape(
      [
        [130, 86],
        [146, 74],
        [160, 84],
        [146, 96],
      ],
      '#f7e27a',
      2,
    );
    pen.line(
      [
        [100, 76],
        [100, 95],
      ],
      4,
    );
    pen.line(
      [
        [146, 76],
        [146, 95],
      ],
      4,
    );
    pen.shape(
      [
        [66, 70],
        [92, 30],
        [120, 8],
        [152, 30],
        [178, 70],
        [120, 52],
      ],
      '#1f1d2c',
    );
    for (let i = 0; i < 5; i++)
      pen.line(
        [
          [82, 180 + i * 12],
          [162, 178 + i * 12],
        ],
        2,
        false,
        '#7d74a8',
      );
    pen.line(
      [
        [150, 50],
        [168, 40],
      ],
      2,
      false,
      '#fffdf6',
    );
  },
  magnet(pen) {
    pen.shape(
      sharp([
        [40, 240],
        [56, 204],
        [98, 192],
        [144, 192],
        [186, 204],
        [202, 240],
      ]),
      '#2f3038',
    );
    pen.shape(
      [
        [104, 196],
        [120, 208],
        [138, 196],
        [128, 240],
        [112, 240],
      ],
      '#c92f22',
    );
    // a horseshoe upside down, with silver tips for feet
    pen.shape(
      [
        [34, 176],
        [32, 100],
        [66, 48],
        [120, 34],
        [176, 48],
        [208, 100],
        [206, 176],
        [160, 176],
        [158, 164],
        [120, 170],
        [82, 164],
        [80, 176],
      ],
      '#d8301f',
    );
    pen.shape(
      sharp([
        [33, 160],
        [80, 160],
        [80, 198],
        [35, 198],
      ]),
      '#dfe6ee',
    );
    pen.shape(
      sharp([
        [160, 160],
        [207, 160],
        [205, 198],
        [160, 198],
      ]),
      '#dfe6ee',
    );
    pen.eye(92, 108, 17, 0.3, 0.4);
    pen.eye(148, 108, 17, 0.3, -0.4);
    pen.shape(
      [
        [120, 132],
        [150, 124],
        [186, 138],
        [150, 148],
        [120, 142],
        [90, 148],
        [54, 138],
        [90, 124],
      ],
      '#2b2a2c',
    );
    pen.line(
      [
        [98, 156],
        [124, 162],
        [146, 152],
      ],
      4,
    );
    pen.dot(136, 157, 4, '#f7c331');
    pen.shape(
      [
        [56, 54],
        [120, 38],
        [186, 54],
        [204, 64],
        [120, 72],
        [36, 64],
      ],
      '#1f1f25',
    );
    pen.shape(
      sharp([
        [76, 52],
        [84, 6],
        [158, 6],
        [166, 52],
      ]),
      '#2f3038',
    );
    pen.line(
      [
        [78, 44],
        [120, 38],
        [164, 44],
      ],
      9,
      false,
      '#c92f22',
    );
    for (const s of [-1, 1])
      for (let i = 0; i < 2; i++)
        pen.line(
          [
            [120 + s * (96 + i * 9), 184 + i * 3],
            [120 + s * (104 + i * 9), 194],
            [120 + s * (96 + i * 9), 204 - i * 3],
          ],
          3,
          false,
          '#2f6fe0',
        );
  },
};

/** Draws somebody in a square canvas of `size` dots; `beaten` crosses the picture out. */
export function drawPortrait(c: CanvasRenderingContext2D, who: Who, size: number, beaten = false) {
  c.clearRect(0, 0, size, size);
  c.save();
  c.scale(size / 264, size / 264);
  c.translate(12, 24);
  const pen = new Pen(c, who.length * 31 + who.charCodeAt(0));
  DRAWINGS[who](pen, c);
  if (beaten) {
    pen.line(
      [
        [10, 20],
        [120, 116],
        [232, 226],
      ],
      15,
      false,
      '#c92f22',
    );
    pen.line(
      [
        [230, 16],
        [116, 122],
        [8, 228],
      ],
      15,
      false,
      '#c92f22',
    );
  }
  c.restore();
}
