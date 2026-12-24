// Races on several circuits with the autopilot, faster than real time, with pictures on the way.
// Usage: node e2e/circuits.mjs <first> <last>
import { open, OUT } from './browser.mjs';
const [first, last] = process.argv.slice(2).map(Number);
const { page, ready, errors, close } = await open({ width: 960, height: 600 });
let failed = false;
for (let level = first; level <= last; level++) {
  const p = await page(`#/toy-racers/${level}`);
  await ready(p);
  await p.evaluate((n) => {
    const app = window.arcade;
    app.start();
    const { session } = app;
    session.autopilot = true;
    session.countdown = 0.01;
    const step = session.update.bind(session);
    window.fast = 1;
    session.update = (dt) => {
      for (let i = 0; i < window.fast && !session.result; i++) step(dt);
    };
    for (let i = 0; i < 1000 + n * 13; i++) step(1 / 60);
  }, level);
  await p.waitForTimeout(250);
  await p.screenshot({ path: `${OUT}circuit-${String(level).padStart(2, '0')}.png` });
  const fps = await p
    .waitForFunction(() => window.arcade.stage.fps, null, { timeout: 8000 })
    .then((h) => h.jsonValue());
  await p.evaluate(() => (window.fast = 40));
  const end = await p
    .waitForFunction(() => window.arcade.state === 'over' && window.arcade.session.hud(), null, { timeout: 20000 })
    .then((h) => h.jsonValue())
    .catch(() => null);
  if (!end) failed = true;
  console.log(level, end ? end.join('  ') : 'DID NOT FINISH', `${Math.round(fps)} fps`);
  await p.close();
}
if (errors.length) console.log(errors.slice(0, 4).join('\n'));
await close();
process.exitCode = failed || errors.length ? 1 : 0;
