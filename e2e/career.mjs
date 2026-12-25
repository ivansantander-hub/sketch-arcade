// Plays the start of the career like a person, with pictures in e2e/out: node e2e/career.mjs
import { open, OUT } from './browser.mjs';
const { page, errors, close } = await open({ width: 1366, height: 768 });
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : JSON.stringify(detail)}`);
};
const p = await page('#/toy-racers');
let shots = 0;
const shot = (name) => p.screenshot({ path: `${OUT}career-${String(shots++).padStart(2, '0')}-${name}.png` });
const at = (screen, timeout = 15000) =>
  p
    .waitForFunction((s) => window.arcade.story?.screen === s && window.arcade.state === 'story', screen, { timeout })
    .then(() => true)
    .catch(() => false);
const tap = async (button) => {
  await p.evaluate((b) => window.testPad.press(b, 1), button);
  await p.waitForTimeout(90);
  await p.evaluate((b) => window.testPad.press(b, 0), button);
  await p.waitForTimeout(90);
};
const story = (get) => p.evaluate(`(() => { const s = window.arcade.story; return ${get}; })()`);
const talk = async () => {
  while (await p.evaluate(() => window.arcade.story?.screen === 'talk')) await p.keyboard.press('Enter');
};
/** Lets the autopilot run the race, faster than real time. */
const run = async () => {
  await p.waitForFunction(() => window.arcade.state === 'playing', null, { timeout: 20000 });
  await p.evaluate(() => {
    const { session } = window.arcade;
    session.autopilot = true;
    const step = session.update.bind(session);
    session.update = (dt) => {
      for (let i = 0; i < 40 && !session.result; i++) step(dt);
      if (session.result) step(dt);
    };
  });
  return at('result', 30000);
};

check('the studio comes first', await at('studio'));
for (const [name, ms] of [
  ['studio-a', 1100],
  ['studio-b', 1100],
  ['studio-c', 2300],
]) {
  await p.waitForTimeout(ms);
  await shot(name);
}
check('then it loads by itself', await at('loading'));
await p.waitForTimeout(700);
await shot('loading');
check('and shows the title', await at('title'));
await p.waitForTimeout(700);
await shot('title');
await p.keyboard.press('Enter');
check('Enter opens the menu', await at('main'));
await p.waitForTimeout(200);
await shot('main');
await p.keyboard.press('Enter');
check('a new game starts with the story', await at('talk'));
await p.waitForTimeout(2600);
await shot('prologue');
await talk();
check('after it comes the first car', await at('starter'));
await p.waitForTimeout(900);
await shot('starter');
for (let i = 0; i < 3; i++) {
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(120);
}
await p.waitForTimeout(700);
await shot('locked');
await p.keyboard.press('Enter');
check('a locked car cannot be chosen', (await story('s.screen')) === 'starter');
for (let i = 0; i < 3; i++) {
  await p.keyboard.press('ArrowLeft');
  await p.waitForTimeout(120);
}
await p.keyboard.press('Enter');
check('the first chapter opens', await at('talk'));
await p.waitForTimeout(1500);
await shot('opening');
await talk();
check('the List', await at('list'));
await p.waitForTimeout(400);
await shot('list');
check(
  'one car and one track to begin with',
  await story('s.progress.cars.size === 1 && document.querySelectorAll(".event:not(:disabled)").length === 1'),
);
// from here on with the controller
await p.evaluate(() => window.testPad.plug());
await p.waitForTimeout(150);
await tap(0);
check('A enters the first track', await at('loading'));
await p.waitForTimeout(600);
await shot('race-loading');
await p.waitForFunction(() => window.arcade.state === 'playing', null, { timeout: 20000 });
await p.waitForTimeout(1300);
await shot('intro');
await p.waitForTimeout(6200);
await p.evaluate(() => (window.arcade.session.autopilot = true));
await p.waitForTimeout(5000);
await shot('race');
await tap(9);
check('Start pauses', (await p.evaluate(() => window.arcade.state)) === 'paused');
await shot('pause');
await tap(9);
check('the race ends in a result', await run());
await p.waitForTimeout(500);
await shot('result');
check('stars and coins are saved', await story('s.progress.stars[0] > 0 && s.progress.coins > 0'));
check('the second track is open', (await story('s.progress.stars.length')) === 25);
await tap(0);
check('back to the List', await at('list'));
check('two tracks are open now', await story('document.querySelectorAll(".event:not(:disabled)").length === 2'));
await story('(s.progress.coins = 3000, s.showGarage())');
await p.waitForTimeout(700);
await shot('garage');
// one event of each kind that is left, and the last duel until the end of the story
const play = async (event, name, prepare = '') => {
  await story(`(${prepare || '0'}, s.progress.stars = s.progress.stars.map((n, i) => (i < ${event} ? 3 : 0)))`);
  await story(`(s.progress.seen.add('challenge${Math.floor(event / 5)}'), s.enter(${event}))`);
  await p.waitForFunction(() => window.arcade.state === 'playing', null, { timeout: 20000 });
  if (name === 'chase') {
    await p.waitForTimeout(2000);
    await shot('chase-intro');
  }
  await p.evaluate(() => {
    const { session } = window.arcade;
    session.intro = 0;
    session.countdown = 0.01;
    session.autopilot = true;
  });
  await p.waitForTimeout(5200);
  if (name === 'chase') {
    await p.evaluate(() => {
      const { vacuum, entries } = window.arcade.session;
      Object.assign(vacuum.racer, { distance: entries[0].racer.distance - 17, speed: entries[0].racer.speed });
    });
    await p.waitForTimeout(700);
  }
  await shot(name);
  check(`${name}: it ends`, await run());
  const outcome = await p.evaluate(() => window.arcade.session.outcome);
  console.log('    ', JSON.stringify(outcome));
  await p.waitForTimeout(200);
  await shot(`${name}-result`);
};
await play(1, 'clock');
await play(3, 'chase');
await play(6, 'drift');
await play(7, 'knockout');
const best = `(s.progress.cars.set(15, { upgrades: { speed: 3, push: 3, grip: 3, nitro: 3 }, paint: 0 }), s.progress.car = 15)`;
await play(24, 'last-duel', best);
await tap(0);
check('the boss speaks after losing', await at('talk'));
await p.waitForTimeout(1200);
await shot('defeat');
await p.evaluate(() => window.testPad.unplug());
await talk();
check('the car is won back', (await at('prize')) && (await story('s.progress.cars.has(7)')));
await p.waitForTimeout(700);
await shot('prize');
await p.keyboard.press('Enter');
check('the story has an ending', await at('ending'));
await shot('ending');
await p.keyboard.press('Enter');
await at('list');
await p.waitForTimeout(300);
await shot('list-end');
// what was won is still there after coming back
await p.reload();
await at('studio');
await p.keyboard.press('Escape');
check('the studio can be skipped', await at('title'));
await p.keyboard.press('Enter');
await at('main');
await shot('main-saved');
await p.keyboard.press('Enter');
check('the game is still there', (await at('list')) && (await story('s.progress.car === 7')));
await p.keyboard.press('Escape');
await at('title');
await p.keyboard.press('Enter');
await at('main');
await p.keyboard.press('Escape');
await p.waitForTimeout(200);
check('and back to the catalogue', (await p.evaluate(() => window.arcade.state)) === 'catalogue');
check('no errors in the console', errors.length === 0, errors.slice(0, 4));
await close();
process.exitCode = failed ? 1 : 0;
