import { CARS, MAX_UPGRADE, noUpgrades, PAINT_PRICE, PAINTS, PARTS, STARTERS, UPGRADE_PRICES } from './garage';
import type { Part, Upgrades } from './garage';
import { BOSS_STARS, EVENT_COINS, EVENTS } from './events';

export interface OwnedCar {
  upgrades: Upgrades;
  /** Place in PAINTS. */
  paint: number;
}

/** Everything that is saved between visits. */
export interface Progress {
  car: number;
  coins: number;
  cars: Map<number, OwnedCar>;
  /** Best stars of each event; 0 until it is passed. */
  stars: number[];
  /** Conversations that were already seen. */
  seen: Set<string>;
}

export interface Reward {
  coins: number;
  /** The event that has just been opened. */
  opened: number | undefined;
  /** Car won from a boss. */
  car: number | undefined;
  firstWin: boolean;
}

const newCar = (): OwnedCar => ({ upgrades: noUpgrades(), paint: 0 });

export function newProgress(car: number): Progress {
  if (!STARTERS.includes(car)) throw new Error('A new driver starts with one of the three starter cars');
  return { car, coins: 0, cars: new Map([[car, newCar()]]), stars: EVENTS.map(() => 0), seen: new Set() };
}

export const chapterStars = (progress: Progress, chapter: number) =>
  EVENTS.reduce((sum, e, i) => sum + (e.chapter === chapter && e.mode !== 'duel' ? progress.stars[i] : 0), 0);

/** The one before must be passed, and a boss also asks for stars. */
export function isOpen(progress: Progress, event: number) {
  if (event > 0 && progress.stars[event - 1] === 0) return false;
  return EVENTS[event].mode !== 'duel' || chapterStars(progress, EVENTS[event].chapter) >= BOSS_STARS;
}
export const openCircuits = (progress: Progress) => EVENTS.filter((_, i) => isOpen(progress, i)).length;
export const chaptersWon = (progress: Progress) =>
  EVENTS.filter((e, i) => e.mode === 'duel' && progress.stars[i] > 0).length;
export const isComplete = (progress: Progress) => progress.stars.every((stars) => stars > 0);
/** The event to play next: the first one that is not passed, or the weakest while a boss waits for stars. */
export function nextEvent(progress: Progress) {
  const next = progress.stars.indexOf(0);
  if (next < 0) return EVENTS.length - 1;
  if (isOpen(progress, next)) return next;
  const { chapter } = EVENTS[next];
  const candidates = EVENTS.flatMap((e, i) => (e.chapter === chapter && e.mode !== 'duel' ? [i] : []));
  return candidates.reduce((a, b) => (progress.stars[b] < progress.stars[a] ? b : a));
}

/** Records the stars of an event and pays for it. Repeating one pays a little. */
export function finishEvent(progress: Progress, event: number, stars: number): Reward {
  const { chapter, mode } = EVENTS[event];
  const before = EVENTS.map((_, i) => isOpen(progress, i));
  const old = progress.stars[event];
  const each = EVENT_COINS * (1 + chapter * 0.55) * (mode === 'duel' ? 1.6 : 1);
  const coins = Math.round((Math.max(0, stars - old) * each + Math.min(stars, old) * each * 0.3) / 10) * 10;
  progress.coins += coins;
  progress.stars[event] = Math.max(old, stars);
  const prize = CARS.findIndex(({ origin }) => origin.kind === 'boss' && origin.chapter === chapter);
  const wonCar = mode === 'duel' && stars > 0 && !progress.cars.has(prize) ? prize : undefined;
  if (wonCar !== undefined) progress.cars.set(wonCar, newCar());
  const opened = EVENTS.findIndex((_, i) => !before[i] && isOpen(progress, i));
  return { coins, opened: opened < 0 ? undefined : opened, car: wonCar, firstWin: old === 0 && stars > 0 };
}

/** The price of a car that can be bought now, or why it cannot. */
export function offer(progress: Progress, car: number): { price: number } | { chapter: number; boss: boolean } {
  const { origin } = CARS[car];
  if (origin.kind === 'boss') return { chapter: origin.chapter, boss: true };
  if (origin.kind === 'starter') return { price: origin.price };
  return chaptersWon(progress) >= origin.chapter
    ? { price: origin.price }
    : { chapter: origin.chapter - 1, boss: false };
}

export function buyCar(progress: Progress, car: number) {
  const deal = offer(progress, car);
  if (progress.cars.has(car) || !('price' in deal) || deal.price > progress.coins) return false;
  progress.coins -= deal.price;
  progress.cars.set(car, newCar());
  progress.car = car;
  return true;
}

export const upgradePrice = (level: number): number | undefined => UPGRADE_PRICES[level];

export function upgrade(progress: Progress, car: number, part: Part) {
  const owned = progress.cars.get(car);
  const price = owned && upgradePrice(owned.upgrades[part]);
  if (!owned || price === undefined || price > progress.coins) return false;
  progress.coins -= price;
  owned.upgrades[part]++;
  return true;
}

export function repaint(progress: Progress, car: number, paint: number) {
  const owned = progress.cars.get(car);
  const price = paint === 0 ? 0 : PAINT_PRICE;
  if (!owned || owned.paint === paint || price > progress.coins) return false;
  progress.coins -= price;
  owned.paint = paint;
  return true;
}

export const serialize = (progress: Progress) =>
  JSON.stringify({ ...progress, version: 1, cars: [...progress.cars], seen: [...progress.seen] });

const isWhole = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Reads a saved career; anything that does not make sense counts as no career at all. */
export function parse(text: string | null): Progress | undefined {
  if (!text) return undefined;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!isRecord(data) || data.version !== 1) return undefined;
  const { car, coins, cars, stars, seen } = data;
  if (!isWhole(car, CARS.length - 1) || !isWhole(coins, 1e9)) return undefined;
  if (!Array.isArray(cars) || !Array.isArray(stars) || !Array.isArray(seen)) return undefined;
  if (stars.length !== EVENTS.length || !stars.every((s) => isWhole(s, 3))) return undefined;
  const owned = new Map<number, OwnedCar>();
  for (const entry of cars) {
    if (!Array.isArray(entry)) return undefined;
    const [index, value]: unknown[] = entry;
    if (!isWhole(index, CARS.length - 1) || !isRecord(value) || !isRecord(value.upgrades)) return undefined;
    if (!isWhole(value.paint, PAINTS.length - 1)) return undefined;
    const upgrades = noUpgrades();
    for (const part of PARTS) {
      const level = value.upgrades[part];
      if (!isWhole(level, MAX_UPGRADE)) return undefined;
      upgrades[part] = level;
    }
    owned.set(index, { upgrades, paint: value.paint });
  }
  if (!owned.has(car)) return undefined;
  return { car, coins, cars: owned, stars, seen: new Set(seen.filter((s) => typeof s === 'string')) };
}
