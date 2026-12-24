import { describe, expect, it } from 'vitest';
import { styleIds, styles } from '../src/engine/styles';
import { games, originals, party } from '../src/games';

const covers = Object.keys(import.meta.glob('../public/covers/*.jpg'));

describe('catalogue', () => {
  it('has 28 games, each with its own drawing', () => {
    expect(originals).toHaveLength(8);
    expect(party).toHaveLength(20);
    expect(new Set(games.map((game) => game.id)).size).toBe(28);
    expect(new Set(games.map((game) => game.style)).size).toBe(28);
  });

  it('lists every drawing', () => {
    expect([...styleIds].sort()).toEqual(Object.keys(styles).sort());
  });

  it.each(games.map((game) => ({ id: game.id, game })))('$id has a cover and texts in both languages', ({ game }) => {
    expect(covers).toContain(`../public/covers/${game.id}.jpg`);
    const texts = [game.title, game.tagline, game.goal, game.touch, ...game.controls.map((control) => control.action)];
    for (const { en, es } of texts) {
      expect(en.length).toBeGreaterThan(1);
      expect(es.length).toBeGreaterThan(1);
    }
  });
});
