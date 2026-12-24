import { CanvasTexture } from 'three';

const SIZE = 512;

/** A map of the world seen from above. Where it is bright, the drawing has its full colour. */
export class Paint {
  readonly texture: CanvasTexture;
  private readonly context: CanvasRenderingContext2D;
  private readonly small: CanvasRenderingContext2D;
  private bursts: { x: number; z: number; radius: number; goal: number }[] = [];

  /** @param width Side of the square world that the map covers. */
  constructor(public width: number) {
    this.context = Paint.canvas(SIZE);
    this.small = Paint.canvas(32);
    this.texture = new CanvasTexture(this.context.canvas);
    this.texture.flipY = false;
    this.clear();
  }

  private static canvas(size: number) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d', { willReadFrequently: size < 64 });
    if (!context) throw new Error('This browser has no 2D canvas');
    return context;
  }

  clear(value = 0) {
    this.bursts = [];
    this.context.fillStyle = value ? '#fff' : '#000';
    this.context.fillRect(0, 0, SIZE, SIZE);
    this.texture.needsUpdate = true;
  }

  stamp(x: number, z: number, radius: number, strength: number) {
    const k = SIZE / this.width;
    const u = (x + this.width / 2) * k;
    const v = (z + this.width / 2) * k;
    const gradient = this.context.createRadialGradient(u, v, 0, u, v, radius * k);
    gradient.addColorStop(0, `rgba(255,255,255,${strength})`);
    gradient.addColorStop(0.6, `rgba(255,255,255,${strength * 0.8})`);
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    this.context.fillStyle = gradient;
    this.context.beginPath();
    this.context.arc(u, v, radius * k, 0, 7);
    this.context.fill();
    this.texture.needsUpdate = true;
  }

  /** A stain that spreads by itself. */
  burst(x: number, z: number, goal: number) {
    this.bursts.push({ x, z, radius: goal * 0.1, goal });
  }

  update(dt: number) {
    this.bursts = this.bursts.filter((b) => {
      b.radius += (b.goal - b.radius) * Math.min(1, dt * 1.9);
      this.stamp(b.x, b.z, b.radius, 0.32);
      return b.radius < b.goal * 0.95;
    });
  }

  /** Share of the world that has colour, 0 to 1. */
  covered() {
    this.small.drawImage(this.context.canvas, 0, 0, 32, 32);
    const { data } = this.small.getImageData(0, 0, 32, 32);
    let painted = 0;
    for (let i = 0; i < data.length; i += 4) if ((data[i] ?? 0) > 95) painted++;
    return painted / 1024;
  }

  dispose() {
    this.texture.dispose();
  }
}
