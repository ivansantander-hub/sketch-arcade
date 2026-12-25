// Collisions and damage on a real race, with pictures in e2e/out: node e2e/crash.mjs
import { open, OUT } from './browser.mjs';
const { page, ready, errors, close } = await open({ width: 1366, height: 768 });
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : JSON.stringify(detail)}`);
};
const p = await page('#/toy-racers/1');
await ready(p);
/** Runs some seconds of the race at once and leaves it frozen for the picture. */
const run = (seconds, before = '') =>
  p.evaluate(
    ([s, code]) => {
      const { session, stage } = window.arcade;
      session.tick ??= session.update.bind(session);
      session.update = () => {};
      const [me, ...rivals] = session.entries.map((entry) => entry.racer);
      new Function('session', 'me', 'rivals', code)(session, me, rivals);
      for (let i = 0; i < s * 60; i++) {
        session.tick(1 / 60);
        stage.paint.update(1 / 60);
      }
      return JSON.parse(JSON.stringify({ me, rivals }));
    },
    [seconds, before],
  );
const shot = async (name) => {
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}crash-${name}.png` });
};
await p.evaluate(() => window.arcade.start());
await run(9, 'session.countdown = 0.01; session.autopilot = true');
const rear = await run(
  0.12,
  `rivals[0].distance = me.distance + 4.6; rivals[0].side = me.side + 0.5; rivals[0].height = me.height;
   me.speed = 66; rivals[0].speed = 36`,
);
await shot('rear');
check('running into a car hurts the front of one and the back of the other', rear.me.damage.front > 0.1, rear.me);
check('and pushes it away', rear.rivals[0].speed > 42 && rear.rivals[0].damage.rear > 0.1, rear.rivals[0]);
const side = await run(
  0.25,
  `rivals[1].distance = me.distance + 0.4; rivals[1].side = me.side + 2.2; rivals[1].height = me.height;
   rivals[1].shove = -24; rivals[1].speed = me.speed`,
);
await shot('side');
check('a blow on the side hurts that side', side.me.damage.right > 0.1 && side.me.damage.left === 0, side.me);
await run(1.2, 'Object.assign(me.damage, { front: 1, rear: 0.8, left: 0.1, right: 0.9 })');
await shot('ruin');
const mended = await run(
  0.2,
  `const { distance, side } = session.patches[1];
   Object.assign(me, { distance: distance - 4 + session.track.length, side, height: 0, angle: 0, shove: 0 })`,
);
await shot('mended');
check('a plaster mends the car', mended.me.damage.front < 0.7, mended.me);
// from the front, to see the metal
await p.evaluate(() => {
  const { session } = window.arcade;
  Object.assign(session.entries[0].racer.damage, { front: 1, rear: 0.6, left: 0, right: 1 });
  session.demo = true;
  session.clock = 9.2;
  session.tick(1 / 60);
  window.arcade.stage.setColor(1, 1);
});
await shot('metal');
check('no errors in the console', errors.length === 0, errors.slice(0, 4));
await close();
process.exitCode = failed ? 1 : 0;
