// Every game is played to the end by its autopilot. Usage: node e2e/finish.mjs [game] [level] [limit in seconds] [speed]
import { open } from './browser.mjs';
const [game, level = '1', limit = '100', speed = '1'] = process.argv.slice(2);
const { page, ready, errors, close } = await open({ width: 960, height: 600 });
const p = await page(`#/${game}/${level}`);
await ready(p);
await p.evaluate(() => {
  window.arcade.start();
  window.arcade.session.autopilot = true;
});
// extra steps of the game between frames make the clock run faster without changing the rules
await p.evaluate((n) => {
  const { session } = window.arcade;
  const step = session.update.bind(session);
  session.update = (dt) => {
    for (let i = 0; i < n && !session.result; i++) step(dt);
  };
}, Number(speed));
const result = await p
  .waitForFunction(
    () =>
      window.arcade.state === 'over' && {
        title: window.arcade.session.result.title.en,
        score: window.arcade.session.result.score,
        won: window.arcade.session.result.won,
        hud: window.arcade.session.hud(),
      },
    null,
    { timeout: Number(limit) * 1000 },
  )
  .then((handle) => handle.jsonValue())
  .catch(async () => ({ timeout: await p.evaluate(() => [window.arcade.state, ...window.arcade.session.hud()]) }));
console.log(game, level, JSON.stringify(result), errors.slice(0, 3).join(' | '));
await close();
process.exitCode = result.timeout || errors.length ? 1 : 0;
