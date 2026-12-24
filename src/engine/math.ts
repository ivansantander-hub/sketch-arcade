export const TAU = Math.PI * 2;
export const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** The same angle between -π and π. */
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Remainder that stays positive. */
export const mod = (a: number, n: number) => ((a % n) + n) % n;
/** How far to move towards a goal in this frame; independent of the frame rate. */
export const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export interface Random {
  (): number;
  pick<Item>(items: readonly Item[]): Item;
  between(low: number, high: number): number;
}

/** Repeatable random numbers: the same seed always builds the same place. */
export function random(seed: number): Random {
  let state = (Math.floor(seed) % 2147483646) + 1;
  const next = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  return Object.assign(next, {
    pick<Item>(items: readonly Item[]): Item {
      const item = items[Math.floor(next() * items.length)];
      if (item === undefined) throw new Error('Cannot pick from an empty list');
      return item;
    },
    between: (low: number, high: number) => low + next() * (high - low),
  });
}
