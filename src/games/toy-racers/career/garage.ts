import type { Tune } from '../driving';

export const PARTS = ['speed', 'push', 'grip', 'nitro'] as const;
export type Part = (typeof PARTS)[number];
/** Each quality of a car, 1 to 10. */
export type Stats = Readonly<Record<Part, number>>;
/** How many times each part was improved, 0 to 3. */
export type Upgrades = Record<Part, number>;

export const MAX_UPGRADE = 3;
export const UPGRADE_PRICES = [250, 500, 900] as const;
export const PAINT_PRICE = 100;
/** The first one is the car's own colour. */
export const PAINTS = [0, 0xe02b20, 0xf5801f, 0xf7c331, 0x3c9a4b, 0x1f7fd6, 0x7d3fc0, 0xef6f9f, 0x2f3038] as const;

export type Origin =
  /** One of the three cars that a new driver can choose; the others are sold later. */
  | { kind: 'starter'; price: number }
  /** Sold once the first `chapter` chapters are won. */
  | { kind: 'shop'; chapter: number; price: number }
  /** Won from the boss of a chapter. */
  | { kind: 'boss'; chapter: number };

export interface CareerCar {
  stats: Stats;
  origin: Origin;
}

const car = (speed: number, push: number, grip: number, nitro: number, origin: Origin): CareerCar => ({
  stats: { speed, push, grip, nitro },
  origin,
});
const starter: Origin = { kind: 'starter', price: 700 };
const shop = (chapter: number, price: number): Origin => ({ kind: 'shop', chapter, price });
const boss = (chapter: number): Origin => ({ kind: 'boss', chapter });

/** In the same order as the cars. */
export const CARS: readonly CareerCar[] = [
  car(4, 3, 2, 3, starter), // Ember V8
  car(5, 3, 3, 4, shop(1, 1100)), // Bluefin '59
  car(2, 4, 3, 3, starter), // Dune Hopper
  car(9, 7, 7, 7, shop(4, 4200)), // Emerald Wedge
  car(5, 5, 3, 4, boss(0)), // Rust Rod
  car(4, 4, 5, 3, shop(0, 800)), // Grape Bubble
  car(7, 6, 5, 6, shop(3, 2900)), // Land Shark
  car(10, 9, 9, 10, boss(4)), // Comet 24
  car(4, 5, 4, 4, shop(1, 1000)), // Night Cab
  car(5, 4, 7, 5, boss(1)), // Surf Van
  car(5, 5, 4, 8, shop(2, 1900)), // Ladder Boss
  car(4, 8, 6, 4, shop(2, 1800)), // Mud King
  car(2, 3, 4, 3, starter), // Tiny Bean
  car(10, 8, 8, 6, shop(4, 4600)), // Formula Paper
  car(9, 8, 5, 10, shop(4, 4400)), // Moon Rocket
  car(8, 7, 7, 7, boss(3)), // Night Coach
  car(7, 6, 6, 5, shop(2, 2200)), // Blue Siren
  car(4, 4, 6, 4, shop(0, 750)), // Double Scoop
  car(5, 8, 5, 5, shop(2, 2000)), // Tow Boss
  car(9, 9, 3, 8, shop(3, 3200)), // Quarter Miler
  car(5, 6, 5, 5, shop(1, 1300)), // Burger Bolt
  car(6, 7, 7, 5, shop(3, 2700)), // Dino Crawler
  car(7, 7, 6, 7, shop(3, 3000)), // Fast Sneaker
  car(7, 7, 8, 5, shop(3, 3100)), // Rally 88
  car(6, 8, 7, 5, boss(2)), // Safari Six
];
/** Weight of each car: with more of it, a collision hurts and pushes less. In the same order. */
const MASSES = [
  1.1, 1.15, 0.85, 0.95, 1, 0.8, 1.2, 0.95, 1.1, 1.2, 1.6, 1.7, 0.65, 0.75, 0.8, 1.35, 1.15, 1, 1.6, 0.8, 1, 1.25, 0.9,
  1.05, 1.5,
] as const;
export const massOf = (car: number) => MASSES[car] ?? 1;

export const STARTERS = CARS.flatMap(({ origin }, i) => (origin.kind === 'starter' ? [i] : []));

export const noUpgrades = (): Upgrades => ({ speed: 0, push: 0, grip: 0, nitro: 0 });

/** Turns the numbers of the garage into the ones of the road. */
export function tuneOf(stats: Stats, upgrades: Upgrades = noUpgrades()): Tune {
  return {
    top: 46.6 + stats.speed * 0.62 + upgrades.speed * 0.9,
    push: 29 + stats.push * 1.4 + upgrades.push * 2.4,
    grip: 0.96 + stats.grip * 0.014 + upgrades.grip * 0.02,
    tank: 1.2 + stats.nitro * 0.14 + upgrades.nitro * 0.4,
  };
}
