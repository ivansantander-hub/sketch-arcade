import { describe, expect, it } from 'vitest';
import { BOSS_STARS, EVENTS } from '../src/games/toy-racers/career/events';
import { CARS, massOf, noUpgrades, STARTERS, tuneOf } from '../src/games/toy-racers/career/garage';
import * as career from '../src/games/toy-racers/career/progress';
import * as rules from '../src/games/toy-racers/career/rules';
import { chapters, prologue } from '../src/games/toy-racers/career/story';
import { collide } from '../src/games/toy-racers/crash';
import { CIRCUITS } from '../src/games/toy-racers/circuits';
import { autopilot, drive, driveRival, newRacer, type Tune } from '../src/games/toy-racers/driving';
import { Track } from '../src/games/toy-racers/track';

describe('career', () => {
  it('goes through every circuit once and ends each chapter with its boss', () => {
    expect(EVENTS.map((event) => event.circuit).sort((a, b) => a - b)).toEqual(CIRCUITS.map((_, i) => i));
    chapters.forEach((_, chapter) => {
      expect(EVENTS.filter((e) => e.chapter === chapter && e.mode === 'duel')).toHaveLength(1);
      expect(CARS.filter(({ origin }) => origin.kind === 'boss' && origin.chapter === chapter)).toHaveLength(1);
    });
    expect(CARS).toHaveLength(25);
    expect(STARTERS).toHaveLength(3);
  });

  it('tells its story in both languages', () => {
    const lines = [prologue, ...chapters.flatMap((c) => [c.opening, c.challenge, c.defeat, [c.mockery]])].flat();
    for (const { text } of lines) for (const words of [text.en, text.es]) expect(words.length).toBeGreaterThan(8);
  });

  it('starts with one car and one track', () => {
    const progress = career.newProgress(STARTERS[1]);
    expect(career.openCircuits(progress)).toBe(1);
    expect([...progress.cars.keys()]).toEqual([STARTERS[1]]);
    expect(() => career.newProgress(7)).toThrow();
  });

  it('opens the next track with one star, and a boss with eight', () => {
    const progress = career.newProgress(0);
    expect(career.finishEvent(progress, 0, 0)).toMatchObject({ coins: 0, opened: undefined });
    expect(career.finishEvent(progress, 0, 1).opened).toBe(1);
    for (const event of [1, 2, 3]) career.finishEvent(progress, event, 2);
    expect(career.chapterStars(progress, 0)).toBe(BOSS_STARS - 1);
    expect(career.isOpen(progress, 4)).toBe(false);
    expect(career.nextEvent(progress)).toBe(0); // the weakest one
    expect(career.finishEvent(progress, 0, 2).opened).toBe(4);
    expect(career.nextEvent(progress)).toBe(4);
    const reward = career.finishEvent(progress, 4, 3);
    expect(reward.car).toBe(4);
    expect(progress.cars.has(4)).toBe(true);
    expect(reward.opened).toBe(5);
  });

  it('never takes stars away and pays less for repeating', () => {
    const progress = career.newProgress(0);
    const first = career.finishEvent(progress, 0, 3).coins;
    const again = career.finishEvent(progress, 0, 1).coins;
    expect(progress.stars[0]).toBe(3);
    expect(again).toBeGreaterThan(0);
    expect(again).toBeLessThan(first / 4);
  });

  it('sells cars, parts and paint only for coins', () => {
    const progress = career.newProgress(0);
    expect(career.buyCar(progress, 5)).toBe(false);
    progress.coins = 2000;
    expect(career.buyCar(progress, 5)).toBe(true);
    expect(progress.car).toBe(5);
    expect(career.buyCar(progress, 13)).toBe(false); // not in the shop yet
    expect(career.buyCar(progress, 7)).toBe(false); // only won in a duel
    expect(career.upgrade(progress, 5, 'speed')).toBe(true);
    expect(career.upgrade(progress, 6, 'speed')).toBe(false);
    expect(career.repaint(progress, 5, 3)).toBe(true);
    expect(progress.coins).toBe(2000 - 800 - 250 - 100);
    progress.coins = 1e5;
    for (let i = 0; i < 6; i++) career.upgrade(progress, 5, 'speed');
    expect(progress.cars.get(5)?.upgrades.speed).toBe(3);
  });

  it('comes back from the browser as it was, and ignores what makes no sense', () => {
    const progress = career.newProgress(2);
    career.finishEvent(progress, 0, 3);
    progress.seen.add('opening0');
    career.upgrade(progress, 2, 'grip');
    const text = career.serialize(progress);
    expect(career.parse(text)).toEqual(progress);
    for (const bad of [null, '', '{', '[]', '7', '{"version":2}', text.replace('"car":2', '"car":9')])
      expect(career.parse(bad)).toBeUndefined();
    expect(career.parse(text.replace('"stars":[3', '"stars":[9'))).toBeUndefined();
  });
});

/** Runs an event with the autopilot, which uses neither drifts nor nitro. */
function compete(event: number, tune: Tune, mass = 1) {
  const { circuit, mode } = EVENTS[event];
  const track = new Track(CIRCUITS[circuit]);
  let seed = event * 7 + 1;
  const rivals = rules.rivalsOf(event, 0, (count) => (seed = (seed * 16807) % 2147483647) % count);
  const chase = mode === 'chase';
  const me = newRacer(chase ? -5 : -5 - rivals.length * 4.4, 2);
  const { pace, hold } = rules.vacuumOf(event);
  const others = chase
    ? [newRacer(-40, 0, 0, pace, hold)]
    : rivals.map((r, i) => newRacer(-5 - i * 4.4, i % 2 ? 2.7 : -2.7, [0, -3, 2.8, -1, 1.2][i], r.pace, r.hold));
  me.mass = mass;
  others.forEach((other, i) => (other.mass = chase ? 1 : massOf(rivals[i].car)));
  const all = [me, ...others];
  let time = 0;
  let least = Infinity;
  while (me.distance < rules.lapsOf(mode) * track.length && time < 200) {
    drive(me, track, autopilot(me, track), 1 / 60, tune);
    for (const other of others) driveRival(other, track, all, me, time, 1 / 60);
    if (!chase) all.forEach((a, i) => all.slice(i + 1).forEach((b) => collide(a, b, track.length)));
    time += 1 / 60;
    if (time > 5) least = Math.min(least, me.distance - others[0].distance);
  }
  return { place: 1 + others.filter((other) => other.distance > me.distance).length, least };
}

describe('difficulty', () => {
  const contests = EVENTS.flatMap((event, i) => (['clock', 'drift'].includes(event.mode) ? [] : [{ ...event, i }]));

  it.each(contests)('event $i ($mode) can be won with the parts of its chapter', ({ i, mode, chapter }) => {
    const { place, least } = compete(i, rules.expectedTune(chapter));
    if (mode === 'chase') expect(least).toBeGreaterThan(8);
    else expect(place).toBe(1);
  });

  it('the first chapter can be won with any of the first cars', () => {
    for (const car of STARTERS) expect(compete(0, tuneOf(CARS[car].stats)).place).toBeLessThanOrEqual(2);
  });

  it('the last bosses cannot be beaten with a first car without parts', () => {
    for (const event of [19, 24]) expect(compete(event, tuneOf(CARS[0].stats, noUpgrades())).place).toBe(2);
  });

  it.each(EVENTS.flatMap((event, i) => (event.mode === 'clock' || event.mode === 'drift' ? [{ ...event, i }] : [])))(
    'event $i ($mode) has three goals in order',
    ({ i, mode, circuit }) => {
      const track = new Track(CIRCUITS[circuit]);
      const [one, two, three] =
        mode === 'clock' ? rules.clockTargets(track, i).map((time) => -time) : rules.driftTargets(track, i);
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
    },
  );
});
